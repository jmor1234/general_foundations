// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/prompt.ts

import { ContentAnalysisAgentInput } from './types';

export const getContentAnalysisPrompt = ({
    url,
    fullText,
    focusedObjective,
    documentPublishedDate,
    currentDate
}: ContentAnalysisAgentInput): string => {

    return `
Analyze this document for findings relevant to the research objective.

Research Objective: "${focusedObjective}"
Document URL: ${url}
Published: ${documentPublishedDate || 'Not Available'}
Current Date: ${currentDate}

<document>
${fullText}
</document>

Extract key insights, supporting evidence, and significant details that advance understanding of the topic.
Identify patterns, contradictions, or gaps related to the objective.

Focus on substance - what matters most for answering the research objective.`;
};