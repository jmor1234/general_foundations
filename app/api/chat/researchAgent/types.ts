// app/api/chat/researchAgent/types.ts

/**
 * Result from the clarification agent
 */
export type ClarificationResult = {
  needsClarification: boolean;
  reasoning: string;
  clarificationQuestions?: string[];
  assumptionsIfProceeding?: string[];
};

/**
 * Result from the search query agent
 */
export type SearchQueryResult = {
  reasoning: string;
  keywordQueries: string[];
  neuralQueries: string[];
  dateFilters?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  };
};

/**
 * Parameters for Exa search API calls
 */
export interface SearchParams {
  query: string;
  type: 'keyword' | 'neural';
  dateFilters?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  };
}

/**
 * Processed and normalized search result 
 */
export interface ProcessedSearchResult {
  title: string;
  url: string;
  highlights: string[];
  summary: string;
  publishedDate?: string;
  source: string;
  searchType: 'keyword' | 'neural';
  originalQuery: string;
}

/**
 * Final research result returned to the user
 */
export type ResearchResult = {
  needsClarification?: boolean;
  reasoning: string;
  clarificationQuestions?: string[];
  results?: ProcessedSearchResult[];
  sources?: {
    title: string;
    url: string;
    source: string;
  }[];
}; 