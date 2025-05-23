// app/api/chat/tools/researchOrchestratorTool/researchConsolidation/schema.ts

import { z } from 'zod';

/**
 * Schema for the consolidated document output from the Research Consolidation Agent.
 * This agent distills an analyzed document to its essential contributions.
 */
export const consolidatedDocumentSchema = z.object({
  url: z.string().describe("Source URL for citation"),
  
  primaryContribution: z.string().describe(
    "What this document uniquely contributes to answering the research objective"
  ),
  
  essentialFindings: z.array(z.object({
    finding: z.string().describe("A key finding from this document"),
    
    evidence: z.string().describe("Supporting evidence for this finding"),
    
    significance: z.string().describe("Why this finding matters for the research")
  })).describe("The most important findings from this document"),
  
  addressedObjectives: z.string().describe(
    "Which research objectives this document addresses and how"
  )
});

/**
 * TypeScript type inferred from the consolidatedDocumentSchema.
 */
export type ConsolidatedDocument = z.infer<typeof consolidatedDocumentSchema>;