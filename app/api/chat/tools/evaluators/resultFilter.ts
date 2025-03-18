// app/api/chat/tools/evaluators/resultFilter.ts
import { generateObject, generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { ResearchContext, SearchResult, ResultItem } from '../types/researchTypes';
import { contentSummaryPrompt } from '../prompts/summary';
import { relevanceEvaluationPrompt } from '../prompts/evaluation';

/**
 * Filters search results for relevance using LLM evaluation
 * Evaluates each result individually to determine if it directly addresses the user's query
 * Uses staggered parallel processing to manage API rate limits
 */
export async function filterSearchResults(context: ResearchContext): Promise<ResearchContext> {
  if (context.searchResults.length === 0) return context;
  
  console.log('🔍 Filtering search results for relevance...');
  const filteredResults = [];
  
  // Helper function for delayed execution
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  
  // Process each search query's results
  for (let i = 0; i < context.searchResults.length; i++) {
    const searchResult = context.searchResults[i];
    const query = searchResult.query;
    
    // Skip empty result sets
    if (!searchResult.results || !searchResult.results.results || searchResult.results.results.length === 0) {
      filteredResults.push(searchResult);
      continue;
    }
    
    console.log(`  Filtering ${searchResult.results.results.length} results from query: "${query}"`);
    
    let keptCount = 0;
    const evaluationPromises = [];
    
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
    
    // Evaluate each result with staggered starts to manage API rate limits
    for (let j = 0; j < searchResult.results.results.length; j++) {
      const result = searchResult.results.results[j];
      const resultIndex = j;
      const staggerDelay = j * 100;
      
      const evaluationPromise = (async () => {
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
          console.error(`    ⚠️ Error filtering result "${result.title || 'unknown'}":`, error);
          // Fail open on error (keep the result)
          return {
            result,
            isRelevant: true,
            rationale: "Error during evaluation",
            resultIndex,
            error
          };
        }
      })();
      
      evaluationPromises.push(evaluationPromise);
    }
    
    // Wait for all evaluations to complete
    try {
      const results = await Promise.all(evaluationPromises);
      
      // Preserve original result order
      results.sort((a, b) => a.resultIndex - b.resultIndex);
      
      // Collect only relevant results
      const filteredSearchResults = [];
      
      for (const evalResult of results) {
        if (evalResult.isRelevant) {
          filteredSearchResults.push(evalResult.result);
          keptCount++;
          console.log(`    "${evalResult.result.title || ''}" - Relevant`);
        } else {
          console.log(`    "${evalResult.result.title || ''}" - Not relevant`);
        }
      }
      
      console.log(`  Query "${query}": Kept ${keptCount}/${searchResult.results.results.length} results`);
      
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
      console.error(`Error processing evaluations for query "${query}":`, error);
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