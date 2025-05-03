// app/api/chat/tools/shared/types.ts

/**
 * Result from the clarification agent (Used by Answer & DeepSearch tools)
 */
export type ClarificationResult = {
  needsClarification: boolean;
  reasoning: string;
  clarificationQuestions?: string[];
  assumptionsIfProceeding?: string[];
};

/**
 * Result from the search query agent (Used by DeepSearch tool)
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
 * Parameters for Exa search API calls (Used internally by DeepSearch)
 */
export interface SearchParams {
  query: string;
  type: 'keyword' | 'neural';
  dateFilters?: {
    startPublishedDate?: string;
    endPublishedDate?: string;
  };
  max_results_per_query?: number; // Added for DeepSearch tool config
}

/**
 * Processed and normalized search result (Output of DeepSearch tool)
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
 * Represents a single answer result from the Exa /answer endpoint (Output of Answer tool)
 */
export interface AnswerResultData {
    query: string; // The specific query that yielded this answer
    answer?: string;
    citations?: Array<{
        title?: string | null;
        url?: string;
    }>;
    error?: string; // Optional error message if this specific query failed
}

/**
 * Represents a single similar result from the Exa /findSimilar endpoint (Output of FindSimilar tool)
 */
export interface SimilarResultData {
    title?: string | null;
    url?: string;
    score?: number; // Similarity score
    // Include content if requested?
    highlights?: string[];
    summary?: string;
    error?: string; // Optional error message
}

// --- Specific Tool Return Types ---

/**
 * Final result structure returned by the exaAnswerTool
 */
export type ExaAnswerToolResult = {
  needsClarification: boolean;
  clarificationQuestions?: string[];
  reasoning?: string; // Reasoning from AnswerQueryAgent
  results?: AnswerResultData[]; // Array of answers from primary/alternative queries
  error?: string; 
};

/**
 * Final result structure returned by the exaDeepSearchTool
 */
export type ExaDeepSearchToolResult = {
  needsClarification: boolean;
  clarificationQuestions?: string[];
  reasoning?: string; // Reasoning from SearchQueryAgent
  results?: ProcessedSearchResult[]; // Filtered search results
  error?: string;
};

/**
 * Final result structure returned by the exaFindSimilarTool
 */
export type ExaFindSimilarToolResult = {
    needsClarification: false; // Clarification not typically needed here
    results?: SimilarResultData[];
    error?: string;
}; 