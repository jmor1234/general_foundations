// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/schema.ts

import { z } from 'zod';

/**
 * Defines the structured output for a single finding (an insight and its evidence)
 * extracted from the document, relevant to a specific research sub-objective.
 */
const findingSchema = z.object({
  insight: z.string().describe(
    "A concise key insight, piece of information, or answer extracted from the document. This insight must directly address one of the specified research sub-objectives."
  ),
  supportingExcerpts: z.array(z.string()).min(1).describe(
    "One or more precise, verbatim text excerpts from the document that directly support and provide evidence for the insight. Each excerpt should be a direct quote."
  ),
  addressedObjectives: z.array(z.string()).min(1).describe(
    "The specific research sub-objectives (verbatim, as provided in the input) that this insight addresses. List all applicable."
  )
});

/**
 * Defines the structured output for a newly identified relevant entity or keyword
 * discovered during the analysis of the document.
 */
const newlyIdentifiedEntitySchema = z.object({
  entity: z.string().describe(
    "A specific entity (e.g., person, organization, product, technology, specific concept, keyword) newly identified in the document as being highly relevant to the overall research goals."
  ),
  relevanceExplanation: z.string().describe(
    "A brief explanation of why this newly identified entity is considered highly relevant to achieving the original research objectives, potentially offering new avenues for investigation or refining understanding."
  ),
  relatedSubObjectives: z.array(z.string()).optional().describe(
    "Specific objectives that this newly identified entity is particularly pertinent to. Omit if relevance is general or not directly tied to specific input objectives."
  )
});

/**
 * Zod schema for the structured output of the Content Analysis Agent after processing a single document.
 * This output synthesizes information relevant to the given research objectives.
 */
export const contentAnalysisAgentOutputSchema = z.object({
  findings: z.array(findingSchema).optional().describe(
    "A list of key insights and their supporting evidence extracted from the document. Each finding is linked to specific research sub-objectives it addresses. If no relevant insights are found for any objectives, this array can be empty."
  ),
  newlyIdentifiedRelevantEntities: z.array(newlyIdentifiedEntitySchema).optional().describe(
    "A list of new, significant entities or keywords discovered in this document that were not explicitly part of the initial queries or objectives but are identified as highly relevant for potentially refining future research or deepening understanding. Omit this field if no such new, highly relevant entities are found."
  ),
  summaryOfAnalysis: z.string().describe(
    "A concise overall summary of the document's relevance and contribution to the stated research objectives, based on the findings. This should briefly note the primary value derived from this document for the research task and indicate how substantially it addressed the targeted objectives."
  )
}).describe("Structured output from the Content Analysis Agent after processing a single document against specified research objectives.");

/**
 * TypeScript type inferred from the contentAnalysisAgentOutputSchema.
 * Represents the structured data returned after analyzing a single document.
 */
export type ContentAnalysisAgentOutput = z.infer<typeof contentAnalysisAgentOutputSchema>;

