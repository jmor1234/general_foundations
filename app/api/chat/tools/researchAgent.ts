// app/api/chat/tools/researchAgent.ts
/* eslint-disable @typescript-eslint/no-explicit-any */

import { tool, generateObject, generateText } from 'ai';
import { z } from 'zod';
import Exa from 'exa-js';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { formatCurrentDateTime } from './utils/dateUtils';

const exa = new Exa(process.env.EXA_API_KEY);

// Research context interface for TypeScript typing
interface ResearchContext {
  conversationContext: string;
  currentIntent: string;
  phase: 'clarification' | 'search' | 'complete';
  clarificationNeeded: boolean;
  clarificationQuestions: string[];
  clarificationResponses: string[];
  clarificationRounds: Array<{
    questions: string[];
    responses: string[];
  }>;
  currentClarificationRound: number;
  searchQueries: Array<{query: string; searchType: string; reasoning: string}>;
  searchResults: SearchResult[];
  searchRounds: Array<{
    queries: Array<{query: string; searchType: string; reasoning: string}>;
    results: SearchResult[];
    reasoning: string;
    contentSummary?: string;
  }>;
  currentSearchRound: number;
  additionalSearchNeeded: boolean;
  additionalSearchReasoning: string;
  recommendedSearchCount?: number;
}

// Define more specific types for search results
interface SearchResult {
  query: string;
  reasoning: string;
  searchType: string;
  dateRange?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  };
  results: {
    results?: ResultItem[];
    filteredCount?: number;
    autopromptString?: string;
    error?: string;
    [key: string]: any; // Allow for additional properties from Exa API
  };
}

interface ResultItem {
  title?: string | null;
  url?: string;
  highlights?: string[];
  summary?: string;
  [key: string]: any; // Allow for additional properties from Exa API
}

