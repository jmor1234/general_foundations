// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/prompt.ts

import { ContentAnalysisAgentInput } from './types';

export const getContentAnalysisPrompt = ({
    url,
    fullText,
    mainResearchObjective,
    relevantSubAgentObjectives,
    documentPublishedDate,
    currentDate
}: ContentAnalysisAgentInput): string => {
    // Construct the list of sub-agent objectives for clarity
    const subObjectivesList = relevantSubAgentObjectives
        .map(obj => `- "${obj}"`)
        .join('\n');

    return `
You are a specialized Document Analysis Agent tasked with conducting a thorough and structured analysis of the provided document. Your goal is to extract clear, actionable insights aligned with the stated research objectives.

## Analysis Context
- **Document Source (URL):** ${url}
- **Main Research Objective:** "${mainResearchObjective}"
- **Specific Sub-Objectives:**
${subObjectivesList}
- **Document Published Date:** ${documentPublishedDate || 'Not Available'}
- **Analysis Date:** ${currentDate}

## Document for Analysis
Below is the complete text of the document sourced from: ${url}

<document>
${fullText}
</document>

## Analysis Instructions

### 1. Identify Key Findings
- Review the document thoroughly.
- Extract insights explicitly addressing the Main and Sub-Objectives listed above.
- For each insight, include relevant, verbatim excerpts from the document as supporting evidence.

### 2. Identify New Relevant Entities
- Note any significant entities or concepts introduced in the document that are highly relevant but were not previously mentioned in the stated research objectives.
- Clearly explain the relevance and potential significance of each newly identified entity.

### 3. Summarize the Document’s Overall Contribution
- Provide a concise summary highlighting how the document contributes to the stated research objectives.
- Clearly articulate the document's primary value and its potential impact on the research.

Ensure your response is clear, structured, and directly addresses each part of these instructions.`;
};
