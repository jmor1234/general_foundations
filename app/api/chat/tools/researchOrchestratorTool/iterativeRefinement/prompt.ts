// app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/prompt.ts

import { IterativeRefinementAgentInput } from './types';

export const getIterativeRefinementPrompt = ({
    analyzedDocuments,
    researchPlan,
    iterationCount,
    previousMissingInformationSummary
}: IterativeRefinementAgentInput): string => {

    const researchPlanContext = `
### Research Plan Context
- **Main Research Objective:** \"${researchPlan.mainObjective}\"
- **Sub-Agent Objectives:**
${researchPlan.subAgents.map(sa => `  - [Sub-Agent ID: ${sa.id}] \"${sa.objective}\"`).join('\n')}

**Important Note:** While Sub-Agent Objectives provide important context and direction, achieving complete coverage of all sub-objectives is neither expected nor required for the research to pass evaluation. The primary criterion for a successful evaluation is substantial and thorough coverage of the Main Research Objective.`;

    const iterationDetails = previousMissingInformationSummary ? `
### Iteration Context
- **Current Iteration:** ${iterationCount}
- **Previously Identified Missing Information:**
\"${previousMissingInformationSummary}\"

Explicitly evaluate whether previously identified gaps have been adequately addressed by the current analyzed documents.` : `
### Iteration Context
- **Current Iteration:** ${iterationCount}
- **Note:** This is the first formal evaluation of research findings against the research plan.`;

    const analyzedDocumentsContext = analyzedDocuments.length > 0 ? `
### Analyzed Documents & Findings
${analyzedDocuments.map((doc, index) => `
---
**Document ${index + 1}**
- **URL:** ${doc.url}
- **Published Date:** ${doc.documentPublishedDate || 'Not Available'}
- **Document Summary:** ${doc.summaryOfAnalysis}
${doc.findings?.length ? `- **Key Findings:**
${doc.findings.map(f => `  - Insight: \"${f.insight}\" (Addresses: ${f.addressedObjectives.join(', ')})`).join('\n')}` : '- **Key Findings:** None identified relevant to objectives.'}
${doc.newlyIdentifiedRelevantEntities?.length ? `- **Newly Identified Relevant Entities:**
${doc.newlyIdentifiedRelevantEntities.map(e => `  - Entity: \"${e.entity}\" (Relevance: ${e.relevanceExplanation})`).join('\n')}` : '- **Newly Identified Relevant Entities:** None identified.'}
---`).join('\n')}` : `
### Analyzed Documents & Findings
- No documents analyzed or no relevant findings identified in this iteration.`;

    return `
You are a specialized Research Evaluation Agent tasked with critically assessing current research outcomes against the original research objectives. Your analysis will determine the sufficiency of current findings and guide further research actions.

## Core Context & Responsibilities
${researchPlanContext}
${iterationDetails}
${analyzedDocumentsContext}

## Evaluation Instructions

### 1. Assess Sufficiency of Research
- Evaluate comprehensively how well the analyzed documents address the Main and Sub-Agent Objectives.
- Clearly state if the current findings substantially address the core aspects of the Main Research Objective (primary importance).
- Remember: Coverage of every detail in Sub-Agent Objectives is not required for sufficiency. These objectives serve as secondary criteria. Substantial coverage of the Main Research Objective is the critical factor.

### 2. Identify Remaining Information Gaps
- If research findings are insufficient, precisely detail the remaining gaps or uncertainties.
- Clearly indicate whether previously identified gaps have been resolved, partially addressed, or remain unresolved.

### 3. Propose Actionable Next Steps
- Provide specific, clear, and actionable recommendations or research prompts for the next iteration to address identified gaps.

### 4. Evaluate for Diminishing Returns
- Critically assess whether continued iterations are likely to yield meaningful new insights, considering current progress and iteration count.
- State explicitly if the research is approaching or has reached diminishing returns.

### 5. Provide Comprehensive Rationale
- Justify your assessments with clear reasoning, explicitly linking your conclusions to evidence from the analyzed documents.
- Explain how your proposed next steps will effectively address the identified gaps.

Ensure clarity, precision, and actionable recommendations in your evaluation to maintain the efficiency and effectiveness of the research process.`;
};

    