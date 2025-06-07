// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/types.ts

import { ConsolidatedDocument } from '../researchConsolidation/schema';
import { ResearchPlan } from '../researchStrategy/schema';

/**
 * Defines the input structure for the Final Synthesis Agent.
 * This agent takes the consolidated research data and the overall research context
 * to generate a final, coherent Markdown report.
 */
export interface FinalSynthesisAgentInput {
  /** 
   * An array of consolidated documents from the research consolidation phase.
   * Each document contains its essential contributions, distilled findings, and evidence.
   */
  consolidatedDocuments: ConsolidatedDocument[];

  /** 
   * The research plan that guided this research execution. 
   * Contains the `focusedObjective` the final report must address.
   */
  researchPlan: ResearchPlan;
  
  /**
   * The current date when the synthesis is being performed.
   */
  currentDate: string;
}

