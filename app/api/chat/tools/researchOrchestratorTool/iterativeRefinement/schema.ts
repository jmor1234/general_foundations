// app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/schema.ts
import { z } from 'zod';

/**
 * Structured schema defining the evaluation outcome of the Iterative Refinement Agent.
 * Determines sufficiency of research findings and clearly directs subsequent research actions.
 */
export const iterativeRefinementAgentOutputSchema = z.object({
  /** 
   * Indicates whether the current research adequately covers the primary research objectives.
   * True means objectives have been sufficiently met; false means further iteration is required.
   */
  isSufficient: z.boolean().describe(
    "Determines if the current research findings sufficiently address the main research objective."
  ),

  /** 
   * Provides a clear and concise explanation supporting the sufficiency assessment.
   * Must explicitly reference evaluation criteria and key insights from analyzed documents.
   */
  evaluationRationale: z.string().describe(
    "Detailed rationale explaining why the research is or isn't sufficient."
  ),

  /** 
   * Summarizes critical gaps or uncertainties still present in the research.
   * Required only when isSufficient is false.
   */
  missingInformationSummary: z.string().optional().describe(
    "Summarizes remaining critical information gaps needing resolution in the next iteration."
  ),

  /** 
   * Specific, actionable research prompts or questions to address identified gaps.
   * Provided only if further research is required (isSufficient is false).
   */
  refinedResearchPrompts: z.array(z.string()).optional().describe(
    "Targeted questions or prompts to guide subsequent research efforts."
  ),

  /** 
   * Indicates if research concluded primarily due to diminishing returns rather than full completeness.
   * Defaults to false. Set to true explicitly when diminishing returns justifies concluding research.
   */
  stoppedDueToDiminishingReturns: z.boolean().default(false).describe(
    "Specifies if the decision to stop was due to diminishing returns, not complete objective fulfillment."
  )
}).describe(
  "Structured evaluation results guiding the sufficiency decision and actionable next research steps."
);

/**
 * TypeScript type inferred from iterativeRefinementAgentOutputSchema.
 */
export type IterativeRefinementAgentOutput = z.infer<typeof iterativeRefinementAgentOutputSchema>;
