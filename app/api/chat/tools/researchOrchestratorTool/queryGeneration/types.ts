// app/api/chat/tools/researchOrchestratorTool/queryGeneration/types.ts

/**
 * Input parameters for generating optimized Exa API queries for a specific sub-agent's research task.
 */
export interface QueryGenerationPromptInput {
    /**
     * The specific research objective for this sub-agent.
     * From ResearchPlan.subAgents[i].objective
     */
    subAgentObjective: string;

    /**
     * Specific areas this sub-agent needs to investigate.
     * From ResearchPlan.subAgents[i].focusAreas
     */
    subAgentFocusAreas: string[];

    /**
     * The main research goal this sub-agent contributes to.
     * From ResearchPlan.mainObjective
     */
    overallResearchObjective: string;

    /**
     * Key entities or concepts relevant to the research.
     * From ResearchPlan.keyEntities
     */
    keyOverallEntities: string[];

    /**
     * The overall research approach ('depth-first' or 'breadth-first').
     * From ResearchPlan.researchType
     */
    overallResearchType?: 'depth-first' | 'breadth-first';

    /**
     * Current date for temporal context in queries.
     */
    currentDate?: string;
    
    /**
     * Suggested content categories to focus search queries on.
     * e.g., ["company", "news", "research paper"]
     */
    suggestedCategories?: string[];

    /**
     * Temporal constraints for the research queries.
     * Derived from ResearchPlan.timeContext
     */
    timeConstraints?: {
        startDate?: string;
        endDate?: string;
        recencyRequired: 'high' | 'medium' | 'low';
    };
}