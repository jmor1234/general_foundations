// app/api/chat/tools/researchOrchestratorTool/exaSearch/types.ts

import { QueryGenerationOutput } from '../queryGeneration/schema';
import { ResearchPlan } from '../researchStrategy/schema';
import { EXA_CATEGORIES, ExaCategory as OriginalExaCategory } from '../constants'; // Assuming EXA_CATEGORIES and ExaCategory are exported from here

// Re-export ExaCategory for use within this module if needed elsewhere, or for clarity
export type ExaCategory = OriginalExaCategory;
export { EXA_CATEGORIES }; // Re-export EXA_CATEGORIES if needed by other files in this module

// Configuration for a single Exa API search call (URL-only search)
export interface ExaSearchConfig {
  query: string;
  type: 'keyword' | 'neural'; // Internal logic for how to treat the query
  numResults: number;
  category?: ExaCategory; // Use the specific ExaCategory type
  startPublishedDate?: string; // YYYY-MM-DD
  endPublishedDate?: string; // YYYY-MM-DD
}

// Represents a single processed search result from Exa (URL-only search)
export interface ExaSearchHit {
  url: string;
  title?: string | null; // Allow null as per SDK potential output
  publishedDate?: string;
  author?: string;
  exaScore?: number; // Score from Exa for this specific hit
}

// Represents the outcome of executing one Exa query (keyword or neural)
export interface SingleExaQueryOutcome {
  focusedObjective: string;
  originalQuery: string;
  queryType: 'keyword' | 'neural';
  configUsed: ExaSearchConfig; // The configuration prepared for Exa
  success: boolean;
  results?: ExaSearchHit[];
  error?: { message: string; name?: string; details?: unknown };
}

// Type for the main orchestrator function's input, referencing existing types
export interface OrchestrateInitialExaSearchInput {
  generatedQueries: QueryGenerationOutput;
  researchPlan: ResearchPlan;
} 