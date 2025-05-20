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
    return `
    `;
}