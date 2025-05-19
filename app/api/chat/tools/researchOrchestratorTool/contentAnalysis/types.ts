// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/types.ts

import { ExaCategory } from '../constants'; // For targetSourceTypes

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

  /**
   * The Exa query (or queries) that originally surfaced this URL and led to its SQA assessment.
   * Provides direct context on the search terms used.
   */
  contributingExaQueries: string[];

  /**
   * Influential snippets from SQA phase (based on highlights/summaries).
   * Provided as guidance; agent must review fullText comprehensively.
   */
  sqaInfluentialSnippets: string[];

  /** Rationales from SQA phase explaining why the URL was flagged. */
  sqaRationales: string[];

  /** The published date of the document (e.g., "YYYY-MM-DD"), if available. Provides temporal context. */
  documentPublishedDate?: string;

  /** The current date (e.g., "YYYY-MM-DD") when the analysis is being performed. Provides "as of" context. */
  currentDate: string;
}
