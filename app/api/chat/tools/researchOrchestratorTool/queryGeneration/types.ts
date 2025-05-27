// app/api/chat/tools/researchOrchestratorTool/queryGeneration/types.ts

/**
 * Input parameters for generating optimized Exa API queries for a focused research objective.
 */
export interface QueryGenerationPromptInput {
    /**
     * The focused research objective to generate queries for.
     */
    focusedObjective: string;

    /**
     * Specific aspects or questions to investigate.
     */
    focusAreas: string[];

    /**
     * Key entities or concepts central to this research.
     */
    keyEntities: string[];

    /**
     * Current date for temporal context in queries.
     */
    currentDate?: string;
    
    /**
     * Recommended content categories to focus search queries on.
     * e.g., ["company", "news", "research paper"]
     */
    recommendedCategories?: string[];

    /**
     * Temporal constraints for the research queries.
     */
    timeConstraints?: {
        startDate?: string;
        endDate?: string;
        recencyRequired: 'high' | 'medium' | 'low';
    };
}