//  app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/types.ts

import { ConsolidatedDocument } from '../researchConsolidation/schema';
import { ResearchPlan } from '../researchStrategy/schema';

export interface IterativeRefinementAgentInput {
  /** 
   * The array of consolidated documents from all iterations so far.
   * These documents have been distilled to their essential contributions,
   * reducing token usage while preserving high-signal content.
   */
  consolidatedDocuments: ConsolidatedDocument[];

  /** 
   * The original research plan guiding the overall research.
   * This contains the mainObjective and subAgent objectives to evaluate against.
   */
  researchPlan: ResearchPlan;

  /** The current iteration number (e.g., 1 for the first evaluation, 2 after the first refinement, etc.). */
  iterationCount: number;

  /** 
   * Summary of missing information from the *previous* evaluation, if this is not the first iteration.
   * This helps assess if the current iteration successfully addressed previously identified gaps.
   */
  previousMissingInformationSummary?: string; // Consider a more structured object later if needed
}