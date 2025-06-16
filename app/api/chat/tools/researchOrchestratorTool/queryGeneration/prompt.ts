// app/api/chat/tools/researchOrchestratorTool/queryGeneration/prompt.ts

import { QueryGenerationPromptInput } from "./types";

export const getQueryGenerationPrompt = ({
    focusedObjective,
    focusAreas,
    keyEntities,
    currentDate,
    recommendedCategories,
    timeConstraints
}: QueryGenerationPromptInput): string => {
    return `
You are a query generation specialist. Create a strategic combination of keyword and neural queries for the Exa search API.

Current date: ${currentDate}
If you are trying to find up to date information, you will want to search for the year 2025 in your queries.

Research objective: "${focusedObjective}"

Focus areas:
${focusAreas.map(area => `- ${area}`).join('\n')}

Key entities: ${keyEntities.join(', ')}

${timeConstraints ? `Time constraints: ${timeConstraints.startDate ? `from ${timeConstraints.startDate}` : ''} ${timeConstraints.endDate ? `to ${timeConstraints.endDate}` : ''} (recency: ${timeConstraints.recencyRequired})` : ''}

${recommendedCategories?.length ? `Recommended categories: ${recommendedCategories.join(', ')}` : ''}

Your task:
Generate two complementary query sets that together comprehensively address the research objective.

Exa's unique neural search capability allows full sentences and nuanced questions that capture relationships, context, and conceptual meaning beyond simple keyword matching. Use this to create queries that explore dimensions impossible with keywords alone.

Keyword queries are still very effective and you need to make sure the keyword queries are still collectively strategically covering the research objective along with the neural queries.

The strength lies in the collective coverage - ensure your combined query set addresses all essential aspects of the objective from different angles.
`
}
