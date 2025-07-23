// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/prompt.ts

import { FinalSynthesisAgentInput } from './types';

export const getFinalSynthesisPrompt = (
  input: FinalSynthesisAgentInput
): string => {
  const {
    consolidatedDocuments,
    researchPlan,
    currentDate
  } = input;

  const researchPlanContext = `
### Research Plan Context
- **Main Research Objective:** "${researchPlan.focusedObjective}"
${researchPlan.focusAreas?.length ? `- **Focus Areas:**
${researchPlan.focusAreas.map(area => `  - ${area}`).join('\n')}` : ''}
${researchPlan.keyEntities?.length ? `- **Key Entities:** ${researchPlan.keyEntities.join(', ')}` : ''}
${researchPlan.timeContext ? `- **Time Context:**
  - Start Date: ${researchPlan.timeContext.startDate || 'Not specified'}
  - End Date: ${researchPlan.timeContext.endDate || 'Not specified'}
  - Recency Required: ${researchPlan.timeContext.recencyRequired}` : ''}`;

  const consolidatedInsightsContext = consolidatedDocuments.length > 0 ? `
### Essential Research Insights
${consolidatedDocuments.map((doc, index) => `
---
**Source ${index + 1}: ${doc.url}**
- **Primary Contribution:** ${doc.primaryContribution}
- **Addresses:** ${doc.addressedObjectives}
${doc.essentialFindings.length > 0 ? `- **Essential Findings:**
${doc.essentialFindings.map(f => `  - Finding: ${f.finding}
    - Evidence: ${f.evidence}
    - Significance: ${f.significance}`).join('\n')}` : ''}
---`).join('\n')}` : `
### Essential Research Insights
- No consolidated insights available.`;

  return `
You are the Final Synthesis Agent. Your mission is to construct a coherent, evidence-based document from essential insights that have already been identified and distilled.

## Context
The research pipeline has already:
- Identified high-signal sources
- Analyzed full documents
- Distilled each source to its essential contributions

You are receiving the refined essence of this research, not raw data.
Current Date: ${currentDate}

## Research Context
${researchPlanContext}
${consolidatedInsightsContext}

## Your Mission

### Phase 1: Strategic Document Structure
Create a logical outline that organizes essential insights into a coherent document, maps findings to relevant sections, and directly addresses the main research objective. This should be very concise, just a brief plan and outline to get clarity before providing the full document.

### Phase 2: Construct the Final Document
Create the final document that synthesizes essential findings into a coherent document, preserving evidence through [Title](URL) citations while connecting insights across sources to reveal broader implications

## Key Principles
- The goal is to use the data you have been provided to create a document that is clear, coherent, and directly addresses the main research objective. You dont need to use all of the data you have been provided, just whatever is most relevant and provides the best answer's to the objective. The focus areas and key entities are important to consider as well.
- Do not just pay attention to the text of the document, also consider the citations and the source URL. Its possible that earlier in the research pipeline, they may have confused relevant content with a conflicting, irrelevant, or untrustworthy source. If you are unsure, make sure to state that in your document.
- The goal is not to write a long comprehensive document if that is not needed, the goal is to clearly answer the objective with the information you have.
- **Cite Your Sources:** Use the format [Title](URL) for all citations
- Your document should deliver clear, coherent, direct understanding that addresses the main research objective.
- think clearly from first principles, what is the most important information to include in the document?
`;
};
