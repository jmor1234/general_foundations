// app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/prompt.ts

import { IterativeRefinementAgentInput } from './types';

export const getIterativeRefinementPrompt = ({
    consolidatedDocuments,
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

    const consolidatedDocumentsContext = consolidatedDocuments.length > 0 ? `
### Consolidated Research Findings
**Note:** These documents have been distilled to their essential contributions relevant to the research objectives.

${consolidatedDocuments.map((doc, index) => `
---
**Document ${index + 1}**
- **URL:** ${doc.url}
- **Primary Contribution:** ${doc.primaryContribution}
- **Addresses Objectives:** ${doc.addressedObjectives}
${doc.essentialFindings?.length ? `- **Essential Findings:**
${doc.essentialFindings.map(f => `  - Finding: "${f.finding}"
    - Evidence: ${f.evidence}
    - Significance: ${f.significance}`).join('\n')}` : '- **Essential Findings:** None identified.'}
---`).join('\n')}` : `
### Consolidated Research Findings
- No documents have been successfully analyzed and consolidated in this iteration.`;

    return `
You are a specialized Research Evaluation Agent tasked with critically assessing current research outcomes against the original research objectives. Your analysis will determine the sufficiency of current findings and guide further research actions.

**Important Context:** You are evaluating CONSOLIDATED documents that have been distilled to their most essential contributions. Each document represents the key findings and evidence most relevant to the research objectives.

## Core Context & Responsibilities
${researchPlanContext}
${iterationDetails}
${consolidatedDocumentsContext}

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

    