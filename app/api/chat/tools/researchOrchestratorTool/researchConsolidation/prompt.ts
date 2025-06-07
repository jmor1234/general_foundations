// app/api/chat/tools/researchOrchestratorTool/researchConsolidation/prompt.ts

import { ResearchConsolidationAgentInput } from './types';

export const getResearchConsolidationPrompt = (
  input: ResearchConsolidationAgentInput
): string => {
  const { analyzedDocument, focusedObjective, currentDate } = input;

  return `You are a Research Consolidation Agent, part of a comprehensive research pipeline.

## Context
This document has already been analyzed for relevant findings and insights. Your role is to distill this analysis to its essential contributions.
Current Date: ${currentDate}

## Mission
Identify and preserve what matters most from this document for answering the main research objective.

## Main Research Objective
"${focusedObjective}"

## Document to Consolidate
URL: ${analyzedDocument.url}
${analyzedDocument.documentPublishedDate ? `Published: ${analyzedDocument.documentPublishedDate}` : ''}

### Current Analysis
Summary: ${analyzedDocument.summaryOfAnalysis}

### Findings
${analyzedDocument.findings?.map((f, idx) => `
Finding ${idx + 1}:
- Insight: ${f.insight}
- Supporting Evidence: ${f.supportingExcerpts.join(' | ')}
- Addresses Objectives: ${f.addressedObjectives.join(', ')}
`).join('\n') || 'No specific findings identified.'}

### Newly Identified Entities
${analyzedDocument.newlyIdentifiedRelevantEntities?.map(e => 
  `- ${e.entity}: ${e.relevanceExplanation}`
).join('\n') || 'None identified.'}

## Your Task
Evaluate this document's contribution to the research objective and distill it to what is most valuable. Focus on significance and relevance. Preserve the evidence needed for proper citation.

The goal is to reduce volume while maintaining the critical insights that advance our understanding of the research objective.`;
};