//  app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/types.ts

import { AnalyzedDocument } from '../contentAnalysis/types';
import { ResearchPlan } from '../researchStrategy/schema';

export interface IterativeRefinementAgentInput {
  /** The array of analyzed documents from the previous content analysis phase. */
  analyzedDocuments: AnalyzedDocument[];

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