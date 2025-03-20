import { z } from 'zod';

/**
 * Core research context that tracks the entire research process
 */
export interface ResearchContext {
  // Request parameters
  question: string;             // Primary research question
  conversationContext: string;  // Context from conversation
  
  // Clarification state
  needsClarification: boolean;
  clarificationQuestions: string[];
  clarificationResponses: string[];
  
  // Search state
  searchRound: number;
  searches: Array<{
    query: string;
    type: 'neural' | 'keyword' | 'auto';
    dateRange?: { start?: string, end?: string };
    results: SearchResult;
    relevantResults: ResultItem[];
  }>;
  
  // Knowledge state
  currentKnowledge: string;     // What we currently know
  missingInformation: string;   // Information gaps
  needsMoreSearches: boolean;
  
  // Final result
  finalSummary?: string;
}

/**
 * Search result structure from Exa API
 */
export interface SearchResult {
  results?: ResultItem[];
  filteredCount?: number;
  autopromptString?: string;
  error?: string;
  [key: string]: unknown; // Allow for additional properties from Exa API
}

/**
 * Individual result item from a search
 */
export interface ResultItem {
  title?: string | null;
  url?: string;
  highlights?: string[];
  summary?: string;
  [key: string]: unknown; // Allow for additional properties from Exa API
}

/**
 * Return type when clarification is needed from the user
 */
export interface ClarificationResult {
  status: 'needs_clarification';
  questions: string[];
  researchState: string; // Serialized state to restore context
}

/**
 * Return type for completed research with final results
 */
export interface CompletedResult {
  status: 'complete';
  searchRounds: Array<{
    queries: Array<{query: string; type: string}>;
    resultCount: number;
  }>;
  researchSummary: string; // Final research summary
  clarificationExchange: {
    questions: string[];
    responses: string[];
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
export type ResearchResult = ClarificationResult | CompletedResult | ErrorResult;

/**
 * Zod schemas for LLM responses
 */
export const clarificationSchema = z.object({
  needsClarification: z.boolean(),
  questions: z.array(z.string()).optional(),
  reasoning: z.string(),
});

export const searchQuerySchema = z.object({
  queries: z.array(z.object({
    query: z.string(),
    type: z.enum(['neural', 'keyword', 'auto']),
    reasoning: z.string(),
    dateRange: z.object({
      start: z.string().optional(),
      end: z.string().optional(),
    }).optional(),
  })),
});

export const evaluationSchema = z.object({
  currentKnowledge: z.string(),
  missingInformation: z.string(),
  needsMoreSearches: z.boolean(),
  reasoning: z.string(),
}); 