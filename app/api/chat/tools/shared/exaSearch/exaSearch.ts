// app/api/chat/tools/shared/exaSearch/exaSearch.ts

import Exa from 'exa-js';
import { SearchParams, ProcessedSearchResult } from '../types'; // Adjusted path

// Initialize Exa client - Ensure EXA_API_KEY is loaded appropriately (e.g., in route.ts or via config)
// Potential Issue: process.env might not be directly available here depending on bundling/runtime.
// Consider passing the initialized Exa client or API key down.
let exa: Exa | undefined;
function getExaClient(): Exa {
    if (!exa) {
        if (!process.env.EXA_API_KEY) {
            throw new Error("EXA_API_KEY environment variable is not set.");
        }
        exa = new Exa(process.env.EXA_API_KEY);
    }
    return exa;
}

// Execute a single search with rate limiting and retry logic
export const executeSearch = async (params: SearchParams, maxRetries = 3): Promise<ProcessedSearchResult[]> => {
  const { query, type, dateFilters, max_results_per_query } = params; // Added max_results_per_query
  let retries = 0;
  const exaClient = getExaClient();
  
  console.log(`Executing ${type} search: "${query}" (Max Results: ${max_results_per_query ?? 5})`);
  
  while (retries <= maxRetries) {
    try {
      // Use the correct Exa API parameters
      const result = await exaClient.searchAndContents(query, {
        type,
        numResults: max_results_per_query ?? 5, // Use parameter or default
        useAutoprompt: true,
        highlights: {
          numSentences: 4,
          highlightsPerUrl: 4
        },
        summary: true, // Changed back to boolean true based on docs/usage
        ...(dateFilters || {})
      });
      
      // Process and normalize results
      return result.results.map(item => ({
        title: item.title || 'No title available',
        url: item.url,
        highlights: item.highlights || [],
        summary: item.summary || 'No summary available',
        publishedDate: item.publishedDate || undefined,
        source: item.url ? new URL(item.url).hostname : 'Unknown',
        searchType: type,
        originalQuery: query
      }));
    } catch (error) {
      console.error(`Exa search failed for "${query}" (Retry ${retries}/${maxRetries}):`, error);
      if (retries === maxRetries) {
        console.error(`Failed after ${maxRetries} retries for "${query}".`);
        return []; // Return empty on final failure
      }
      
      const delay = Math.pow(2, retries) * 1000; // Exponential backoff
      console.log(`Retrying ${type} search for "${query}" in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      retries++;
    }
  }
  
  return []; // Fallback return in case loop exits unexpectedly
}

// Implement rate limiting for multiple searches
export const executeSearchesWithRateLimit = async (searches: SearchParams[]): Promise<ProcessedSearchResult[]> => {
  const allResults: ProcessedSearchResult[] = [];
  const batchSize = 5; // Max 5 requests per second (adjust if needed)
  
  console.log(`Executing ${searches.length} searches in batches of ${batchSize}...`);
  
  // Process in batches to respect rate limits
  for (let i = 0; i < searches.length; i += batchSize) {
    const batch = searches.slice(i, i + batchSize);
    
    console.log(`   - Processing batch ${i / batchSize + 1}...`);
    // Execute batch in parallel
    const batchPromises = batch.map(params => executeSearch(params));
    const batchResultsArrays = await Promise.all(batchPromises);
    
    // Flatten and add to all results
    const flattenedBatchResults = batchResultsArrays.flat();
    allResults.push(...flattenedBatchResults);
    console.log(`   - Batch ${i / batchSize + 1} completed, added ${flattenedBatchResults.length} results.`);
    
    // If there are more batches, wait 1 second before next batch
    if (i + batchSize < searches.length) {
      console.log('   - Waiting 1s before next batch...');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  console.log(`All batches completed. Total results: ${allResults.length}`);
  return allResults;
}

// Main function to execute all queries (Used by exaDeepSearchTool)
export const performExaSearches = async (
  keywordQueries: string[],
  neuralQueries: string[],
  dateFilters?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  },
  max_results_per_query?: number // Added config pass-through
): Promise<ProcessedSearchResult[]> => {
  // Prepare all search parameters
  const allSearches: SearchParams[] = [
    ...keywordQueries.map(query => ({ 
      query, 
      type: 'keyword' as const,
      dateFilters,
      max_results_per_query // Pass config
    })),
    ...neuralQueries.map(query => ({ 
      query, 
      type: 'neural' as const,
      dateFilters,
      max_results_per_query // Pass config
    }))
  ];
  
  // Execute all searches with rate limiting
  return await executeSearchesWithRateLimit(allSearches);
} 