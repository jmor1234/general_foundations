// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/types.ts

import { AnalyzedDocument } from '../contentAnalysis/types';
import { ResearchPlan } from '../researchStrategy/schema';
import { IterativeRefinementAgentOutput } from '../iterativeRefinement/schema';

/**
 * Defines the input structure for the Final Synthesis Agent.
 * This agent takes the cumulative analyzed research data and the overall research context
 * to generate a final, coherent Markdown report.
 */
export interface FinalSynthesisAgentInput {
  /** 
   * An array of all analyzed documents from all successful content analysis phases 
   * across all research iterations. This contains the core findings, excerpts, and summaries.
   */
  analyzedDocuments: AnalyzedDocument[];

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

