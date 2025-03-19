// app/api/chat/tools/research/search/phase.ts
import { generateObject, generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { ResearchContext } from '../shared/types';
import { delay } from '../shared/utils';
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
  // Use LLM to determine initial search count based on complexity
  const { object: depthDecision } = await generateObject({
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
  
  console.log(`📊 Search depth determined: ${depthDecision.searchCount} searches`);
  console.log(`   Reasoning: ${depthDecision.reasoning}`);
  
  return { searchCount: depthDecision.searchCount };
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
    console.log("\n📋 Generated Search Queries:");
    generatedQueries.queries.forEach((query, index) => {
      console.log(`  [${index + 1}] "${query.query}" (${query.searchType})`);
      console.log(`     Reasoning: ${query.reasoning}`);
      if (query.dateRange) {
        console.log(`     Date Range: ${query.dateRange.startPublishedDate || 'any'} to ${query.dateRange.endPublishedDate || 'present'}`);
      }
    });

    // Execute searches in parallel with a small staggered delay
    const searchPromises = [];
    
    // Launch searches with a small delay between each to avoid rate limits
    for (let i = 0; i < generatedQueries.queries.length; i++) {
      const queryObj = generatedQueries.queries[i];
      
      // Stagger the start of each search by 0.5 seconds
      const staggerDelay = i * 500;
      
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
          console.log(`Starting search ${i+1}: "${queryObj.query}"`);
          // Use the search service instead of direct Exa API call
          const result = await performSearch(queryObj.query, searchConfig);
          
          // Log autoprompt if available
          if (result && 'autopromptString' in result && result.autopromptString) {
            console.log(`  🔍 Autoprompt for "${queryObj.query}":`);
            console.log(`     ${result.autopromptString}`);
          }
          
          // Return the search result
          return {
            queryObj,
            result,
            error: null
          };
        } catch (error) {
          console.error(`Search error for query "${queryObj.query}":`, error);
          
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
      context = await generateAndExecuteSearches(context, searchCount);
    } else {
      // For follow-up rounds, use recommended search count
      const searchCount = await determineAdditionalSearchCount(context);
      context = await generateAndExecuteSearches(context, searchCount, true);
    }
    
    // Filter search results to only include relevant ones
    context = await filterSearchResults(context);
    
    // Store current search data in search rounds before evaluation
    if (context.searchQueries.length > 0 && context.searchResults.length > 0) {
      // Get the starting index for this round's queries
      const startIndex = context.searchRounds.reduce(
        (total, round) => total + round.queries.length, 
        0
      );
      
      // Get this round's queries and results
      const roundQueries = context.searchQueries.slice(startIndex);
      const roundResults = context.searchResults.slice(startIndex);
      
      if (roundQueries.length > 0) {
        // Extract content summary from the results
        const contentSummary = await extractContentSummaryFromResults(roundResults);
        
        // Create a search round record
        context.searchRounds.push({
          queries: roundQueries,
          results: roundResults,
          reasoning: "Initial search round", // Will be updated after evaluation
          contentSummary
        });
        
        console.log(`\n📝 Stored search round ${context.currentSearchRound}:`);
        console.log(`   Queries: ${roundQueries.map(q => q.query).join(', ')}`);
      }
    }
    
    // Evaluate search results to determine if more searches needed
    if (context.currentSearchRound < 2) {
      // For early rounds, use regular evaluation
      context = await evaluateSearchResults(context);
    } else {
      // For later rounds, use more thorough assessment focused on diminishing returns
      context = await reassessSearchNeeds(context);
    }
    
    // Increment search round counter for next round
    context.currentSearchRound++;
    
    return context;
  } catch (error) {
    console.error("Error in processSearchRound:", error);
    // On error, mark as not needing additional searches to avoid infinite loop
    context.additionalSearchNeeded = false;
    return context;
  }
} 