// app/api/chat/tools/research/search/service.ts

import Exa from 'exa-js';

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
  summary?: true; // Can only be true or undefined for Exa API
  startPublishedDate?: string;
  endPublishedDate?: string;
};

/**
 * Default search configuration
 */
const DEFAULT_SEARCH_CONFIG: SearchConfig = {
  numResults: 4,
  type: 'auto',
  useAutoprompt: true,
  highlights: {
    numSentences: 4,
    highlightsPerUrl: 4
  },
  summary: true
};

/**
 * Performs a search using the Exa API
 * Abstracts the implementation details of the search provider
 */
export async function performSearch(query: string, config: Partial<SearchConfig> = {}) {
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
    return await exa.searchAndContents(query, searchConfig as unknown as Parameters<typeof exa.searchAndContents>[1]);
  } catch (error) {
    console.error(`Search error for query "${query}":`, error);
    return {
      results: [],
      error: error instanceof Error ? error.message : 'Unknown search error'
    };
  }
}

/**
 * Utility to check if a query has an autoprompt
 * Useful for determining if a search would be effective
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