// app/api/chat/tools/research/search/phase.ts
import { generateObject, generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { ResearchContext } from '../shared/types';
import { delay } from '../shared/utils';
import { 
  log, 
  LogLevel, 
  logSubPhase, 
  logError, 
  timed, 
  logSearchStrategy
} from '../shared/logging';
import { performSearch, SearchConfig } from './service';
import { 
  searchDepthPrompt,
  initialSearchQueryPrompt, 
  followupSearchQueryPrompt 
} from './prompts';
import { 
  filterSearchResults, 
  evaluateSearchResults, 
  reassessSearchNeeds,
  createMissingInformationSummary,
  determineAdditionalSearchCount,
  extractContentSummaryFromResults,
  cumulativeKnowledgePrompt
} from './evaluators';

/**
 * Determines the optimal search depth based on question complexity
 */
export async function determineSearchDepth(context: ResearchContext): Promise<{searchCount: number}> {
  logSubPhase("Search Depth Analysis");

  try {
    // Use LLM to determine initial search count based on complexity
    const { object: depthDecision } = await timed("Determine search depth", async () => {
      return await generateObject({
        model: openai("gpt-4o"),
        schema: z.object({
          searchCount: z.number().min(2).max(4),
          reasoning: z.string(),
        }),
        prompt: searchDepthPrompt(
          context.conversationContext, 
          context.currentIntent, 
          context.clarificationResponses
        ),
      });
    });
    
    log(LogLevel.INFO, `Search depth determined: ${depthDecision.searchCount} searches`, {
      searchCount: depthDecision.searchCount,
      reasoning: depthDecision.reasoning
    });
    
    return { searchCount: depthDecision.searchCount };
  } catch (error) {
    logError("Search Depth Analysis", error as Error);
    log(LogLevel.WARN, "Failed to determine search depth, defaulting to 2 searches");
    return { searchCount: 2 };
  }
}

/**
 * Generates and executes search queries
 */
export async function generateAndExecuteSearches(
  context: ResearchContext, 
  count: number, 
  isFollowUp: boolean = false
): Promise<ResearchContext> {
  // Generate queries
  try {
    const queryGenSchema = z.object({
      queries: z.array(z.object({
        query: z.string(),
        reasoning: z.string(),
        searchType: z.enum(['neural', 'keyword', 'auto']),
        dateRange: z.object({
          startPublishedDate: z.string().optional(),
          endPublishedDate: z.string().optional()
        }).optional()
      })).length(count)
    });

    // Generate cumulative knowledge if this is a follow-up search round
    let cumulativeKnowledge = "";
    let missingInformationSummary = "";
    
    if (isFollowUp && context.searchRounds.length > 0) {
      try {
        console.log(`🧠 Creating knowledge summary for search generation...`);
        
        // Get all content summaries
        const allContentSummaries = context.searchRounds
          .map(round => round.contentSummary || "")
          .filter(Boolean)
          .join("\n\n");
        
        // Create a cohesive representation of everything we know so far
        const { text: knowledgeRepresentation } = await generateText({
          model: anthropic("claude-3-5-haiku-latest"),
          prompt: cumulativeKnowledgePrompt(context, allContentSummaries),
        });
        
        cumulativeKnowledge = knowledgeRepresentation;
      } catch (error) {
        console.error("Error creating knowledge representation for search generation:", error);
        
        // Fallback to simple round summaries if generation fails
        cumulativeKnowledge = context.searchRounds
          .map((round, i) => `Round ${i+1}: ${round.contentSummary || "No content summary"}`)
          .join("\n\n");
      }
      
      // Generate missing information summary if this is a follow-up search
      if (context.additionalSearchReasoning) {
        missingInformationSummary = await createMissingInformationSummary(context.additionalSearchReasoning);
      }
    }

    // Different prompts and generation based on initial vs follow-up search
    const { object: generatedQueries } = isFollowUp
      ? await generateObject({
          model: openai("gpt-4o"),
          schema: queryGenSchema,
          prompt: followupSearchQueryPrompt(
            context, 
            count, 
            cumulativeKnowledge, 
            missingInformationSummary
          ),
        })
      : await generateObject({
          model: openai("gpt-4o"),
          schema: queryGenSchema,
          prompt: initialSearchQueryPrompt(context, count),
        });

    // Log generated search queries
    logSearchStrategy(context, generatedQueries.queries, !isFollowUp);

    // Execute searches in parallel with a small staggered delay
    const searchPromises = [];
    
    // Launch searches with a small delay between each to avoid rate limits
    for (let i = 0; i < generatedQueries.queries.length; i++) {
      const queryObj = generatedQueries.queries[i];
      
      // Stagger the start of each search by 1 second
      const staggerDelay = i * 1000;
      
      const searchPromise = (async () => {
        // Wait for the stagger delay before starting this search
        await delay(staggerDelay);
        
        const searchConfig: SearchConfig = {
          numResults: 4,
          type: queryObj.searchType,
          useAutoprompt: true,
          highlights: {
            numSentences: 4,
            highlightsPerUrl: 4
          },
          summary: true,
          ...(queryObj.dateRange?.startPublishedDate && {
            startPublishedDate: queryObj.dateRange.startPublishedDate
          }),
          ...(queryObj.dateRange?.endPublishedDate && {
            endPublishedDate: queryObj.dateRange.endPublishedDate
          })
        };

        try {
          log(LogLevel.INFO, `Starting search: "${queryObj.query}"`, {
            searchType: queryObj.searchType,
            dateRange: queryObj.dateRange
          });
          
          // Use the search service instead of direct Exa API call
          const result = await performSearch(queryObj.query, searchConfig);
          
          // Log autoprompt if available
          if (result && 'autopromptString' in result && result.autopromptString) {
            log(LogLevel.INFO, `Autoprompt detected`, {
              query: queryObj.query,
              autoprompt: result.autopromptString
            });
          }
          
          // Return the search result
          return {
            queryObj,
            result,
            error: null
          };
        } catch (error) {
          logError(`Search Execution for "${queryObj.query}"`, error as Error);
          
          // Return error information
          return {
            queryObj,
            result: {
              results: [],
              error: `Failed to execute search: ${error instanceof Error ? error.message : 'Unknown error'}`
            },
            error
          };
        }
      })();
      
      searchPromises.push(searchPromise);
    }
    
    // Wait for all searches to complete
    const searchResults = await Promise.all(searchPromises);
    
    // Process the results
    for (const searchResult of searchResults) {
      const { queryObj, result } = searchResult;
      
      // Add to context
      context.searchQueries.push(queryObj);
      context.searchResults.push({
        query: queryObj.query,
        reasoning: queryObj.reasoning,
        searchType: queryObj.searchType,
        dateRange: queryObj.dateRange,
        results: result
      });
    }
    
    return context;
  } catch (error) {
    console.error("Error in generateAndExecuteSearches:", error);
    // If query generation fails, return the context as-is
    return context;
  }
}

/**
 * Processes a complete search round, including filtering, evaluation and follow-up searches
 */
export async function processSearchRound(
  context: ResearchContext, 
  isInitialRound: boolean = true
): Promise<ResearchContext> {
  try {
    // For initial round, determine search depth and generate queries
    if (isInitialRound) {
      // Determine initial search count based on complexity
      const { searchCount } = await determineSearchDepth(context);
      
      logSubPhase("Initial Search Query Generation");
      context = await timed("Generate and execute initial searches", 
        () => generateAndExecuteSearches(context, searchCount)
      );
    } else {
      // For follow-up rounds, use recommended search count
      const searchCount = await determineAdditionalSearchCount(context);
      
      logSubPhase("Follow-up Search Query Generation");
      context = await timed("Generate and execute follow-up searches", 
        () => generateAndExecuteSearches(context, searchCount, true)
      );
    }
    
    // Get the starting index for this round's results
    const startIndex = context.searchRounds.reduce(
      (total, round) => total + round.queries.length, 
      0
    );
    
    // Get this round's new results only
    const newSearchResults = context.searchResults.slice(startIndex);
    
    if (newSearchResults.length > 0) {
      // Filter only the new search results
      logSubPhase("Filtering New Search Results");
      log(LogLevel.INFO, `Filtering ${newSearchResults.length} sets of new search results from round ${context.currentSearchRound}`);
      
      // Create a temporary context with only the new results for filtering
      const tempContext = {
        ...context,
        searchResults: newSearchResults
      };
      
      // Filter only the new results
      const filteredTempContext = await timed("Filter new search results for relevance", 
        () => filterSearchResults(tempContext)
      );
      
      // Merge the filtered new results back with the previously filtered results
      context.searchResults = [
        ...context.searchResults.slice(0, startIndex),
        ...filteredTempContext.searchResults
      ];
    }
    
    // Store current search data in search rounds before evaluation
    if (context.searchQueries.length > 0 && context.searchResults.length > 0) {
      // Get this round's queries and results
      const roundQueries = context.searchQueries.slice(startIndex);
      const roundResults = context.searchResults.slice(startIndex);
      
      if (roundQueries.length > 0) {
        // Extract content summary from the results
        const contentSummary = await timed("Extract content summary from results", 
          () => extractContentSummaryFromResults(roundResults)
        );
        
        // Create a search round record
        context.searchRounds.push({
          queries: roundQueries,
          results: roundResults,
          reasoning: isInitialRound ? "Initial search round" : "Follow-up search round", 
          contentSummary
        });
        
        log(LogLevel.INFO, `Stored search round ${context.currentSearchRound}`, {
          queryCount: roundQueries.length,
          resultCount: roundResults.length
        });
      }
    }
    
    // Evaluate search results to determine if more searches needed
    logSubPhase("Search Results Evaluation");
    if (context.currentSearchRound < 2) {
      // For early rounds, use regular evaluation
      context = await timed("Evaluate search results", 
        () => evaluateSearchResults(context)
      );
    } else {
      // For later rounds, use more thorough assessment focused on diminishing returns
      context = await timed("Reassess search needs", 
        () => reassessSearchNeeds(context)
      );
    }
    
    // Increment search round counter for next round
    context.currentSearchRound++;
    
    return context;
  } catch (error) {
    logError("Process Search Round", error as Error);
    
    // On error, mark as not needing additional searches to avoid infinite loop
    log(LogLevel.WARN, "Error in search round, concluding search process");
    context.additionalSearchNeeded = false;
    return context;
  }
} 