export const researchAgent = tool({
  description: `A comprehensive research tool that handles the full research workflow including clarification questions, web searches, and evaluation. Can execute multiple targeted web searches based on context. Current date is ${formatCurrentDateTime()}`,
  
  parameters: z.object({
    conversationContext: z.string()
      .describe('Summary of the current conversation context and topic'),
    currentIntent: z.string()
      .describe('The current user intent or question'),
    clarificationResponses: z.array(z.string())
      .describe('User responses to any clarification questions')
      .optional(),
    previousResearchState: z.string()
      .describe('JSON serialized previous research state if continuing research')
      .optional(),
  }),
  
  execute: async ({ conversationContext, currentIntent, clarificationResponses = [], previousResearchState }) => {
    try {
      // Setup initial context or restore from previous state
      let context: ResearchContext;
      
      if (previousResearchState) {
        try {
          context = JSON.parse(previousResearchState);
          
          // Handle backward compatibility for older states without clarification rounds
          if (!context.clarificationRounds) {
            context.clarificationRounds = [];
            context.currentClarificationRound = 1;
          }
          
          // Handle backward compatibility for older states without search rounds
          if (!context.searchRounds) {
            context.searchRounds = [];
            context.currentSearchRound = 1;
          }
        } catch (error) {
          console.error("Error parsing previousResearchState:", error);
          // Fall back to creating a new context
          context = {
            conversationContext,
            currentIntent,
            phase: 'clarification',
            clarificationNeeded: false,
            clarificationQuestions: [],
            clarificationResponses: [],
            clarificationRounds: [],
            currentClarificationRound: 1,
            searchQueries: [],
            searchResults: [],
            searchRounds: [],
            currentSearchRound: 1,
            additionalSearchNeeded: false,
            additionalSearchReasoning: '',
            recommendedSearchCount: undefined,
          };
        }
      } else {
        context = {
          conversationContext,
          currentIntent,
          phase: 'clarification',
          clarificationNeeded: false,
          clarificationQuestions: [],
          clarificationResponses: [],
          clarificationRounds: [],
          currentClarificationRound: 1,
          searchQueries: [],
          searchResults: [],
          searchRounds: [],
          currentSearchRound: 1,
          additionalSearchNeeded: false,
          additionalSearchReasoning: '',
          recommendedSearchCount: undefined,
        };
      }
      
      // Update with any new clarification responses
      if (clarificationResponses.length > 0) {
        // Store the current responses
        context.clarificationResponses = clarificationResponses;
        
        // Store the completed round in history
        if (context.clarificationQuestions.length > 0) {
          context.clarificationRounds.push({
            questions: [...context.clarificationQuestions],
            responses: [...clarificationResponses]
          });
          
          console.log(`\n📝 Stored clarification round ${context.currentClarificationRound}:`);
          console.log(`   Questions: ${context.clarificationQuestions.join(', ')}`);
          console.log(`   Responses: ${clarificationResponses.join(', ')}`);
        }

        // Re-assess if more clarification is needed
        context = await assessFurtherClarificationNeeded(context);
        
        if (!context.clarificationNeeded) {
          // If no more clarification needed, proceed to search
          context.phase = 'search';
          console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()} (clarification complete)`);
        } else {
          // If more clarification needed, increment round and stay in clarification phase
          context.currentClarificationRound++;
          console.log(`\n📍 Additional clarification needed (Round ${context.currentClarificationRound})`);
        }
      }
      
      // STEP 1: Clarification Assessment (if in clarification phase)
      if (context.phase === 'clarification' && !context.clarificationNeeded) {
        console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()}`);
        context = await assessClarificationNeeded(context);
        
        // If clarification needed, return early with questions
        if (context.clarificationNeeded) {
          return {
            status: 'needs_clarification',
            questions: context.clarificationQuestions,
            clarificationRound: context.currentClarificationRound,
            totalRounds: context.clarificationRounds.length,
            researchState: JSON.stringify(context)
          };
        }
        
        // Otherwise, proceed to search phase
        context.phase = 'search';
        console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()} (no clarification needed)`);
      } else if (context.phase === 'clarification' && context.clarificationNeeded) {
        // If we already determined clarification is needed (from assessFurtherClarificationNeeded),
        // return early with the questions
        return {
          status: 'needs_clarification',
          questions: context.clarificationQuestions,
          clarificationRound: context.currentClarificationRound,
          totalRounds: context.clarificationRounds.length,
          researchState: JSON.stringify(context)
        };
      }
      
      // STEP 2: Generate and execute initial search queries if none exist yet
      if (context.searchQueries.length === 0) {
        // Determine initial search count based on complexity
        const { searchCount } = await determineSearchDepth(context);
        context = await generateAndExecuteSearches(context, searchCount);
        
        // Filter search results to only include relevant ones
        context = await filterSearchResults(context);
      }
      
      // STEP 3: Evaluate results and determine if more searches needed
      if (context.searchQueries.length > 0) {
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
            context.searchRounds.push({
              queries: roundQueries,
              results: roundResults,
              reasoning: "Initial search round" // Will be updated after evaluation
            });
            
            console.log(`\n📝 Stored search round ${context.currentSearchRound}:`);
            console.log(`   Queries: ${roundQueries.map(q => q.query).join(', ')}`);
          }
        }
        
        // Evaluate search results
        context = await evaluateSearchResults(context);
      }
      
      // STEP 4: Execute additional searches if needed and iterate until complete
      let iterativeSearchComplete = !context.additionalSearchNeeded;
      
      while (!iterativeSearchComplete) {
        console.log(`\n🔄 Starting search round ${context.currentSearchRound + 1}...`);
        
        // Determine how many additional searches to perform
        const additionalSearchCount = await determineAdditionalSearchCount(context);
        console.log(`\n🔍 Executing ${additionalSearchCount} follow-up searches for round ${context.currentSearchRound + 1}`);
        
        // Execute additional searches
        const previousQueriesCount = context.searchQueries.length;
        const previousResultsCount = context.searchResults.length;
        
        // Execute the searches
        context = await generateAndExecuteSearches(context, additionalSearchCount, true);
        
        // Filter only the new search results
        if (context.searchResults.length > previousResultsCount) {
          console.log(`\n🔍 Filtering search results for round ${context.currentSearchRound + 1}...`);
          
          // Create a temporary context with only the new results for filtering
          const tempContext = {
            ...context,
            searchResults: context.searchResults.slice(previousResultsCount)
          };
          
          // Filter only the new results
          const filteredTempContext = await filterSearchResults(tempContext);
          
          // Replace the new portion of the original context with the filtered results
          context.searchResults = [
            ...context.searchResults.slice(0, previousResultsCount),
            ...filteredTempContext.searchResults
          ];
        }
        
        // Extract content summaries from this round's search results
        const roundQueries = context.searchQueries.slice(previousQueriesCount);
        const roundResults = context.searchResults.slice(previousResultsCount);
        const contentSummary = await extractContentSummaryFromResults(roundResults);
        
        // Store this round in search history with content summary
        context.searchRounds.push({
          queries: roundQueries,
          results: roundResults,
          reasoning: context.additionalSearchReasoning,
          contentSummary: contentSummary
        });
        
        // Increment search round counter
        context.currentSearchRound++;
        console.log(`\n📝 Completed search round ${context.currentSearchRound}`);
        
        // Re-evaluate if more searches are needed
        context = await reassessSearchNeeds(context);
        
        // Check if we should continue searching
        iterativeSearchComplete = !context.additionalSearchNeeded;
        
        // Safety check - stop after reasonable number of rounds
        if (context.currentSearchRound >= 5) {
          console.log(`\n⚠️ Reached maximum search rounds (5). Concluding search.`);
          iterativeSearchComplete = true;
          context.additionalSearchNeeded = false;
        }
      }
      
      // STEP 5: Prepare final research package
      context.phase = 'complete';
      console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()}`);
      
      // Generate research summary
      const researchSummary = await generateResearchSummary(context);
      
      // Create the final result object
      const finalResult = {
        status: 'complete',
        searchRounds: context.searchRounds.map(round => ({
          queries: round.queries,
          reasoning: round.reasoning,
          resultCount: round.results.length
        })),
        searchResults: context.searchResults,
        researchSummary,
        clarificationExchange: context.clarificationRounds.length > 0 ? {
          rounds: context.clarificationRounds
        } : null
      };

      // Log what's being returned to the primary Claude model
      console.log('\n📦 RETURNING TO PRIMARY MODEL:');
      console.log('  Research summary length:', researchSummary.length);
      console.log('  Search rounds:', finalResult.searchRounds.length);
      console.log('  Total search results:', finalResult.searchResults.length);
      console.log('  Clarification exchanges:', finalResult.clarificationExchange ? finalResult.clarificationExchange.rounds.length : 0);
      console.log('  research summary:', researchSummary);
      console.log('==========================================\n');
      
      // Return completed research results
      return finalResult;
    } catch (error) {
      console.error("Unexpected error in researchAgent:", error);
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }
});

