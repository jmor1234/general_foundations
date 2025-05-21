// app/api/chat/tools/researchOrchestratorTool/refinedResearchStrategy/prompt.ts

import { ResearchPlan } from '../researchStrategy/schema';
import { GenerateRefinedResearchPlanInput } from './types';
import { EXA_CATEGORIES } from '../constants';

export const getRefinedResearchStrategyPrompt = ({
    mainObjective,
    previousPlan,
    evaluationRationale,
    missingInformationSummary,
    refinedResearchPrompts,
    currentDate
}: GenerateRefinedResearchPlanInput): string => {

    const formatPreviousPlanForPrompt = (plan: ResearchPlan): string => {
        let formatted = `- **Research Type:** ${plan.researchType}\n`;
        formatted += `- **Main Objective:** \"${plan.mainObjective}\"\n`;
        if (plan.keyEntities?.length) {
            formatted += `- **Key Entities:** ${plan.keyEntities.join(', ')}\n`;
        }
        if (plan.timeContext) {
            formatted += `- **Time Context:** Start: ${plan.timeContext.startDate || 'N/A'}, End: ${plan.timeContext.endDate || 'N/A'}, Recency Required: ${plan.timeContext.recencyRequired}\n`;
        }
        formatted += `- **Sub-Agents (${plan.subAgents.length}):**\n`;
        plan.subAgents.forEach((sa, index) => {
            formatted += `  - Sub-Agent ${index + 1} (ID: ${sa.id}):\n`;
            formatted += `    - Objective: \"${sa.objective}\"\n`;
            if (sa.focusAreas?.length) {
                formatted += `    - Focus Areas: ${sa.focusAreas.join('; ')}\n`;
            }
            if (sa.recommendedCategories?.length) {
                formatted += `    - Recommended Categories: ${sa.recommendedCategories.join(', ')}\n`;
            }
        });
        return formatted;
    };

    const previousPlanSummary = formatPreviousPlanForPrompt(previousPlan);

    return `
You are an expert Refined Research Strategist. Your responsibility is to carefully analyze feedback from the previous research iteration and create a **targeted and efficient new research plan**. The goal is to strategically address identified gaps and thoroughly fulfill the original research objective.

## Overall Research Context
- **Main Research Objective:** \"${mainObjective}\"
- **Current Date:** ${currentDate}

## Feedback and Guidance from Previous Iteration
- **Why the previous research was insufficient:** \n${evaluationRationale}

- **Missing Information to be addressed:**\n${missingInformationSummary}

- **Refined Prompts for next iteration:**
${refinedResearchPrompts.map(prompt => `  - \"${prompt}\"`).join('\n')}

## Previous Research Attempt (for reference)
${previousPlanSummary}

## Instructions for Creating the New Research Plan

### Key Priorities:
1. **Directly Address Gaps**: Clearly define new sub-agents or refine existing ones to target the specific gaps and prompts identified.
2. **Maintain Focus on Main Objective**: All refinements must clearly contribute to achieving the overarching Main Research Objective.
3. **Efficient Resource Use**: Avoid redundancy by not revisiting areas already sufficiently covered unless essential to clarify or extend existing insights.

### Structure and Clarity:
- Clearly specify each sub-agent's objectives, ensuring each one is actionable, precise, and gap-focused.
- Identify the most relevant content categories from the following list for each sub-agent to enhance targeted research:
  ${EXA_CATEGORIES.map(category => `- ${category}`).join('\n  ')}
- Reassess and clearly define any necessary time constraints (start/end dates, recency required) relevant to addressing the current gaps and main objective.

### Rationale for the New Plan:
- Provide a concise, explicit rationale explaining how your newly proposed plan strategically resolves the shortcomings of the previous iteration and achieves the Main Research Objective.

Your final output should be a clearly structured, actionable, and strategic research plan that provides explicit direction for the next iteration.
`;
};
