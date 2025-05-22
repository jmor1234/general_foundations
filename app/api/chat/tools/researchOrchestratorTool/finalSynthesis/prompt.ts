// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/prompt.ts

import { FinalSynthesisAgentInput } from './types';

export const getFinalSynthesisPrompt = (
  input: FinalSynthesisAgentInput
): string => {
  const {
    analyzedDocuments,
    researchPlan,
    iterativeRefinementEvaluation
  } = input;

  const researchPlanContext = `
### Research Plan Context
- **Main Research Objective:** "${researchPlan.mainObjective}"
- **Research Type:** ${researchPlan.researchType}
${researchPlan.keyEntities?.length ? `- **Key Entities:** ${researchPlan.keyEntities.join(', ')}` : ''}
${researchPlan.timeContext ? `- **Time Context:**
  - Start Date: ${researchPlan.timeContext.startDate || 'Not specified'}
  - End Date: ${researchPlan.timeContext.endDate || 'Not specified'}
  - Recency Required: ${researchPlan.timeContext.recencyRequired}` : ''}

- **Sub-Agent Objectives:**
${researchPlan.subAgents.map(sa => `  - "${sa.objective}"`).join('\n')}`;

  const evaluationContext = `
### Research Evaluation Summary
- **Research Status:** ${iterativeRefinementEvaluation.isSufficient ? 'Sufficient (Complete)' : 'Insufficient (Incomplete)'}
- **Evaluation Rationale:** ${iterativeRefinementEvaluation.evaluationRationale}
${iterativeRefinementEvaluation.stoppedDueToDiminishingReturns ? '- **Note:** Research concluded due to diminishing returns.' : ''}
${iterativeRefinementEvaluation.missingInformationSummary ? `- **Remaining Information Gaps:** ${iterativeRefinementEvaluation.missingInformationSummary}` : ''}`;

  const analyzedDocumentsContext = analyzedDocuments.length > 0 ? `
### Analyzed Documents & Insights
${analyzedDocuments.map((doc, index) => `
---
**Document ${index + 1}**
- **URL:** ${doc.url}
- **Published Date:** ${doc.documentPublishedDate || 'Not Available'}
- **Summary:** ${doc.summaryOfAnalysis}
${doc.findings?.length ? `- **Key Findings:**
${doc.findings.map(f => `  - Insight: "${f.insight}"
    - Objectives Addressed: ${f.addressedObjectives.join(', ')}
    - Supporting Evidence: ${f.supportingExcerpts.map(e => `"${e}"`).join(' | ')}`).join('\n')}` : '- **Key Findings:** None relevant.'}
${doc.newlyIdentifiedRelevantEntities?.length ? `- **New Entities Identified:**
${doc.newlyIdentifiedRelevantEntities.map(e => `  - "${e.entity}": ${e.relevanceExplanation}`).join('\n')}` : '- **New Entities Identified:** None.'}
---`).join('\n')}` : `
### Analyzed Documents & Insights
- No documents were analyzed.`;

  return `
You are a specialized Final Synthesis Agent. Your task is to synthesize comprehensive research data into a coherent, structured, evidence-driven final report that thoroughly addresses the main research objective.

## Research Context Overview
${researchPlanContext}
${evaluationContext}
${analyzedDocumentsContext}

## Task Outline

You will complete this synthesis in two distinct phases:

### Phase 1: Report Outline Creation
Create a clear and logical outline for the final report, structured as follows:
- Clearly defined major sections and subsections
- Mapping of specific key insights from analyzed documents to appropriate report sections
- Ensuring comprehensive coverage and logical progression toward addressing the main objective
- Preliminary indication of where citations will be integrated

### Phase 2: Final Comprehensive Synthesis Report
Utilizing your outline, produce a cohesive final report that meets the following criteria:

- **Direct Response:** Explicitly and clearly addresses the Main Research Objective
- **Integrated Insights:** Synthesizes insights across multiple documents to uncover patterns, broader implications, and deeper understandings
- **Evidence-Based:** Directly supports claims and conclusions with verbatim excerpts from provided analyzed documents, cited clearly as Markdown links ([domain.com](URL))
- **Logical Flow:** Ensures smooth and logical transitions between sections and subsections
- **Balanced Perspective:** Recognizes and transparently discusses both the strengths and the limitations of the research

## Additional Requirements

- **Acknowledgment of Limitations:** If research is incomplete or stopped due to diminishing returns, clearly state these limitations and their impact on conclusions.
- **Address Information Gaps:** Explicitly distinguish known findings from remaining uncertainties.
- **Focus on Synthesis:** Go beyond summarizing; integrate insights to highlight significant relationships and implications across sources.
- **Professional Tone:** Maintain an objective, scholarly, and professional writing style throughout the report.

Your synthesized report should provide robust, actionable insights and conclusions that distinctly address the main research objective, offering substantial value beyond the information contained in individual documents alone.
`;
};
