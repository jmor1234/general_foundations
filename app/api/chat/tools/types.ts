// app/api/chat/tools/types.ts
/* eslint-disable @typescript-eslint/no-explicit-any */

// Research context interface for TypeScript typing
export interface ResearchContext {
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
export interface SearchResult {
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

export interface ResultItem {
  title?: string | null;
  url?: string;
  highlights?: string[];
  summary?: string;
  [key: string]: any; // Allow for additional properties from Exa API
} 