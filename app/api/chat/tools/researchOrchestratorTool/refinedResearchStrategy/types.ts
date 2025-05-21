// app/api/chat/tools/researchOrchestratorTool/refinedResearchStrategy/types.ts

import { ResearchPlan } from '../researchStrategy/schema';

/**
 * Defines the input structure for the agent responsible for generating a refined research plan.
 * This agent takes the output of an iterative refinement evaluation and the previous plan
 * to formulate a new, more targeted research strategy.
 */
export interface GenerateRefinedResearchPlanInput {
  /** The original, overarching main research objective. Used to ensure all refinements stay aligned. */
  mainObjective: string;

  /** The ResearchPlan object from the immediately preceding iteration that was deemed insufficient. */
  previousPlan: ResearchPlan;

  /** The rationale provided by the evaluation agent explaining why the previous iteration was insufficient. */
  evaluationRationale: string;

  /** 
   * A summary of the specific information still missing after the previous iteration, 
   * as identified by the evaluation agent.
   */
  missingInformationSummary: string;

  /** 
   * An array of specific, actionable research prompts suggested by the evaluation agent 
   * to address the identified gaps.
   */
  refinedResearchPrompts: string[];

  /** The current date (e.g., "YYYY-MM-DD") to provide temporal context for the new plan. */
  currentDate: string;
}