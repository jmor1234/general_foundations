import { ConsolidatedUrlInfo } from '../researchOrchestrator';

/**
 * Represents the outcome of attempting to fetch full content for a single URL,
 * including the original SQA context.
 */
export interface FullContentItem {
  url: string;
  fullText: string | null;
  success: boolean; // True if full text was successfully retrieved and is non-empty
  error?: {
    message: string;
    name?: string;
    statusCode?: number; // If available from Exa error
    details?: unknown;
  };
  originalConsolidatedUrlInfo: ConsolidatedUrlInfo; // Preserve SQA context and other details
}

/**
 * Input for the main orchestrator function of the content retrieval phase.
 */
export interface OrchestrateContentRetrievalInput {
  consolidatedResearchLeads: ConsolidatedUrlInfo[];
} 