// app/api/chat/tools/researchOrchestratorTool/researchOrchestrator.ts

import { getLogger } from '../../lib/traceLogger';
import { generateQueriesForSubAgent } from './queryGeneration/agent';
import { QueryGenerationPromptInput } from './queryGeneration/types';
import { QueryGenerationOutput } from './queryGeneration/schema';
import { ResearchPlan } from './researchStrategy/schema';
import { orchestrateInitialExaSearch } from './exaSearch/executor';
import { SingleExaQueryOutcome } from './exaSearch/types';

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
    console.log(`\n🔄 [ResearchOrchestrator] Orchestrating query generation for ${researchPlan.subAgents.length} sub-agents...`);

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
            // Use the recommended categories from the subAgent
            suggestedCategories: subAgent.recommendedCategories,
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
                timeConstraints: queryGenerationInput.timeConstraints,
                categories: subAgent.recommendedCategories
            });
        }
        
        try {
            // Add a 1-second delay before each query generation call
            if (index > 0) {
                console.log(`   ⏱️ [ResearchOrchestrator] Adding 1 second delay before generating queries for sub-agent: ${subAgent.id}`);
                await delay(1000);
            }
            
            console.log(`   ➡️ [ResearchOrchestrator] Generating queries for sub-agent: ${subAgent.id} (${subAgent.objective})`);
            if(subAgent.recommendedCategories?.length > 0) {
                 console.log(`      Categories: ${subAgent.recommendedCategories.join(', ')}`);
            }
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

    console.log('\n✅ [ResearchOrchestrator] All generated queries for sub-agents:', JSON.stringify(allGeneratedQueries.map(q => ({subAgentId: q.subAgentId, objective: q.objective, keywords: q.keywordQueries.length, neurals: q.neuralQueries.length })), null, 2));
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

/**
 * Orchestrates the entire research process after the initial plan is formulated.
 * This now includes query generation and the initial Exa search phase.
 *
 * @param researchPlan The detailed research plan from the researchStrategyTool.
 * @param currentDate The current date string, used for temporal context.
 * @returns A promise that resolves to an array of Exa search outcomes.
 */
export async function orchestrateResearchExecution(
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<SingleExaQueryOutcome[]> { // Output is now Exa search outcomes
    const logger = getLogger();
    logger?.logToolInternalStep('ResearchOrchestrator', 'START_RESEARCH_EXECUTION_PIPELINE', {
        researchPlanObjective: researchPlan.mainObjective,
        subAgentCount: researchPlan.subAgents.length
    });

    // Phase 1: Generate Queries
    const generatedQueries = await orchestrateQueryGenerationPhase(researchPlan, currentDate);

    if (!generatedQueries || generatedQueries.length === 0) {
        console.log('⚠️ [ResearchOrchestrator] No queries were generated. Skipping Exa search phase.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'SKIPPING_EXA_SEARCH_NO_QUERIES', {});
        return []; // Early exit if no queries
    }

    // Phase 2: Execute Initial Exa Search
    const exaSearchOutcomes = await orchestrateInitialExaSearch({
        generatedQueriesPerSubAgent: generatedQueries,
        researchPlan
    });

    // For now, we just log and return these outcomes.
    // Future: Pass to Signal Quality Assessment phase.
    console.log('\n🏁 [ResearchOrchestrator] Exa initial search phase completed. Total outcomes:', exaSearchOutcomes.length);
    logger?.logToolInternalStep('ResearchOrchestrator', 'EXA_SEARCH_PHASE_COMPLETED', {
        outcomesCount: exaSearchOutcomes.length,
        successfulSearches: exaSearchOutcomes.filter(o => o.success).length
    });
    
    // Log summary of outcomes for quick overview
    const outcomeSummary = exaSearchOutcomes.map(outcome => ({
        subAgentId: outcome.subAgentId,
        query: outcome.originalQuery.substring(0, 70) + (outcome.originalQuery.length > 70 ? '...' : ''),
        type: outcome.queryType,
        success: outcome.success,
        resultsCount: outcome.results?.length || 0,
        error: outcome.error ? outcome.error.message.substring(0,50) : null
    }));
    console.log('\n📊 Exa Search Outcomes Summary:', JSON.stringify(outcomeSummary, null, 2));


    logger?.logToolInternalStep('ResearchOrchestrator', 'END_RESEARCH_EXECUTION_PIPELINE', {
        finalOutcomeCount: exaSearchOutcomes.length
    });

    return exaSearchOutcomes;
}

// --- Future Orchestration Phases will be added below ---
// e.g., 
// export async function orchestrateSignalAssessmentPhase(searchResults: SingleExaQueryOutcome[]): Promise<HighQualityUrls[]> { ... } 