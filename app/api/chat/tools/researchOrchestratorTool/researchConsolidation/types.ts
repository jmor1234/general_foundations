// app/api/chat/tools/researchOrchestratorTool/researchConsolidation/types.ts

import { AnalyzedDocument } from '../contentAnalysis/types';

/**
 * Input structure for the Research Consolidation Agent.
 * This agent distills a single analyzed document to its essential contributions.
 */
export interface ResearchConsolidationAgentInput {
  /** The analyzed document to consolidate */
  analyzedDocument: AnalyzedDocument;
  
  /** The focused research objective to evaluate importance against */
  focusedObjective: string;
  
  /** Specific aspects or questions to investigate for this focused objective */
  focusAreas: string[];
  
  /** Important entities, concepts, or terms central to this research objective */
  keyEntities: string[];
  
  /** The current date when the consolidation is being performed */
  currentDate: string;
}