// Helper functions - implementation details for each step
async function assessClarificationNeeded(context: ResearchContext): Promise<ResearchContext> {
  // Use LLM to decide if clarification is needed
  const { object: clarificationDecision } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      clarificationNeeded: z.boolean(),
      reasoning: z.string(),
      questions: z.array(z.string()).max(3).optional(),
    }),
    prompt: `Given the following conversation context and user intent, determine if clarification questions are needed before proceeding with web research.

Conversation Context: ${context.conversationContext}
User Intent/Question: ${context.currentIntent}
Current Date: ${formatCurrentDateTime()}

Assess if the user's intent is clear enough to begin searching, or if clarification would lead to significantly better search results. Consider:
- Is the question ambiguous, vague, or open to multiple interpretations?
- Are there missing key details that would help narrow the search (like time period, location, specific domains)?
- Would a clarifying question substantially improve the quality of search results?

If clarification is needed, provide 1-3 specific, focused questions that would most improve search results.`,
  });

  context.clarificationNeeded = clarificationDecision.clarificationNeeded;
  console.log(`🤔 Clarification assessment: ${clarificationDecision.clarificationNeeded ? "NEEDED" : "NOT NEEDED"}`);
  console.log(`   Reasoning: ${clarificationDecision.reasoning}`);
  
  if (clarificationDecision.clarificationNeeded && clarificationDecision.questions) {
    context.clarificationQuestions = clarificationDecision.questions;
    console.log(`   Questions: ${clarificationDecision.questions.join(', ')}`);
  }
  
  return context;
}

// Function to assess if further clarification is needed after receiving responses
async function assessFurtherClarificationNeeded(context: ResearchContext): Promise<ResearchContext> {
  // Create history of all previous clarification exchanges
  const clarificationHistory = context.clarificationRounds
    .map((round, i) => 
      `Round ${i+1}:\nQuestions: ${round.questions.join('\n')}\nResponses: ${round.responses.join('\n')}`)
    .join('\n\n');
  
  // Current round responses
  const currentResponses = context.clarificationResponses.length > 0
    ? `\nCurrent Responses to Round ${context.currentClarificationRound}:\n${context.clarificationResponses.join('\n')}`
    : '';
  
  // Use LLM to decide if more clarification is needed
  const { object: clarificationDecision } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      clarificationNeeded: z.boolean(),
      reasoning: z.string(),
      questions: z.array(z.string()).max(3).optional(),
    }),
    prompt: `Given the conversation context, user intent, and previous clarification exchanges, determine if ADDITIONAL clarification questions are needed.

Conversation Context: ${context.conversationContext}
User Intent/Question: ${context.currentIntent}
Current Date: ${formatCurrentDateTime()}

Previous Clarification Exchanges:
${clarificationHistory}
${currentResponses}

Determine if you now have sufficient information to conduct an effective search, or if additional clarification would substantially improve results.

Only request additional clarification if absolutely necessary. If previous rounds have provided sufficient context, proceed to search.

If more clarification is needed, provide 1-3 specific, focused questions that address remaining unclear aspects.`,
  });

  context.clarificationNeeded = clarificationDecision.clarificationNeeded;
  console.log(`🤔 Further clarification assessment: ${clarificationDecision.clarificationNeeded ? "NEEDED" : "NOT NEEDED"}`);
  console.log(`   Reasoning: ${clarificationDecision.reasoning}`);
  
  if (clarificationDecision.clarificationNeeded && clarificationDecision.questions) {
    // Set new questions (previous responses already stored in clarificationRounds)
    context.clarificationQuestions = clarificationDecision.questions;
    context.clarificationResponses = []; // Reset responses for next round
    console.log(`   New questions: ${clarificationDecision.questions.join(', ')}`);
  }
  
  return context;
}

// Update the filterSearchResults function to use contentSummary
async function filterSearchResults(context: ResearchContext): Promise<ResearchContext> {
  // Skip if no search results
  if (context.searchResults.length === 0) return context;
  
  console.log('🔍 Filtering search results for relevance...');
  const filteredResults = [];
  
  // Helper function for delay
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  
  // Process each search result
  for (let i = 0; i < context.searchResults.length; i++) {
    const searchResult = context.searchResults[i];
    const query = searchResult.query;
    
    // Skip processing if no results or error
    if (!searchResult.results || !searchResult.results.results || searchResult.results.results.length === 0) {
      filteredResults.push(searchResult);
      continue;
    }
    
    console.log(`  Filtering ${searchResult.results.results.length} results from query: "${query}"`);
    
    // Variables to count kept and removed results
    let keptCount = 0;
    
    // Prepare for parallel processing with staggered starts
    const evaluationPromises = [];
    
    // Prepare clarification context from all rounds
    const clarificationContext = context.clarificationRounds.length > 0 
      ? `All Clarification Exchanges:
${context.clarificationRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Questions: ${round.questions.join('\n')}
  Answers: ${round.responses.join('\n')}`
).join('\n\n')}`
      : '';
    
    // Prepare previous search context - use contentSummary if available
    const previousSearchContext = context.searchRounds.length > 0
      ? `Previous Search Information:
