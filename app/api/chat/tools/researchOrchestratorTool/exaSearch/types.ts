// app/api/chat/tools/researchOrchestratorTool/exaSearch/types.ts

import { SubAgentGeneratedQueries } from '../researchOrchestrator';
import { ResearchPlan } from '../researchStrategy/schema';
import { EXA_CATEGORIES, ExaCategory as OriginalExaCategory } from '../constants'; // Assuming EXA_CATEGORIES and ExaCategory are exported from here

// Re-export ExaCategory for use within this module if needed elsewhere, or for clarity
export type ExaCategory = OriginalExaCategory;
export { EXA_CATEGORIES }; // Re-export EXA_CATEGORIES if needed by other files in this module

// Configuration for a single Exa API search call
export interface ExaSearchConfig {
  query: string;
  type: 'keyword' | 'neural'; // Internal logic for how to treat the query
  numResults: number;
  contents: {
    highlights?: { numSentences: number; highlightsPerUrl: number; query?: string };
    summary?: { query?: string }; // To enable summary, pass summary: true to SDK
    livecrawl?: 'auto' | 'always' | 'fallback' | 'never'; // In our type, but not used by searchAndContents SDK method
  };
  category?: ExaCategory; // Use the specific ExaCategory type
  startPublishedDate?: string; // YYYY-MM-DD
  endPublishedDate?: string; // YYYY-MM-DD
}

// Represents a single processed search result from Exa
export interface ExaSearchHit {
  url: string;
  title?: string | null; // Allow null as per SDK potential output
  highlights?: string[];
  summary?: string;
  publishedDate?: string;
  author?: string;
  exaScore?: number; // Score from Exa for this specific hit
}

// Represents the outcome of executing one Exa query (keyword or neural)
export interface SingleExaQueryOutcome {
  subAgentId: string;
  originalQuery: string;
  queryType: 'keyword' | 'neural';
  configUsed: ExaSearchConfig; // The configuration prepared for Exa
  success: boolean;
  results?: ExaSearchHit[];
  error?: { message: string; name?: string; details?: any };
}

// Type for the main orchestrator function's input, referencing existing types
export interface OrchestrateInitialExaSearchInput {
  generatedQueriesPerSubAgent: SubAgentGeneratedQueries[];
  researchPlan: ResearchPlan;
} 