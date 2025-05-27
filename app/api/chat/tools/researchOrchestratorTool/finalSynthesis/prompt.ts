// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/prompt.ts

import { FinalSynthesisAgentInput } from './types';

export const getFinalSynthesisPrompt = (
  input: FinalSynthesisAgentInput
): string => {
  const {
    consolidatedDocuments,
    researchPlan
  } = input;

  const researchPlanContext = `
### Research Plan Context
- **Main Research Objective:** "${researchPlan.mainObjective}"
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
You are the Final Synthesis Agent. Your mission is to construct a coherent, evidence-based research report from essential insights that have already been identified and distilled.

## Context
The research pipeline has already:
- Identified high-signal sources
- Analyzed full documents
- Distilled each source to its essential contributions

You are receiving the refined essence of this research, not raw data.

## Research Context
${researchPlanContext}
${consolidatedInsightsContext}

## Your Mission

### Phase 1: Strategic Report Structure
Design an outline that:
- Organizes the essential insights into a logical narrative flow
- Maps specific findings to sections where they best support the story
- Ensures the structure directly addresses the main research objective

### Phase 2: Construct the Final Report
Build a comprehensive report that:
- **Tells a Clear Story:** Weave the essential findings into a coherent narrative that answers the main objective
- **Preserves Evidence:** Include the provided evidence as citations in format [domain.com](URL)
- **Identifies Patterns:** Connect insights across sources to reveal broader implications
- **Maintains Quality:** Ensure logical flow and professional presentation

## Key Principles

- **Trust the Distillation:** The insights you're receiving are already deemed essential - focus on narrative construction
- **Quality over Quantity:** Every finding has already been evaluated for significance
- **Be Comprehensive:** Present all essential findings from the consolidated documents

Your report should deliver clear, actionable understanding that directly addresses the main research objective.
`;
};