${context.searchRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Queries: ${round.queries.map(q => q.query).join(', ')}
  Content Found: ${round.contentSummary || round.reasoning}`
).join('\n\n')}`
      : '';
    
    // Process each individual result - create evaluation promises with staggered starts
    for (let j = 0; j < searchResult.results.results.length; j++) {
      const result = searchResult.results.results[j];
      const resultIndex = j;
      
      // Stagger start times by 100ms to manage API rate limits
      const staggerDelay = j * 100;
      
      const evaluationPromise = (async () => {
        // Wait for the stagger delay before starting this evaluation
        await delay(staggerDelay);
        
        try {
          // Extract content for evaluation
          const title = result.title || '';
          const highlights = result.highlights?.join('\n') || '';
          const summary = result.summary || '';
          const url = result.url || '';
          
          // Evaluate relevance with smaller, faster model
          const { object: relevanceDecision } = await generateObject({
            model: anthropic("claude-3-5-haiku-latest"),
            schema: z.object({
              isRelevant: z.boolean(),
              rationale: z.string().describe("Briefly explain why this result is relevant or not")
            }),
            prompt: `Determine if this search result is relevant to the user's question:

Conversation Context: ${context.conversationContext}
User Question: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound}

${clarificationContext}

${previousSearchContext}

Search Query: "${query}"

Result to Evaluate:
Title: ${title}
URL: ${url}
Highlights: ${highlights}
Summary: ${summary}

A result is RELEVANT if it:
- Directly addresses an aspect of the user's question
- Provides important context or background
- Contains factual information needed for a complete answer
- Offers valuable perspective or expert insight on the topic
- Addresses aspects not covered by previous search results
- Relates to themes or topics established in the broader conversation context

A result is NOT RELEVANT if it:
- Is off-topic or only tangentially related
- Contains primarily promotional content
- Is too general when specific information is needed
- Is outdated when current information is required
- Duplicates information already found in previous search rounds
- Contains information that doesn't help answer the core question

Be selective - only keep truly relevant information. Evaluate ONLY this specific result considering all context provided.`
          });
          
          return {
            result,
            isRelevant: relevanceDecision.isRelevant,
            rationale: relevanceDecision.rationale,
            resultIndex,
            error: null
          };
        } catch (error) {
          console.error(`    ⚠️ Error filtering result "${result.title || 'unknown'}":`, error);
          // Return error information, but consider it relevant (fail open)
          return {
            result,
            isRelevant: true, // Fail open on error
            rationale: "Error during evaluation",
            resultIndex,
            error
          };
        }
      })();
      
      evaluationPromises.push(evaluationPromise);
    }
    
    // Wait for all evaluation promises to complete
    try {
      const results = await Promise.all(evaluationPromises);
      
      // Sort results by original index to maintain order
      results.sort((a, b) => a.resultIndex - b.resultIndex);
      
      // Process the evaluation results
      const filteredSearchResults = [];
      
      for (const evalResult of results) {
        if (evalResult.isRelevant) {
          filteredSearchResults.push(evalResult.result);
          keptCount++;
          
          // Log just the current search and that it's relevant
          console.log(`    "${evalResult.result.title || ''}" - Relevant`);
        } else {
          // Log just the current search and that it's not relevant
          console.log(`    "${evalResult.result.title || ''}" - Not relevant`);
        }
      }
      
      // Log only the summary of how many results were kept for this query
      console.log(`  Query "${query}": Kept ${keptCount}/${searchResult.results.results.length} results`);
      
      // Update with filtered results
      filteredResults.push({
        ...searchResult,
        results: { 
          ...searchResult.results, 
          results: filteredSearchResults,
          filteredCount: searchResult.results.results.length - filteredSearchResults.length
        }
      });
    } catch (error) {
      console.error(`Error processing evaluations for query "${query}":`, error);
      // On error, keep all results (fail open)
      filteredResults.push(searchResult);
    }
  }
  
  // Update context with filtered results
  context.searchResults = filteredResults;
  return context;
}

async function determineSearchDepth(context: ResearchContext): Promise<{searchCount: number}> {
  // Use LLM to determine initial search count based on complexity
  const { object: depthDecision } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      searchCount: z.number().min(2).max(4),
      reasoning: z.string(),
    }),
    prompt: `Determine the appropriate number of initial web searches needed for this query:

Conversation Context: ${context.conversationContext}
User Intent/Question: ${context.currentIntent}
${context.clarificationResponses.length > 0 ? `Clarification Responses: ${context.clarificationResponses.join('\n')}` : ''}

Based on complexity, decide how many searches (2-4) would be appropriate:
- 2 searches: For simple, straightforward queries with clear focus
- 3 searches: For moderately complex topics that benefit from multiple perspectives
- 4 searches: For complex or multifaceted topics requiring broader coverage

Provide a number and explanation for your decision.`,
  });
  
  console.log(`📊 Search depth determined: ${depthDecision.searchCount} searches`);
  console.log(`   Reasoning: ${depthDecision.reasoning}`);
  
  return { searchCount: depthDecision.searchCount };
}

