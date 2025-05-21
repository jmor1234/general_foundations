// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/schema.ts
import { z } from 'zod';

/**
 * Zod schema for the structured output of the Final Synthesis Agent.
 * The primary output is a comprehensive Markdown report synthesizing the research findings.
 */
export const finalSynthesisAgentOutputSchema = z.object({
  /**
   * The final research report formatted in Markdown.
   * This report should clearly address the main research objective, 
   * incorporate relevant findings and excerpts from analyzed documents,
   * and include well-formatted Markdown links (e.g., [domain.com](URL)) for citations.
   */
  reportMarkdown: z.string().describe(
    "The final synthesized research report in Markdown format."
  ),
  // Future: Consider adding other metadata fields if necessary,
  // e.g., title: z.string().optional(), wordCount: z.number().optional(), etc.
}).describe(
  "Structured output from the Final Synthesis Agent, containing the final research report."
);

/**
 * TypeScript type inferred from the finalSynthesisAgentOutputSchema.
 */
export type FinalSynthesisAgentOutput = z.infer<typeof finalSynthesisAgentOutputSchema>;