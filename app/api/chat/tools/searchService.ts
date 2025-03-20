// app/api/chat/tools/searchService.ts
import Exa from 'exa-js';
import { SearchResult } from './types';

// Create Exa client
const exa = new Exa(process.env.EXA_API_KEY);

/**
 * Search configuration type
 */
export type SearchConfig = {
  numResults?: number;
  type?: 'neural' | 'keyword' | 'auto';
  useAutoprompt?: boolean;
  highlights?: {
    numSentences?: number;
    highlightsPerUrl?: number;
  };
  summary?: true; // Exa API only accepts true or undefined for summary
  startPublishedDate?: string;
  endPublishedDate?: string;
};

/**
 * Default search configuration
 */
const DEFAULT_SEARCH_CONFIG: SearchConfig = {
  numResults: 5,
  type: 'auto',
  useAutoprompt: true,
  highlights: {
    numSentences: 4,
    highlightsPerUrl: 3
  },
  summary: true
};

/**
 * Performs a search using the Exa API
 */
export async function performSearch(query: string, config: Partial<SearchConfig> = {}): Promise<SearchResult> {
  // Merge default config with provided config
  const searchConfig = {
    ...DEFAULT_SEARCH_CONFIG,
    ...config,
    highlights: {
      ...DEFAULT_SEARCH_CONFIG.highlights,
      ...(config.highlights || {})
    }
  };
  
  try {
    // Execute the search via Exa
    return await exa.searchAndContents(query, searchConfig as any);
  } catch (error) {
    console.error(`Search error for query "${query}":`, error);
    return {
      results: [],
      error: error instanceof Error ? error.message : 'Unknown search error'
    };
  }
}

/**
 * Execute multiple searches in parallel with staggered timing to avoid rate limits
 */
export async function performParallelSearches(
  queries: Array<{
    query: string;
    type: 'neural' | 'keyword' | 'auto';
    dateRange?: { start?: string, end?: string };
  }>
): Promise<SearchResult[]> {
  // Execute searches with staggered timing to avoid rate limits
  const searchPromises = queries.map((query, index) => 
    new Promise<SearchResult>(resolve => {
      setTimeout(() => {
        performSearch(query.query, {
          type: query.type,
          startPublishedDate: query.dateRange?.start,
          endPublishedDate: query.dateRange?.end
        }).then(resolve);
      }, index * 1000); // 1 second stagger
    })
  );
  
  return Promise.all(searchPromises);
}

/**
 * Utility to check if a query has an autoprompt
 */
export async function hasAutoprompt(query: string): Promise<string | null> {
  try {
    // Use search with a minimal configuration to check autoprompt
    const result = await exa.search(query, { 
      useAutoprompt: true,
      numResults: 1 
    });
    
    return result.autopromptString || null;
  } catch (error) {
    console.error(`Error checking autoprompt for "${query}":`, error);
    return null;
  }
} 