async function generateAndExecuteSearches(context: ResearchContext, count: number, isFollowUp: boolean = false): Promise<ResearchContext> {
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
          prompt: `Based on all search results across previous rounds, create a comprehensive summary of what we know so far about the user's question. Focus on key facts and information that directly relates to answering the question.

User Question: ${context.currentIntent}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

Information from previous search rounds:
${allContentSummaries}

Create a concise but comprehensive summary of what we have learned so far. Structure it clearly to show what major aspects of the query have been covered and what information we already have. Highlight key facts, data points, and insights.`,
        });
        
        cumulativeKnowledge = knowledgeRepresentation;
      } catch (error) {
        console.error("Error creating knowledge representation for search generation:", error);
        
        // Fallback to simple round summaries if generation fails
        cumulativeKnowledge = context.searchRounds
          .map((round, i) => `Round ${i+1}: ${round.contentSummary || "No content summary"}`)
          .join("\n\n");
      }
    }

    // Generate missing information summary if this is a follow-up search
    let missingInformationSummary = "";
    if (isFollowUp && context.additionalSearchReasoning) {
      try {
        console.log(`🧠 Creating focused summary of information gaps...`);
        
        // Generate a more structured analysis of what's missing
        const { text: gapsAnalysis } = await generateText({
          model: anthropic("claude-3-5-haiku-latest"),
          prompt: `Based on the following evaluation of search results, create a focused, structured summary of what specific information is still missing or needs more detail.

Evaluation reasoning: ${context.additionalSearchReasoning}

Create a bullet-point list of the specific information gaps that new searches should target. Be precise about what we still need to learn.`,
        });
        
        missingInformationSummary = gapsAnalysis;
      } catch (error) {
        console.error("Error creating missing information summary:", error);
        missingInformationSummary = context.additionalSearchReasoning;
      }
    }

    // Different prompts for initial vs follow-up searches
    const promptBase = isFollowUp 
      ? `Based on previous search results, generate ${count} highly targeted follow-up searches to fill specific knowledge gaps:`
      : `Generate exactly ${count} search queries to gather comprehensive information:`;
      
    const { object: generatedQueries } = await generateObject({
      model: openai("gpt-4o"),
      schema: queryGenSchema,
      prompt: `${promptBase}

Conversation Context: ${context.conversationContext}
User Intent: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound + 1}
${context.clarificationRounds.length > 0 
  ? `All Clarifications: ${context.clarificationRounds.map((r, i) => 
    `Round ${i+1}:
     - Questions: ${r.questions.join(', ')}
     - Answers: ${r.responses.join(', ')}`
  ).join('\n')}` 
  : ''}

${isFollowUp ? `
====== WHAT WE ALREADY KNOW ======
${cumulativeKnowledge}
==============================

====== INFORMATION STILL MISSING ======
${missingInformationSummary}
==================================

Previous Search Rounds:
${context.searchRounds.map((round, i) => 
  `Round ${i+1}:
  - Queries: ${round.queries.map(q => q.query).join(', ')}
  - Key findings: ${round.contentSummary || "No content summary"}`
).join('\n\n')}
` : ''}
Current Date: ${formatCurrentDateTime()}

Generate ${count} queries that:
- ${isFollowUp 
  ? 'Target SPECIFIC information gaps identified above' 
  : 'Cover different aspects of the topic'}
- Are specific, focused, and clearly worded
- ${isFollowUp 
  ? 'Avoid searching for information we already have' 
  : 'Will yield relevant but diverse results'}
- ${isFollowUp 
  ? 'Use precise terminology related to the topic' 
  : 'Help build a comprehensive understanding'}

For each query, select the appropriate search type:
- "keyword": Use for specific terms, names, or exact phrases that should appear in results
- "neural": Use for conceptual searches requiring semantic understanding
- "auto": Only use when uncertain which type is better`,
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
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const searchPromises = [];
    
    // Launch searches with a small delay between each to avoid rate limits
    for (let i = 0; i < generatedQueries.queries.length; i++) {
      const queryObj = generatedQueries.queries[i];
      
      // Stagger the start of each search by 1 second
      const staggerDelay = i * 1000;
      
      const searchPromise = (async () => {
        // Wait for the stagger delay before starting this search
        await delay(staggerDelay);
        
        const searchConfig = {
          numResults: 4,
          type: queryObj.searchType,
          useAutoprompt: true,
          highlights: {
            numSentences: 4,
            highlightsPerUrl: 4
          } as const,
          summary: true as const,
          ...(queryObj.dateRange?.startPublishedDate && {
            startPublishedDate: queryObj.dateRange.startPublishedDate
          }),
          ...(queryObj.dateRange?.endPublishedDate && {
            endPublishedDate: queryObj.dateRange.endPublishedDate
          })
        };

        try {
          console.log(`Starting search ${i+1}: "${queryObj.query}"`);
          const result = await exa.searchAndContents(queryObj.query, searchConfig);
          
          // Log autoprompt if available
          if (result.autopromptString) {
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

// Update the evaluateSearchResults function to use contentSummary
async function evaluateSearchResults(context: ResearchContext): Promise<ResearchContext> {
  console.log(`\n🔍 Evaluating search results for round ${context.currentSearchRound}...`);
  
  // Generate a brief overview of each search for the model to evaluate
  const searchResultsSummary = context.searchResults.map((searchResult, index) => {
    const query = context.searchQueries[index]?.query || searchResult.query;
    let summary = `Search "${query}":`;
    
    if (!searchResult.results || !searchResult.results.results || searchResult.results.results.length === 0) {
      return `${summary} No results found`;
    }
    
    const resultCount = searchResult.results.results.length;
    summary += `\n- Found ${resultCount} results`;
    
    // Add some example titles
    const titles = searchResult.results.results.slice(0, 3).map((r: any) => r.title).filter(Boolean);
    if (titles.length > 0) {
      summary += `\n- Example results: ${titles.join(', ')}`;
    }
    
    // Add some example highlights
    const highlights = searchResult.results.results
      .slice(0, 2)
      .flatMap((r: any) => r.highlights?.slice(0, 1) || [])
      .filter(Boolean);
      
    if (highlights.length > 0) {
      summary += `\n- Key information: ${highlights.join(' | ')}`;
    }
    
    return summary;
  }).join('\n\n');
  
  // Create summary of previously discovered information
  const previousKnowledgeSummary = context.searchRounds.length > 0
    ? `Information Already Discovered:
${context.searchRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Queries: ${round.queries.map(q => q.query).join(', ')}
  Content: ${round.contentSummary || round.reasoning}`
).join('\n\n')}`
    : '';
  
  // Use LLM to evaluate the search results
  const { object: evaluation } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      searchResultsQuality: z.enum(['high', 'medium', 'low']),
      missingInformation: z.string(),
      additionalSearchNeeded: z.boolean(),
      additionalSearchReasoning: z.string(),
      recommendedSearchCount: z.number().min(1).max(4).optional(),
    }),
    prompt: `Evaluate the following search results and determine if additional searches are needed to provide a complete answer to the user's question.

Conversation Context: ${context.conversationContext}
User Question: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

${previousKnowledgeSummary ? previousKnowledgeSummary + '\n\n' : ''}
Current Search Results:
${searchResultsSummary}

Based on the search results so far, evaluate:
1. The quality of information retrieved (high/medium/low)
2. What important information is still missing or unclear
3. Whether additional searches would likely yield valuable new information
4. How many more searches (1-4) would be most effective if needed

Only recommend additional searches if they would provide substantial new information or perspectives rather than just more of the same.`,
  });

  // Update the current search round's reasoning if it exists
  if (context.searchRounds.length > 0) {
    const lastRoundIndex = context.searchRounds.length - 1;
    context.searchRounds[lastRoundIndex].reasoning = evaluation.additionalSearchReasoning;
  }
  
  // Update the context with the evaluation results
  context.additionalSearchNeeded = evaluation.additionalSearchNeeded;
  context.additionalSearchReasoning = evaluation.additionalSearchReasoning;
  context.recommendedSearchCount = evaluation.recommendedSearchCount;
  
  console.log(`\n📊 Search results evaluation:`);
  console.log(`   Quality: ${evaluation.searchResultsQuality.toUpperCase()}`);
  console.log(`   Missing information: ${evaluation.missingInformation}`);
  console.log(`   Additional search needed: ${evaluation.additionalSearchNeeded ? "YES" : "NO"}`);
  console.log(`   Reasoning: ${evaluation.additionalSearchReasoning}`);
  
  if (evaluation.additionalSearchNeeded && evaluation.recommendedSearchCount) {
    console.log(`   Recommended additional searches: ${evaluation.recommendedSearchCount}`);
  }
  
  return context;
}

// New function to reassess search needs after additional rounds
async function reassessSearchNeeds(context: ResearchContext): Promise<ResearchContext> {
  console.log(`\n🔍 Reassessing search needs after round ${context.currentSearchRound}...`);
  
  // Generate a summary of all search rounds with actual content found
  const searchRoundsSummary = context.searchRounds.map((round, index) => {
    const contentSummary = round.contentSummary || "No content summary available";
    return `Round ${index + 1}:
- Queries: ${round.queries.map(q => q.query).join('; ')}
- Found ${round.results.length} results
- Content found: 
${contentSummary}`;
  }).join('\n\n');
  
  // Create a cumulative knowledge representation
  let cumulativeKnowledge: string;
  try {
    console.log(`🧠 Creating cumulative knowledge representation...`);
    
    // Get all content summaries
    const allContentSummaries = context.searchRounds
      .map(round => round.contentSummary || "")
      .filter(Boolean)
      .join("\n\n");
    
    // Create a cohesive representation of everything we know so far
    const { text: knowledgeRepresentation } = await generateText({
      model: anthropic("claude-3-5-haiku-latest"),
      prompt: `Based on all search results across multiple rounds, create a comprehensive summary of what we know so far about the user's question. Focus on key facts, insights, and information that directly relates to answering the question.

User Question: ${context.currentIntent}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

Information from all search rounds:
${allContentSummaries}

Create a concise but comprehensive summary of what we have learned so far. Structure as bullet points under relevant categories. Focus on substantive information rather than general descriptions.`,
    });
    
    cumulativeKnowledge = knowledgeRepresentation;
  } catch (error) {
    console.error("Error creating knowledge representation:", error);
    
    // Fallback to raw summaries if knowledge representation fails
    cumulativeKnowledge = "Error creating knowledge representation. Raw content from rounds:\n\n" + 
      context.searchRounds
        .map((round, i) => `Round ${i+1}: ${round.contentSummary || "No content summary"}`)
        .join("\n\n");
  }
  
  // Use LLM to evaluate if more searches are needed
  const { object: evaluation } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      informationCompleteness: z.enum(['complete', 'partial', 'insufficient']),
      missingInformation: z.string(),
      keyInformationFound: z.string(),
      infoRedundancyLevel: z.enum(['low', 'medium', 'high']),
      additionalSearchNeeded: z.boolean(),
      additionalSearchReasoning: z.string(),
      recommendedSearchCount: z.number().min(1).max(3).optional(),
      diminishingReturns: z.boolean(),
    }),
    prompt: `After ${context.currentSearchRound} rounds of searches, evaluate if ADDITIONAL searches are needed to answer the user's question completely.

Conversation Context: ${context.conversationContext}
User Question: ${context.currentIntent}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

===== WHAT WE KNOW SO FAR =====
${cumulativeKnowledge}
=============================

Search Rounds Summary:
${searchRoundsSummary}

Total Queries: ${context.searchQueries.length}
Total Results: ${context.searchResults.length}

Based on all searches conducted so far, evaluate:
1. The completeness of information gathered (complete/partial/insufficient)
2. Key information we HAVE successfully found
3. What important information is still missing or unclear
4. The level of redundancy/repetition in recent results (low/medium/high)
5. Whether we're experiencing diminishing returns from more searches
6. How many more searches (1-3) would be effective if needed

IMPORTANT ASSESSMENT CRITERIA:
- "Complete" doesn't mean perfect or exhaustive - it means sufficient to provide a good answer
- "Diminishing returns" means we're finding mostly the same information in different sources
- High redundancy is a strong signal that further searching is unlikely to yield new insights
- The primary goal is to gather SUFFICIENT information to answer the user's question well

Only recommend additional searches if:
- They would provide SIGNIFICANT new information
- They would fill CRITICAL knowledge gaps
- The benefit clearly outweighs the cost of more searches
- There are specific, promising search directions not yet explored

If information is mostly complete OR redundancy is high, recommend stopping searches.`,
  });
  
  // Update the context with the reassessment results
  context.additionalSearchNeeded = evaluation.additionalSearchNeeded;
  context.additionalSearchReasoning = evaluation.additionalSearchReasoning;
  context.recommendedSearchCount = evaluation.recommendedSearchCount;
  
  // Override additionalSearchNeeded if diminishing returns and high redundancy
  if (evaluation.diminishingReturns && evaluation.infoRedundancyLevel === 'high') {
    if (evaluation.additionalSearchNeeded) {
      console.log(`\n⚠️ Overriding search decision: High redundancy and diminishing returns detected`);
      context.additionalSearchNeeded = false;
      context.additionalSearchReasoning = "Search terminated due to high redundancy and diminishing returns: " + 
        evaluation.additionalSearchReasoning;
    }
  }
  
  console.log(`\n📊 Search needs reassessment:`);
  console.log(`   Completeness: ${evaluation.informationCompleteness.toUpperCase()}`);
  console.log(`   Key information found: ${evaluation.keyInformationFound}`);
  console.log(`   Missing information: ${evaluation.missingInformation}`);
  console.log(`   Info redundancy level: ${evaluation.infoRedundancyLevel.toUpperCase()}`);
  console.log(`   Diminishing returns: ${evaluation.diminishingReturns ? "YES" : "NO"}`);
  console.log(`   Additional search needed: ${context.additionalSearchNeeded ? "YES" : "NO"}`);
  console.log(`   Reasoning: ${context.additionalSearchReasoning}`);
  
  if (context.additionalSearchNeeded && context.recommendedSearchCount) {
    console.log(`   Recommended additional searches: ${context.recommendedSearchCount}`);
  }
  
  return context;
}

// Update determine additional search count function
async function determineAdditionalSearchCount(context: ResearchContext): Promise<number> {
  if (context.recommendedSearchCount) {
    return context.recommendedSearchCount;
  }
  
  // Default to 2 searches if not specified
  return 2;
}

// Completely update the generateResearchSummary function to use all our accumulated knowledge
async function generateResearchSummary(context: ResearchContext): Promise<string> {
  try {
    console.log(`\n📝 Generating final research summary...`);
    
    // Create a comprehensive knowledge representation of everything we've learned
    let cumulativeKnowledge: string;
    
    try {
      // Get all content summaries from search rounds
      const allContentSummaries = context.searchRounds
        .map(round => round.contentSummary || round.reasoning)
        .filter(Boolean)
        .join("\n\n");
      
      // Create a structured summary of all clarification exchanges
      const clarificationSummary = context.clarificationRounds.length > 0
        ? context.clarificationRounds.map((round, idx) => 
            `Round ${idx + 1}:
            Questions: ${round.questions.join('\n')}
            Answers: ${round.responses.join('\n')}`
          ).join('\n\n')
        : '';
      
      // Create a cohesive representation of everything we know
      const { text: knowledgeRepresentation } = await generateText({
        model: anthropic("claude-3-5-haiku-latest"),
        prompt: `Based on all search results across all rounds, create a comprehensive outline of what we've learned about the user's question.

User Question: ${context.currentIntent}
${clarificationSummary ? `\nClarification Exchanges:\n${clarificationSummary}` : ''}

Information from all search rounds:
${allContentSummaries}

Create a structured outline of all the information discovered, organized by topic or theme. Focus on factual information directly relevant to the user's question.`,
      });
      
      cumulativeKnowledge = knowledgeRepresentation;
    } catch (error) {
      console.error("Error creating knowledge representation for final summary:", error);
      
      // Fallback to simpler approach if the knowledge representation fails
      cumulativeKnowledge = "Content from search rounds:\n\n" + 
        context.searchRounds
          .map((round, i) => `Round ${i+1}: ${round.contentSummary || round.reasoning || "No content"}`)
          .join("\n\n");
    }
    
    // Generate the final research summary using our comprehensive knowledge representation
    const { text: researchSummary } = await generateText({
      model: openai("gpt-4o"),
      prompt: `Create a comprehensive, well-structured research summary that answers the user's question based on all the information gathered during our research process.

User Question: ${context.currentIntent}

${context.clarificationRounds.length > 0 
  ? `Clarification Process:
${context.clarificationRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Questions: ${round.questions.join('\n')}
  Answers: ${round.responses.join('\n')}`
).join('\n\n')}` 
  : ''}

Research Process:
- Conducted ${context.searchRounds.length} rounds of searches
- Executed ${context.searchQueries.length} total search queries
- Found ${context.searchResults.length} sets of results

===== COMPREHENSIVE RESEARCH FINDINGS =====
${cumulativeKnowledge}
=========================================

Your task is to:
1. Synthesize all this information into a cohesive, comprehensive answer to the user's question
2. Structure the information logically with clear sections and subsections when appropriate
3. Include relevant details, data points, and insights discovered during research
4. Maintain a neutral, informative tone focused on accuracy
5. Include a "Sources" section at the end with a numbered list of the most important sources

Format the response as a complete, polished research summary that directly addresses the user's query.`,
    });
    
    return researchSummary;
  } catch (error) {
    console.error("Error generating research summary:", error);
    return "Failed to generate research summary due to an error.";
  }
}

// Add function to extract content summary from search results
async function extractContentSummaryFromResults(results: SearchResult[]): Promise<string> {
  // Skip if no results
  if (results.length === 0) return "No results found";
  
  // Collect all the highlight passages and summaries
  let allHighlights: string[] = [];
  let allSummaries: string[] = [];
  
  // Extract highlights and summaries from results
  results.forEach(searchResult => {
    if (searchResult.results && searchResult.results.results) {
      searchResult.results.results.forEach((result: ResultItem) => {
        // Add highlights
        if (result.highlights && result.highlights.length > 0) {
          allHighlights = [...allHighlights, ...result.highlights.slice(0, 3)];
        }
        
        // Add summary
        if (result.summary) {
          allSummaries.push(result.summary);
        }
      });
    }
  });
  
  // Limit the number of highlights and summaries to prevent token explosion
  allHighlights = allHighlights.slice(0, 8);
  allSummaries = allSummaries.slice(0, 4);
  
  // If we have very little content, return it directly
  if (allHighlights.length === 0 && allSummaries.length === 0) {
    return "No content extracted from results";
  }
  
  if (allHighlights.length <= 3 && allSummaries.length <= 2) {
    return `
Key highlights:
${allHighlights.map(h => `- ${h}`).join('\n')}

Summaries:
${allSummaries.map(s => `- ${s.slice(0, 200)}...`).join('\n')}
`;
  }
  
  // For larger result sets, use AI to condense the information
  try {
    console.log(`🧠 Condensing search results information...`);
    
    const { text: contentSummary } = await generateText({
      model: openai("gpt-4o"),
      prompt: `Condense the following information extracted from web search results into a concise summary of key facts and insights. Focus on extracting the most important and unique information.

Highlights from search results:
${allHighlights.map((h, index) => `[${index+1}] ${h}`).join('\n\n')}

Summaries from search results:
${allSummaries.map((s, index) => `[${index+1}] ${s.slice(0, 300)}...`).join('\n\n')}

Provide a bullet-point summary of the key facts and insights from this information. Avoid repetition and focus on the most substantive information. Limit to 6-8 bullet points.`,
    });
    
    return contentSummary;
  } catch (error) {
    console.error("Error condensing search results:", error);
    
    // Fallback to simpler format if condensing fails
    return `
Key highlights (sample):
${allHighlights.slice(0, 4).map(h => `- ${h}`).join('\n')}

Summaries (sample):
${allSummaries.slice(0, 2).map(s => `- ${s.slice(0, 200)}...`).join('\n')}
`;
  }
} 