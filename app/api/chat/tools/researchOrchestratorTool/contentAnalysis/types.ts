// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/types.ts

import { z } from 'zod';
import { ExaCategory } from '../constants'; // For targetSourceTypes - Not used here, but good for consistency if needed later
import { contentAnalysisAgentOutputSchema } from './schema';

/**
 * Defines the input structure for the Content Analysis Agent.
 * This agent analyzes the full text of a URL against specific research objectives.
 */
export interface ContentAnalysisAgentInput {
  /** The URL of the web content to be analyzed, used for citation and traceability. */
  url: string;

  /** The full textual content retrieved from the URL. This is the primary document for analysis. */
  fullText: string;

  /** The main overarching research objective for the entire research task. Provides broader context. */
  mainResearchObjective: string;

  /** Specific sub-agent objectives that this URL's fullText is intended to address. */
  relevantSubAgentObjectives: string[];

  /** The published date of the document (e.g., "YYYY-MM-DD"), if available. Provides temporal context. */
  documentPublishedDate?: string;

  /** The current date (e.g., "YYYY-MM-DD") when the analysis is being performed. Provides "as of" context. */
  currentDate: string;
}

/**
 * TypeScript type inferred from the contentAnalysisAgentOutputSchema.
 * Represents the direct structured data returned by the LLM after analyzing a single document.
 */
export type ContentAnalysisAgentOutput = z.infer<typeof contentAnalysisAgentOutputSchema>;

/**
 * Represents the fully processed output for a single analyzed document,
 * combining the LLM's analysis with essential input context.
 */
export interface AnalyzedDocument extends ContentAnalysisAgentOutput {
  url: string;
  relevantSubAgentObjectives: string[];
  mainResearchObjective: string; // Pass through for easier access by subsequent phases
  documentPublishedDate?: string; // Pass through
}
