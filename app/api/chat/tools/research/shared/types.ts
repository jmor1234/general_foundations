// app/api/chat/tools/research/shared/types.ts
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Main state object that tracks the entire research process
 */
export interface ResearchContext {
  conversationContext: string;  // Background context from the conversation
  currentIntent: string;        // The user's current question or intent
  phase: 'clarification' | 'search' | 'complete'; // Current phase of research
  clarificationNeeded: boolean;
  clarificationQuestions: string[] | null;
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
    contentSummary?: string; // Summary of content found in this round
  }>;
  currentSearchRound: number;
  additionalSearchNeeded: boolean;
  additionalSearchReasoning: string;
  recommendedSearchCount?: number;
}

/**
 * Represents results from a single search query
 */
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

/**
 * Individual result item from a search
 */
export interface ResultItem {
  title?: string | null;
  url?: string;
  highlights?: string[];
  summary?: string;
  [key: string]: any; // Allow for additional properties from Exa API
}

/**
 * Return type when clarification is needed from the user
 */
export interface ClarificationResult {
  status: 'needs_clarification';
  questions: string[] | null;
  clarificationRound: number;
  totalRounds: number;
  researchState: string; // Serialized state to restore context
}

/**
 * Return type for completed research with final results
 */
export interface FinalResearchResult {
  status: 'complete';
  searchRounds: Array<{
    queries: Array<{query: string; searchType: string; reasoning: string}>;
    reasoning: string;
    resultCount: number;
  }>;
  searchResults: SearchResult[];
  researchSummary: string; // Final research summary
  clarificationExchange: {
    rounds: Array<{
      questions: string[];
      responses: string[];
    }>;
  } | null;
}

/**
 * Return type for errors during the research process
 */
export interface ErrorResult {
  status: 'error';
  error: string;
}

/**
 * Union type of all possible return values from the research agent
 */
export type ResearchAgentResult = ClarificationResult | FinalResearchResult | ErrorResult; 