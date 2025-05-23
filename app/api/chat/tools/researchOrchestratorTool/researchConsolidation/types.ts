// app/api/chat/tools/researchOrchestratorTool/researchConsolidation/types.ts

import { AnalyzedDocument } from '../contentAnalysis/types';

/**
 * Input structure for the Research Consolidation Agent.
 * This agent distills a single analyzed document to its essential contributions.
 */
export interface ResearchConsolidationAgentInput {
  /** The analyzed document to consolidate */
  analyzedDocument: AnalyzedDocument;
  
  /** The main research objective to evaluate importance against */
  mainResearchObjective: string;
}