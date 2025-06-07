// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/schema.ts
import { z } from 'zod';

/**
 * Zod schema for the structured output of the Final Synthesis Agent.
 * The primary output is a comprehensive Markdown report synthesizing the research findings.
 */
export const finalSynthesisAgentOutputSchema = z.object({
  /**
   * An optional outline or plan for structuring the final research report.
   * This allows the agent to first think about the document structure, 
   * key sections, and the flow of information before generating the full Markdown.
   */
  reportOutline: z.string().describe(
    "The proposed outline or plan for the final document. Enables a structured approach to synthesis."
  ),

  /**
   * The final research report formatted in Markdown.
   * This report should clearly address the main research objective, 
   * incorporate relevant findings and excerpts from analyzed documents,
   * and include well-formatted Markdown links (e.g., [domain.com](URL)) for citations.
   * The structure should follow the `reportOutline` if provided.
   */
  finalDocument: z.string().describe(
    "The final synthesized document"
  ),

  /**
   * Optional analysis recommendations when quantitative analysis could enhance research insights.
   */
  analysisRecommendations: z.array(z.object({
    dataDescription: z.string().describe(
      "What data exists that could be analyzed"
    ),
    
    sourceUrl: z.string().describe(
      "URL citation for where this data was found"
    ),
    
    data: z.union([
      z.string(),
      z.record(z.unknown()),
      z.array(z.unknown())
    ]).describe(
      "The actual data values to analyze (can be string, object, or array format)"
    ),
    
    potentialInsights: z.string().describe(
      "What insights analysis might reveal"
    ),
    
    suggestedApproach: z.string().describe(
      "High-level approach for analyzing this data"
    )
  })).optional().describe(
    "Analysis opportunities identified across the research. Only present when quantitative analysis would materially enhance understanding."
  )
}).describe(
  "Structured output from the Final Synthesis Agent, containing the report outline and the final research report."
);

/**
 * TypeScript type inferred from the finalSynthesisAgentOutputSchema.
 */
export type FinalSynthesisAgentOutput = z.infer<typeof finalSynthesisAgentOutputSchema>;