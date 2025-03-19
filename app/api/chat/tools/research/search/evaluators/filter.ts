// app/api/chat/tools/research/search/evaluators/filter.ts
import { generateObject, generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { ResearchContext, SearchResult, ResultItem } from '../../shared/types';
import { executeWithStaggeredDelays } from '../../shared/utils';
import { 
  log,
  LogLevel,
  logSubPhase,
  logError,
  logSearchResults
} from '../../shared/logging';
import { relevanceEvaluationPrompt, contentSummaryPrompt } from './prompts';

/**
 * Filters search results for relevance using LLM evaluation
 * Evaluates each result individually to determine if it directly addresses the user's query
 */
export async function filterSearchResults(context: ResearchContext): Promise<ResearchContext> {
  if (context.searchResults.length === 0) return context;
  
  logSubPhase("Filtering Search Results");
  log(LogLevel.INFO, `Filtering ${context.searchResults.length} sets of search results`);
  
  const filteredResults = [];
  
  // Process each search query's results
  for (let i = 0; i < context.searchResults.length; i++) {
    const searchResult = context.searchResults[i];
    const query = searchResult.query;
    
    // Skip empty result sets
    if (!searchResult.results || !searchResult.results.results || searchResult.results.results.length === 0) {
      log(LogLevel.WARN, `No results to filter for query: "${query}"`);
      filteredResults.push(searchResult);
      continue;
    }
    
    log(LogLevel.INFO, `Filtering ${searchResult.results.results.length} results from query: "${query}"`);
    
    try {
      // Prepare context for relevance evaluation
      const clarificationContext = context.clarificationRounds.length > 0 
        ? `All Clarification Exchanges:
${context.clarificationRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Questions: ${round.questions.join('\n')}
  Answers: ${round.responses.join('\n')}`
).join('\n\n')}`
        : '';
      
      const previousSearchContext = context.searchRounds.length > 0
        ? `Previous Search Information:
${context.searchRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Queries: ${round.queries.map(q => q.query).join(', ')}
  Content Found: ${round.contentSummary || round.reasoning}`
).join('\n\n')}`
        : '';
      
      // Use staggered execution to evaluate each result
      const processFn = async (result: ResultItem, resultIndex: number) => {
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
            prompt: relevanceEvaluationPrompt(
              context,
              query,
              title,
              url,
              highlights,
              summary,
              clarificationContext,
              previousSearchContext
            )
          });
          
          return {
            result,
            isRelevant: relevanceDecision.isRelevant,
            rationale: relevanceDecision.rationale,
            resultIndex,
            error: null
          };
        } catch (error) {
          logError(`Relevance Evaluation for "${result.title || 'unknown'}"`, error as Error);
          // Fail open on error (keep the result)
          return {
            result,
            isRelevant: true,
            rationale: "Error during evaluation",
            resultIndex,
            error
          };
        }
      };
      
      // Evaluate all results with staggered execution
      const results = await executeWithStaggeredDelays(
        searchResult.results.results, 
        processFn,
        100
      );
      
      // Preserve original result order
      results.sort((a, b) => a.resultIndex - b.resultIndex);
      
      // Collect only relevant results
      const filteredSearchResults = [];
      const relevantEvaluations = [];
      
      for (const evalResult of results) {
        if (evalResult.isRelevant) {
          filteredSearchResults.push(evalResult.result);
          relevantEvaluations.push(evalResult);
        }
      }
      
      // Log search results in a structured format
      logSearchResults(query, 
        filteredSearchResults.map(r => ({
          title: r.title || '[No title]',
          url: r.url,
          highlights: r.highlights || []
        })), 
        searchResult.results.results.length
      );
      
      // Update the search result with filtered items
      filteredResults.push({
        ...searchResult,
        results: { 
          ...searchResult.results, 
          results: filteredSearchResults,
          filteredCount: searchResult.results.results.length - filteredSearchResults.length
        }
      });
    } catch (error) {
      logError(`Filter Processing for "${query}"`, error as Error);
      log(LogLevel.WARN, `Error processing evaluations, keeping all results as fallback`);
      // Keep all results on error (fail open)
      filteredResults.push(searchResult);
    }
  }
  
  // Update context with filtered results
  context.searchResults = filteredResults;
  return context;
}

/**
 * Extract content summary from search results
 */
export async function extractContentSummaryFromResults(results: SearchResult[]): Promise<string> {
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
      prompt: contentSummaryPrompt(allHighlights, allSummaries),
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