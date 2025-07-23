// app/api/chat/tools/researchOrchestratorTool/contentAnalysis/prompt.ts

import { ContentAnalysisAgentInput } from './types';

export const getContentAnalysisPrompt = ({
    url,
    fullText,
    focusedObjective,
    focusAreas,
    keyEntities,
    documentPublishedDate,
    currentDate
}: ContentAnalysisAgentInput): string => {

    return `
Analyze this document for findings relevant to the research objective.

Research Objective: "${focusedObjective}"

Focus Areas (prioritize findings that address these specific aspects):
${focusAreas.map(area => `- ${area}`).join('\n')}

Key Entities (pay special attention to mentions and relationships):
${keyEntities.join(', ')}

Document URL: ${url}
Published: ${documentPublishedDate || 'Not Available'}
Current Date: ${currentDate}

<document>
${fullText}
</document>

Extract key insights, supporting evidence, and significant details that advance understanding of the topic.
Identify patterns, contradictions, or gaps related to the objective.

**Analysis Priorities:**
1. Look for content that directly addresses the focus areas listed above
2. Identify relationships, mentions, or insights involving the key entities
3. Extract evidence that supports or contradicts aspects of the research objective
4. Note any unexpected angles or perspectives that provide valuable context

Focus on substance - what matters most for answering the research objective and addressing the specific focus areas.`;
};