// app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/schema.ts
import { z } from 'zod';

/**
 * Defines the structured output of the Iterative Refinement Evaluation Agent.
 * Assesses research sufficiency and guides further iterations if needed.
 */
export const iterativeRefinementAgentOutputSchema = z.object({
  /** True if current research is sufficient; false if another iteration is needed. */
  isSufficient: z.boolean().describe(
    "Decision on whether the current research findings are sufficient."
  ),

  /** Concise rationale for the isSufficient decision. */
  evaluationRationale: z.string().describe(
    "Explanation for the sufficiency assessment."
  ),

  /** 
   * Summary of missing information to guide the next research iteration.
   * Populated only if isSufficient is false.
   */
  missingInformationSummary: z.string().optional().describe(
    "Details of information gaps if research is insufficient."
  ),
  
  /** 
   * Optional specific prompts or questions for the next research iteration.
   * Used if isSufficient is false.
   */
  refinedResearchPrompts: z.array(z.string()).optional().describe(
    "Actionable prompts for the next research round if current is insufficient."
  ),

  /** True if research is concluded due to diminishing returns, not absolute completeness. */
  stoppedDueToDiminishingReturns: z.boolean().default(false).describe(
    "Indicates if conclusion is due to diminishing returns."
  )
}).describe(
  "Output determining research sufficiency and guiding next steps."
);

/**
 * TypeScript type inferred from the iterativeRefinementAgentOutputSchema.
 */
export type IterativeRefinementAgentOutput = z.infer<typeof iterativeRefinementAgentOutputSchema>;