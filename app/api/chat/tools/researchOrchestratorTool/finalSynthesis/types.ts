// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/types.ts

import { ConsolidatedDocument } from '../researchConsolidation/schema';
import { ResearchPlan } from '../researchStrategy/schema';
import { IterativeRefinementAgentOutput } from '../iterativeRefinement/schema';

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
   * The original research plan that guided the entire research effort. 
   * Crucially contains the `mainObjective` the final report must address.
   */
  researchPlan: ResearchPlan;

  /** 
   * The output from the final call to the iterativeRefinementAgent.
   * Provides context on the overall sufficiency and rationale of the research process.
   */
  iterativeRefinementEvaluation: IterativeRefinementAgentOutput;
}

