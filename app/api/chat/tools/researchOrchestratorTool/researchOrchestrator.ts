// app/api/chat/tools/researchOrchestratorTool/researchOrchestrator.ts

import { getLogger } from '../../lib/traceLogger';
import { generateQueriesForSubAgent } from './queryGeneration/agent';
import { QueryGenerationPromptInput } from './queryGeneration/types';
import { QueryGenerationOutput } from './queryGeneration/schema';
import { ResearchPlan } from './researchStrategy/schema';

// Define a clear type for the output of this specific orchestration phase
export interface SubAgentGeneratedQueries extends QueryGenerationOutput {
    subAgentId: string;
    objective: string;
}

/**
 * Helper function to add a delay between API calls
 * @param ms Milliseconds to delay
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Orchestrates the generation of search queries for all sub-agents defined in a research plan.
 * This is the first phase of executing the research plan after its creation.
 *
 * @param researchPlan The detailed research plan from the researchStrategyTool.
 * @param currentDate The current date string, used for temporal context in queries.
 * @returns A promise that resolves to an array of generated queries for each sub-agent.
 */
export async function orchestrateQueryGenerationPhase(
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<SubAgentGeneratedQueries[]> {
    const logger = getLogger(); // Relies on asyncLocalStorage being set in route.ts
    
    if (!researchPlan || !researchPlan.subAgents || researchPlan.subAgents.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'QUERY_GENERATION_SKIPPED', {
            reason: 'No sub-agents found in the research plan.',
            researchPlanObjective: researchPlan?.mainObjective
        });
        console.log('⚠️ No sub-agents found in research plan. Skipping query generation.');
        return [];
    }

    logger?.logToolInternalStep('ResearchOrchestrator', 'START_QUERY_GENERATION_PHASE', {
        subAgentCount: researchPlan.subAgents.length,
        mainObjective: researchPlan.mainObjective,
        timeContext: researchPlan.timeContext
    });
    console.log(`\n🔄 [ResearchOrchestrator] Orchestrating query generation for ${researchPlan.subAgents.length} sub-agents in parallel...`);

    // Define suggested categories based on officially supported Exa API categories
    const suggestedCategories = [
        'company',
        'research paper',
        'news',
        'linkedin profile',
        'github',
        'tweet',
        'movie',
        'song',
        'personal site',
        'pdf',
        'financial report'
    ];

    // Log temporal context if available
    if (researchPlan.timeContext) {
        console.log(`\n⏱️ [ResearchOrchestrator] Research has temporal context:`, {
            startDate: researchPlan.timeContext.startDate || 'not specified',
            endDate: researchPlan.timeContext.endDate || 'not specified',
            recencyRequired: researchPlan.timeContext.recencyRequired
        });
    }

    // Create all promises at once for parallel execution
    const queryGenerationPromises = researchPlan.subAgents.map(async (subAgent, index) => {
        const queryGenerationInput: QueryGenerationPromptInput = {
            subAgentObjective: subAgent.objective,
            subAgentFocusAreas: subAgent.focusAreas,
            overallResearchObjective: researchPlan.mainObjective,
            keyOverallEntities: researchPlan.keyEntities,
            overallResearchType: researchPlan.researchType,
            currentDate: currentDate,
            // Pass the suggested categories
            suggestedCategories: suggestedCategories,
            // Pass temporal context if available
            timeConstraints: researchPlan.timeContext ? {
                startDate: researchPlan.timeContext.startDate,
                endDate: researchPlan.timeContext.endDate,
                recencyRequired: researchPlan.timeContext.recencyRequired
            } : undefined
        };

        if (logger?.isLoggerEnabled) {
            logger.logToolInternalStep('ResearchOrchestrator', 'PREPARE_SUB_AGENT_QUERIES', {
                subAgentId: subAgent.id,
                objective: subAgent.objective,
                timeConstraints: queryGenerationInput.timeConstraints
            });
        }
        
        try {
            // Add a 1-second delay before each query generation call
            if (index > 0) {
                console.log(`   ⏱️ [ResearchOrchestrator] Adding 1 second delay before generating queries for sub-agent: ${subAgent.id}`);
                await delay(1000);
            }
            
            console.log(`   ➡️ [ResearchOrchestrator] Generating queries for sub-agent: ${subAgent.id} (${subAgent.objective})`);
            const generatedQueriesOutput = await generateQueriesForSubAgent(queryGenerationInput);
            
            if (logger?.isLoggerEnabled) {
                logger.logToolInternalStep('ResearchOrchestrator', 'SUB_AGENT_QUERIES_GENERATED_SUCCESS', {
                    subAgentId: subAgent.id,
                    keywordCount: generatedQueriesOutput.keywordQueries.length,
                    neuralCount: generatedQueriesOutput.neuralQueries.length,
                });
            }
            
            return {
                subAgentId: subAgent.id,
                objective: subAgent.objective,
                ...generatedQueriesOutput,
            };
        } catch (error) {
            console.error(`[ResearchOrchestrator] Error generating queries for subAgent ${subAgent.id}:`, error);
            if (logger?.isLoggerEnabled) {
                logger.logToolInternalStep('ResearchOrchestrator', 'SUB_AGENT_QUERY_GENERATION_ERROR', {
                    subAgentId: subAgent.id,
                    error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack } : String(error),
                });
            }
            // Return null for failed queries; we'll filter these out
            return null;
        }
    });

    // Execute all promises concurrently
    const results = await Promise.all(queryGenerationPromises);
    
    // Filter out any null results from errors
    const allGeneratedQueries = results.filter(Boolean) as SubAgentGeneratedQueries[];

    console.log('\n✅ [ResearchOrchestrator] All generated queries for sub-agents:', JSON.stringify(allGeneratedQueries, null, 2));
    if (logger?.isLoggerEnabled) {
        logger.logToolInternalStep('ResearchOrchestrator', 'ALL_SUB_AGENT_QUERIES_PROCESSED_IN_PHASE', {
            count: allGeneratedQueries.length,
            totalSubAgents: researchPlan.subAgents.length,
            successRate: `${allGeneratedQueries.length}/${researchPlan.subAgents.length}`
        });
    }
    
    // In future steps, this function might call another orchestrator function
    // e.g., await orchestrateExaSearchPhase(allGeneratedQueries);
    // For now, it returns the queries.
    return allGeneratedQueries;
}

// --- Future Orchestration Phases will be added below ---
// e.g., 
// export async function orchestrateExaSearchPhase(generatedQueries: SubAgentGeneratedQueries[]): Promise<ExaSearchResults[]> { ... }
// export async function orchestrateSignalAssessmentPhase(searchResults: ExaSearchResults[]): Promise<HighQualityUrls[]> { ... } 