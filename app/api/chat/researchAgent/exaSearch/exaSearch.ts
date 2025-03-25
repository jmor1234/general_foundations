// app/api/chat/researchAgent/exaSearch/exaSearch.ts

import Exa from 'exa-js';
import { SearchParams, ProcessedSearchResult } from '../types';

// Initialize Exa client
const exa = new Exa(process.env.EXA_API_KEY);

// Execute a single search with rate limiting and retry logic
export const executeSearch = async (params: SearchParams, maxRetries = 3): Promise<ProcessedSearchResult[]> => {
  const { query, type, dateFilters } = params;
  let retries = 0;
  
  console.log(`Executing ${type} search: "${query}"`);
  
  while (retries <= maxRetries) {
    try {
      // Use the correct Exa API parameters
      const result = await exa.searchAndContents(query, {
        type,
        numResults: 5,
        useAutoprompt: false,
        highlights: {
          numSentences: 4,
          highlightsPerUrl: 4
        },
        summary: true,
        ...(dateFilters || {})
      });
      
      // Process and normalize results
      return result.results.map(item => ({
        title: item.title || 'No title available',
        url: item.url,
        highlights: item.highlights || [],
        summary: item.summary || 'No summary available',
        publishedDate: item.publishedDate || undefined,
        source: new URL(item.url).hostname,
        searchType: type,
        originalQuery: query
      }));
    } catch (error) {
      if (retries === maxRetries) {
        console.error(`Failed after ${maxRetries} retries for "${query}":`, error);
        return [];
      }
      
      const delay = Math.pow(2, retries) * 1000; // Exponential backoff
      console.log(`Retry ${retries + 1}/${maxRetries} for "${query}" after ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
      retries++;
    }
  }
  
  return []; // Fallback return in case loop exits unexpectedly
}

// Implement rate limiting for multiple searches
export const executeSearchesWithRateLimit = async (searches: SearchParams[]): Promise<ProcessedSearchResult[]> => {
  const allResults: ProcessedSearchResult[] = [];
  const batchSize = 5; // Max 5 requests per second
  
  // Process in batches to respect rate limits
  for (let i = 0; i < searches.length; i += batchSize) {
    const batch = searches.slice(i, i + batchSize);
    
    // Execute batch in parallel
    const batchResults = await Promise.all(
      batch.map(params => executeSearch(params))
    );
    
    // Flatten and add to all results
    allResults.push(...batchResults.flat());
    
    // If there are more batches, wait 1 second before next batch
    if (i + batchSize < searches.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  return allResults;
}

// Main function to execute all queries
export const performExaSearches = async (
  keywordQueries: string[],
  neuralQueries: string[],
  dateFilters?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  }
): Promise<ProcessedSearchResult[]> => {
  // Prepare all search parameters
  const allSearches: SearchParams[] = [
    ...keywordQueries.map(query => ({ 
      query, 
      type: 'keyword' as const,
      dateFilters 
    })),
    ...neuralQueries.map(query => ({ 
      query, 
      type: 'neural' as const,
      dateFilters 
    }))
  ];
  
  // Execute all searches with rate limiting
  return await executeSearchesWithRateLimit(allSearches);
}