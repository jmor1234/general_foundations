// app/api/chat/tools/researchOrchestratorTool/researchOrchestrator.ts

import { getLogger } from '../../lib/traceLogger';
import { generateQueriesForSubAgent } from './queryGeneration/agent';
import { QueryGenerationPromptInput } from './queryGeneration/types';
import { QueryGenerationOutput } from './queryGeneration/schema';
import { ResearchPlan } from './researchStrategy/schema';
import { orchestrateInitialExaSearch } from './exaSearch/executor';
import { SingleExaQueryOutcome, ExaSearchHit } from './exaSearch/types';

// SQA Imports
import { SQAInputForSingleUrl, SQAOutputItem } from './signalQualityAssessment/types';
import { assessSignalQualityForUrl } from './signalQualityAssessment/agent';

// New Content Retrieval Imports
import { orchestrateContentRetrievalPhase } from './contentRetrieval/executor';
import { FullContentItem } from './contentRetrieval/types';

// Content Analysis Imports
import { analyzeDocument } from './contentAnalysis/agent';
import { ContentAnalysisAgentInput, AnalyzedDocument } from './contentAnalysis/types';
import { CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT, DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS } from './contentAnalysis/constants';

// Iterative Refinement Imports
import { evaluateResearchIteration } from './iterativeRefinement/agent';
import { IterativeRefinementAgentOutput } from './iterativeRefinement/schema';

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

// Constants for SQA Phase
const CONCURRENT_SQA_CALLS_LIMIT = 30;
const DELAY_BETWEEN_SQA_BATCHES_MS = 100;

// New Types for URL Consolidation
interface SqaAssessmentContext {
  subAgentObjective: string;
  originalExaQuery: string;
  influentialSnippets: string[];
  rationale?: string;
  exaScore?: number;
  publishedDate?: string;
}

export interface ConsolidatedUrlInfo {
  url: string;
  assessments: SqaAssessmentContext[];
  allUniqueSubAgentObjectives: string[];
  allUniqueInfluentialSnippets: string[];
}

// New type for the overall research execution result
export interface ResearchExecutionResult {
    researchPlan: ResearchPlan;
    generatedQueries: SubAgentGeneratedQueries[];
    exaSearchOutcomes: SingleExaQueryOutcome[];
    highSignalSqaItems: SQAOutputItem[];
    consolidatedResearchLeads: ConsolidatedUrlInfo[];
    fullContentItems: FullContentItem[]; 
    analyzedDocuments: AnalyzedDocument[];
    iterativeRefinementEvaluation?: IterativeRefinementAgentOutput;
}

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
    logger?.startLogSection('query_generation_phase');
    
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

    if (researchPlan.timeContext) {
        console.log(`\n⏱️ [ResearchOrchestrator] Research has temporal context:`, {
            startDate: researchPlan.timeContext.startDate || 'not specified',
            endDate: researchPlan.timeContext.endDate || 'not specified',
            recencyRequired: researchPlan.timeContext.recencyRequired
        });
    }

    const queryGenerationPromises = researchPlan.subAgents.map(async (subAgent, index) => {
        const queryGenerationInput: QueryGenerationPromptInput = {
            subAgentObjective: subAgent.objective,
            subAgentFocusAreas: subAgent.focusAreas,
            overallResearchObjective: researchPlan.mainObjective,
            keyOverallEntities: researchPlan.keyEntities,
            overallResearchType: researchPlan.researchType,
            currentDate: currentDate,
            suggestedCategories: subAgent.recommendedCategories,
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
            // Optional delay removed for faster execution, can be re-added if rate limits become an issue.
            // if (index > 0) { 
            //     await delay(100); 
            // }
            
            console.log(`   ➡️ [ResearchOrchestrator] Generating queries for sub-agent: ${subAgent.id} (${subAgent.objective.substring(0,50)}...)`);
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
                    error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0,200) } : String(error),
                });
            }
            return null;
        }
    });

    const results = await Promise.all(queryGenerationPromises);
    const allGeneratedQueries = results.filter(Boolean) as SubAgentGeneratedQueries[];

    console.log('\n✅ [ResearchOrchestrator] All generated queries for sub-agents:', JSON.stringify(allGeneratedQueries.map(q => ({subAgentId: q.subAgentId, objective: q.objective.substring(0,50) + '...', keywords: q.keywordQueries.length, neurals: q.neuralQueries.length })), null, 2));
    if (logger?.isLoggerEnabled) {
        logger.logToolInternalStep('ResearchOrchestrator', 'ALL_SUB_AGENT_QUERIES_PROCESSED_IN_PHASE', {
            count: allGeneratedQueries.length,
            totalSubAgents: researchPlan.subAgents.length,
            successRate: `${allGeneratedQueries.length}/${researchPlan.subAgents.length}`
        });
    }
    
    return allGeneratedQueries;
}

/**
 * Orchestrates the Signal Quality Assessment (SQA) phase.
 * Evaluates highlights and summaries from initial Exa search to identify high-quality URLs.
 *
 * @param initialExaResults Results from the orchestrateInitialExaSearch phase.
 * @param researchPlan The overall research plan.
 * @returns A promise that resolves to an array of SQAOutputItem for high-signal URLs.
 */
async function orchestrateSignalQualityAssessmentPhase(
    initialExaResults: SingleExaQueryOutcome[],
    researchPlan: ResearchPlan
): Promise<SQAOutputItem[]> {
    const logger = getLogger();
    logger?.startLogSection('sqa_phase');
    const phaseName = 'SignalQualityAssessmentPhase';

    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        totalInitialExaOutcomes: initialExaResults.length,
        concurrencyLimit: CONCURRENT_SQA_CALLS_LIMIT
    });
    console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName}...`);

    const sqaTasks: SQAInputForSingleUrl[] = [];
    for (const exaOutcome of initialExaResults) {
        if (exaOutcome.success && exaOutcome.results && exaOutcome.results.length > 0) {
            const subAgent = researchPlan.subAgents.find(sa => sa.id === exaOutcome.subAgentId);
            if (!subAgent) {
                logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_SUB_AGENT_NOT_FOUND_WARN', {
                    subAgentId: exaOutcome.subAgentId,
                    urlCount: exaOutcome.results.length
                });
                console.warn(`[${phaseName}] Sub-agent with ID ${exaOutcome.subAgentId} not found in research plan. Skipping its ${exaOutcome.results.length} Exa results.`);
                continue;
            }
            for (const searchHit of exaOutcome.results) {
                if (!searchHit.url) {
                    logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_SKIP_URL_MISSING_WARN', {
                        query: exaOutcome.originalQuery,
                        title: searchHit.title
                    });
                    console.warn(`[${phaseName}] Skipping Exa result with no URL: Title "${searchHit.title}" from query "${exaOutcome.originalQuery.substring(0,50)}..."`);
                    continue;
                }
                const sqaInput: SQAInputForSingleUrl = {
                    url: searchHit.url,
                    exaQuery: exaOutcome.originalQuery,
                    exaQueryType: exaOutcome.queryType,
                    exaHighlights: searchHit.highlights,
                    exaSummary: searchHit.summary,
                    subAgentObjective: subAgent.objective,
                    exaScore: searchHit.exaScore,
                    publishedDate: searchHit.publishedDate
                };
                sqaTasks.push(sqaInput);
            }
        }
    }

    console.log(`  ➡️ Total URLs to assess for signal quality: ${sqaTasks.length}`);
    if (sqaTasks.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}_EMPTY`, { 
            message: 'No valid URLs with highlights/summaries to assess.' 
        });
        console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. No URLs to assess.`);
        return [];
    }

    const allSqaAssessments: SQAOutputItem[] = [];
    for (let i = 0; i < sqaTasks.length; i += CONCURRENT_SQA_CALLS_LIMIT) {
        const batchTasks = sqaTasks.slice(i, i + CONCURRENT_SQA_CALLS_LIMIT);
        const batchNumber = Math.floor(i / CONCURRENT_SQA_CALLS_LIMIT) + 1;
        const totalBatches = Math.ceil(sqaTasks.length / CONCURRENT_SQA_CALLS_LIMIT);
        
        console.log(`    🌀 [${phaseName}] Processing SQA batch ${batchNumber}/${totalBatches}. Batch size: ${batchTasks.length}`);

        const promisesInBatch = batchTasks.map(async (task) => {
            logger?.logToolInternalStep('ResearchOrchestrator', 'PREPARE_SQA_AGENT_CALL', {
                url: task.url,
                subAgentObjective: task.subAgentObjective.substring(0, 100) + '...'
            });
            try {
                const assessmentResult = await assessSignalQualityForUrl(task);
                return assessmentResult;
            } catch (error) {
                logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_AGENT_CALL_ERROR', {
                    url: task.url,
                    error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0,200) } : String(error)
                });
                console.error(`      ❌ [${phaseName}] Error assessing URL ${task.url}:`, error instanceof Error ? error.message : String(error));
                return null; // Mark as failed for filtering
            }
        });

        const batchResults = await Promise.all(promisesInBatch);
        allSqaAssessments.push(...batchResults.filter(Boolean) as SQAOutputItem[]); // Filter out nulls

        if (DELAY_BETWEEN_SQA_BATCHES_MS > 0 && (i + CONCURRENT_SQA_CALLS_LIMIT < sqaTasks.length)) {
            console.log(`    ⏱️ [${phaseName}] Batch processed. Waiting ${DELAY_BETWEEN_SQA_BATCHES_MS}ms...`);
            await delay(DELAY_BETWEEN_SQA_BATCHES_MS);
        }
    }

    const highSignalOutcomes = allSqaAssessments.filter(item => item.isHighSignal);
    logger?.logToolInternalStep('ResearchOrchestrator', 'HIGH_SIGNAL_FILTER_COMPLETE', {
        totalAssessed: allSqaAssessments.length,
        highSignalCount: highSignalOutcomes.length
    });

    logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
        processedUrlCount: sqaTasks.length,
        highSignalUrlCount: highSignalOutcomes.length,
        totalBatches: Math.ceil(sqaTasks.length / CONCURRENT_SQA_CALLS_LIMIT)
    });
    console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Identified ${highSignalOutcomes.length} high-signal URLs out of ${allSqaAssessments.length} successfully assessed URLs.`);
    
    if (highSignalOutcomes.length > 0) {
        const sqaSummary = highSignalOutcomes.slice(0, 5).map(item => ({ // Log sample of 5
            url: item.url,
            rationale: item.rationale?.substring(0,100) + '...',
            objective: item.subAgentObjective.substring(0,70) + '...',
            query: item.originalExaQuery.substring(0,70) + '...',
            snippetsCount: item.influentialSnippets?.length || 0
        }));
        console.log('\n📊 SQA High-Signal Outcomes Summary (Sample):', JSON.stringify(sqaSummary, null, 2));
        logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_HIGH_SIGNAL_SUMMARY_LOGGED', { summary: sqaSummary });
    }

    return highSignalOutcomes;
}

/**
 * Consolidates and deduplicates SQA results, grouping assessments by unique URL
 * and aggregating objectives and influential snippets.
 *
 * @param highSignalSqaItems Array of SQAOutputItem objects, all with isHighSignal: true.
 * @param logger The TraceLogger instance for detailed logging.
 * @returns An array of ConsolidatedUrlInfo objects.
 */
function consolidateAndDeduplicateSqaResults(
    highSignalSqaItems: SQAOutputItem[],
    logger: ReturnType<typeof getLogger>
): ConsolidatedUrlInfo[] {
    const phaseName = 'UrlConsolidationAndDeduplicationPhase';
    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        inputSqaItemCount: highSignalSqaItems.length
    });
    console.log(`🔄 [ResearchOrchestrator] Starting ${phaseName} for ${highSignalSqaItems.length} high-signal SQA items...`);

    const consolidatedUrlMap = new Map<string, ConsolidatedUrlInfo>();

    for (const sqaItem of highSignalSqaItems) {
        const assessmentContext: SqaAssessmentContext = {
            subAgentObjective: sqaItem.subAgentObjective,
            originalExaQuery: sqaItem.originalExaQuery,
            influentialSnippets: sqaItem.influentialSnippets || [],
            rationale: sqaItem.rationale,
            exaScore: sqaItem.exaScore,
            publishedDate: sqaItem.publishedDate,
        };

        if (!consolidatedUrlMap.has(sqaItem.url)) {
            consolidatedUrlMap.set(sqaItem.url, {
                url: sqaItem.url,
                assessments: [assessmentContext],
                allUniqueSubAgentObjectives: [sqaItem.subAgentObjective],
                allUniqueInfluentialSnippets: [...new Set(assessmentContext.influentialSnippets)],
            });
        } else {
            const existingEntry = consolidatedUrlMap.get(sqaItem.url)!;
            existingEntry.assessments.push(assessmentContext);

            const updatedObjectives = new Set([...existingEntry.allUniqueSubAgentObjectives, sqaItem.subAgentObjective]);
            existingEntry.allUniqueSubAgentObjectives = Array.from(updatedObjectives);

            const updatedSnippets = new Set([...existingEntry.allUniqueInfluentialSnippets, ...assessmentContext.influentialSnippets]);
            existingEntry.allUniqueInfluentialSnippets = Array.from(updatedSnippets);
        }
    }

    const finalConsolidatedUrls = Array.from(consolidatedUrlMap.values());

    logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
        uniqueUrlCount: finalConsolidatedUrls.length,
        sampleConsolidatedUrls: finalConsolidatedUrls.slice(0, 3).map(u => ({
            url: u.url,
            assessmentCount: u.assessments.length,
            objectiveCount: u.allUniqueSubAgentObjectives.length,
            snippetCount: u.allUniqueInfluentialSnippets.length,
        }))
    });
    console.log(`✅ [ResearchOrchestrator] ${phaseName} complete. Found ${finalConsolidatedUrls.length} unique high-signal URLs.`);
    if (finalConsolidatedUrls.length > 0) {
        console.log('   Sample Consolidated URLs (first 1):', JSON.stringify(finalConsolidatedUrls.slice(0,1).map(u => ({ url: u.url, objectives: u.allUniqueSubAgentObjectives.length, assessmentCount: u.assessments.length, uniqueSnippets: u.allUniqueInfluentialSnippets.length })), null, 2));
    }

    return finalConsolidatedUrls;
}

/**
 * Orchestrates the Content Analysis phase for a list of full-text documents.
 * @param fullContentItems Array of FullContentItem objects from the retrieval phase.
 * @param researchPlan The overall research plan for context.
 * @param currentDate The current date for temporal context.
 * @returns A promise that resolves to an array of AnalyzedDocument objects.
 */
async function orchestrateContentAnalysisPhase(
    fullContentItems: FullContentItem[],
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<AnalyzedDocument[]> {
    const logger = getLogger();
    const phaseName = 'ContentAnalysisPhase';
    logger?.startLogSection('content_analysis_phase'); // Dedicated log section

    const validItemsToAnalyze = fullContentItems.filter(
        item => item.success && item.fullText && item.fullText.trim() !== ''
    );

    if (validItemsToAnalyze.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', `NO_DOCUMENTS_FOR_${phaseName.toUpperCase()}`, {
            message: 'No valid full-text documents to analyze.',
        });
        console.log(`[${phaseName}] No documents to analyze. Skipping.`);
        return [];
    }

    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        totalDocumentsToAnalyze: validItemsToAnalyze.length,
        batchSize: CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT,
        delayBetweenBatches: DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS,
    });
    console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${validItemsToAnalyze.length} documents.`);

    const allAnalyzedOutputs: AnalyzedDocument[] = [];
    // Prepare all inputs first
    const analysisTasksInputs: ContentAnalysisAgentInput[] = validItemsToAnalyze.map(item => {
        let docPublishedDate: string | undefined = undefined;
        if (item.originalConsolidatedUrlInfo.assessments && item.originalConsolidatedUrlInfo.assessments.length > 0) {
            // Attempt to find a publishedDate from any assessment for this URL
            docPublishedDate = item.originalConsolidatedUrlInfo.assessments.find(a => a.publishedDate)?.publishedDate;
        }
        return {
            url: item.url,
            fullText: item.fullText!, // Already filtered for non-null by validItemsToAnalyze
            mainResearchObjective: researchPlan.mainObjective,
            relevantSubAgentObjectives: item.originalConsolidatedUrlInfo.allUniqueSubAgentObjectives,
            documentPublishedDate: docPublishedDate,
            currentDate: currentDate,
        };
    });

    for (let i = 0; i < analysisTasksInputs.length; i += CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT) {
        const batchInputs = analysisTasksInputs.slice(i, i + CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT);
        const batchNumber = Math.floor(i / CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT) + 1;
        const totalBatches = Math.ceil(analysisTasksInputs.length / CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT);

        logger?.logToolInternalStep('ResearchOrchestrator', 'ANALYZING_CONTENT_BATCH', {
            batchNumber,
            totalBatches,
            batchSize: batchInputs.length,
            sampleUrlInBatch: batchInputs.length > 0 ? batchInputs[0].url : "N/A",
        });
        console.log(`  🌀 [${phaseName}] Processing batch ${batchNumber}/${totalBatches}. Analyzing ${batchInputs.length} documents.`);

        const promisesInBatch = batchInputs.map(input =>
            analyzeDocument(input).catch(error => {
                console.error(`[${phaseName}] Error analyzing document ${input.url} during batch processing:`, error.message);
                logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_ANALYSIS_ITEM_PROCESSING_ERROR', {
                     url: input.url,
                     batchNumber,
                     error: error instanceof Error ? { message: error.message, name: error.name } : String(error)
                });
                return null; // So Promise.all doesn't fail the whole batch, error is logged by analyzeDocument itself too
            })
        );

        const batchResults = await Promise.all(promisesInBatch);
        
        batchResults.forEach((result, indexInBatch) => {
            if (result) { // Filter out nulls (failed items)
                allAnalyzedOutputs.push(result);
                // The result is AnalyzedDocument which includes the URL, so direct access is fine.
                logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_ANALYSIS_ITEM_COMPLETED_SUCCESS', {
                    url: result.url,
                    findingsCount: result.findings?.length || 0,
                    summaryLength: result.summaryOfAnalysis.length,
                });
            }
        });

        if (i + CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT < analysisTasksInputs.length && DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS > 0) {
             logger?.logToolInternalStep('ResearchOrchestrator', 'DELAYING_BEFORE_NEXT_CONTENT_ANALYSIS_BATCH', {
                delayMs: DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS,
             });
             console.log(`    ⏱️ [${phaseName}] Batch ${batchNumber} processed. Waiting ${DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS}ms...`);
             await delay(DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS);
        }
    }

    logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
        totalDocumentsAttempted: analysisTasksInputs.length,
        successfulAnalyses: allAnalyzedOutputs.length,
        failedAnalyses: analysisTasksInputs.length - allAnalyzedOutputs.length,
    });
    console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Successfully analyzed ${allAnalyzedOutputs.length} out of ${analysisTasksInputs.length} documents.`);
    return allAnalyzedOutputs;
}

/**
 * Orchestrates the entire research process after the initial plan is formulated.
 * This now includes query generation, initial Exa search, SQA, URL consolidation, full content retrieval, content analysis,
 * and an initial call to the iterative refinement agent.
 *
 * @param researchPlan The detailed research plan from the researchStrategyTool.
 * @param currentDate The current date string, used for temporal context.
 * @returns A promise that resolves to a ResearchExecutionResult object containing outcomes of all phases.
 */
export async function orchestrateResearchExecution(
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<ResearchExecutionResult> { 
    const logger = getLogger();
    const initialPipelineLogData = {
        researchPlanObjective: researchPlan.mainObjective,
        subAgentCount: researchPlan.subAgents.length
    };
    logger?.logToolInternalStep('ResearchOrchestrator', 'START_RESEARCH_EXECUTION_PIPELINE', initialPipelineLogData);

    // Phase 1: Generate Queries
    const generatedQueries = await orchestrateQueryGenerationPhase(researchPlan, currentDate);
    if (!generatedQueries || generatedQueries.length === 0) {
        console.log('⚠️ [ResearchOrchestrator] No queries were generated. Ending execution pipeline early.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'END_PIPELINE_NO_QUERIES', initialPipelineLogData);
        return {
            researchPlan,
            generatedQueries: [],
            exaSearchOutcomes: [],
            highSignalSqaItems: [],
            consolidatedResearchLeads: [],
            fullContentItems: [],
            analyzedDocuments: [],
            iterativeRefinementEvaluation: undefined,
        };
    }

    // Phase 2: Execute Initial Exa Search
    logger?.startLogSection('exa_initial_search_phase');
    const exaSearchOutcomes = await orchestrateInitialExaSearch({
        generatedQueriesPerSubAgent: generatedQueries,
        researchPlan
    });
    if (!exaSearchOutcomes || exaSearchOutcomes.filter(o => o.success && o.results && o.results.length > 0).length === 0) {
        console.log('⚠️ [ResearchOrchestrator] No successful Exa search outcomes with results. Ending execution pipeline early.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'END_PIPELINE_NO_EXA_RESULTS', initialPipelineLogData);
        return {
            researchPlan,
            generatedQueries,
            exaSearchOutcomes,
            highSignalSqaItems: [],
            consolidatedResearchLeads: [],
            fullContentItems: [],
            analyzedDocuments: [],
            iterativeRefinementEvaluation: undefined,
        };
    }
    const exaOutcomeSummary = exaSearchOutcomes.map(outcome => ({
        subAgentId: outcome.subAgentId,
        query: outcome.originalQuery.substring(0, 70) + (outcome.originalQuery.length > 70 ? '...' : ''),
        type: outcome.queryType,
        success: outcome.success,
        resultsCount: outcome.results?.length || 0,
        error: outcome.error ? outcome.error.message.substring(0,50) : null
    }));
    console.log('\n📊 Exa Search Outcomes Summary:', JSON.stringify(exaOutcomeSummary, null, 2));
    logger?.logToolInternalStep('ResearchOrchestrator', 'EXA_SEARCH_SUMMARY_LOGGED', { summary: exaOutcomeSummary });

    // Phase 3: Signal Quality Assessment
    const highSignalSqaItems = await orchestrateSignalQualityAssessmentPhase(exaSearchOutcomes, researchPlan);
    if (!highSignalSqaItems || highSignalSqaItems.length === 0) {
        console.log('⚠️ [ResearchOrchestrator] No high-signal URLs identified by SQA. Ending execution pipeline early.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'END_PIPELINE_NO_SQA_HIGH_SIGNAL', initialPipelineLogData);
        return {
            researchPlan,
            generatedQueries,
            exaSearchOutcomes,
            highSignalSqaItems: [],
            consolidatedResearchLeads: [],
            fullContentItems: [],
            analyzedDocuments: [],
            iterativeRefinementEvaluation: undefined,
        };
    }
    logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_PHASE_COMPLETED_IN_PIPELINE', {
        assessedUrlCount: exaSearchOutcomes.reduce((acc, curr) => acc + (curr.results?.length || 0) ,0),
        rawHighSignalSqaItemCount: highSignalSqaItems.length
    });

    // Phase 4: URL Consolidation and Deduplication
    logger?.startLogSection('url_consolidation_phase'); 
    const consolidatedResearchLeads = consolidateAndDeduplicateSqaResults(highSignalSqaItems, logger);
    if (!consolidatedResearchLeads || consolidatedResearchLeads.length === 0) {
        console.log('⚠️ [ResearchOrchestrator] No URLs after consolidation. Ending execution pipeline early.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'END_PIPELINE_NO_CONSOLIDATED_URLS', initialPipelineLogData);
        return {
            researchPlan,
            generatedQueries,
            exaSearchOutcomes,
            highSignalSqaItems,
            consolidatedResearchLeads: [],
            fullContentItems: [],
            analyzedDocuments: [],
            iterativeRefinementEvaluation: undefined,
        };
    }
    logger?.logToolInternalStep('ResearchOrchestrator', 'URL_CONSOLIDATION_COMPLETED_IN_PIPELINE', {
        finalUniqueHighSignalUrlCount: consolidatedResearchLeads.length,
        rawSqaItemsConsolidated: highSignalSqaItems.length 
    });

    // Phase 5: Comprehensive Content Retrieval
    logger?.logToolInternalStep('ResearchOrchestrator', 'CALLING_CONTENT_RETRIEVAL_PHASE', {
         consolidatedUrlCount: consolidatedResearchLeads.length 
    });
    const fullContentItems = await orchestrateContentRetrievalPhase({ consolidatedResearchLeads });
    logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_RETRIEVAL_PHASE_COMPLETED_IN_PIPELINE', {
        retrievedContentCount: fullContentItems.filter(item => item.success).length,
        totalAttempted: fullContentItems.length
    });
    // Early exit if no content items were successfully retrieved with text
    if (!fullContentItems.some(item => item.success && item.fullText && item.fullText.trim() !== '')) {
        console.log('⚠️ [ResearchOrchestrator] No full text content successfully retrieved. Ending execution pipeline before content analysis.');
        logger?.logToolInternalStep('ResearchOrchestrator', 'END_PIPELINE_NO_RETRIEVED_FULL_TEXT', initialPipelineLogData);
        return {
            researchPlan,
            generatedQueries,
            exaSearchOutcomes,
            highSignalSqaItems,
            consolidatedResearchLeads,
            fullContentItems, // Return the (empty or failed) fullContentItems
            analyzedDocuments: [],
            iterativeRefinementEvaluation: undefined,
        };
    }

    // Phase 6: Content Analysis
    const analyzedDocuments = await orchestrateContentAnalysisPhase(fullContentItems, researchPlan, currentDate);
    logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_ANALYSIS_PHASE_COMPLETED_IN_PIPELINE', {
        analyzedDocumentCount: analyzedDocuments.length,
        documentsAttemptedForAnalysis: fullContentItems.filter(item => item.success && item.fullText && item.fullText.trim() !== '').length
    });

    // Phase 7: Initial Iterative Refinement Evaluation
    let iterativeRefinementEvaluation: IterativeRefinementAgentOutput | undefined = undefined;
    if (analyzedDocuments.length > 0) { 
        logger?.startLogSection('iterative_refinement_evaluation_phase');
        const iterationInput = {
            analyzedDocuments,
            researchPlan,
            iterationCount: 1, 
            previousMissingInformationSummary: undefined,
        };

        logger?.logToolInternalStep('ResearchOrchestrator', 'CALLING_ITERATIVE_REFINEMENT_AGENT', {
            iterationCount: iterationInput.iterationCount,
            analyzedDocumentCount: iterationInput.analyzedDocuments.length,
            researchPlanObjective: iterationInput.researchPlan.mainObjective.substring(0, 70) + '...',
        });
        console.log(`\n🔄 [ResearchOrchestrator] Calling Iterative Refinement Agent for initial evaluation (Iteration ${iterationInput.iterationCount})...`);

        try {
            iterativeRefinementEvaluation = await evaluateResearchIteration(iterationInput);
            logger?.logToolInternalStep('ResearchOrchestrator', 'ITERATIVE_REFINEMENT_SUCCESS', {
                evaluationOutput: iterativeRefinementEvaluation,
            });
            console.log(`✅ [ResearchOrchestrator] Iterative Refinement evaluation successful. Sufficient: ${iterativeRefinementEvaluation.isSufficient}, Stopped due to diminishing returns: ${iterativeRefinementEvaluation.stoppedDueToDiminishingReturns}`);
            if (iterativeRefinementEvaluation.refinedResearchPrompts && iterativeRefinementEvaluation.refinedResearchPrompts.length > 0) {
                console.log(`   🔎 Refined prompts suggested: ${iterativeRefinementEvaluation.refinedResearchPrompts.length}`);
            }
        } catch (refinementError) {
            logger?.logToolInternalStep('ResearchOrchestrator', 'ITERATIVE_REFINEMENT_ERROR', {
                iterationCount: iterationInput.iterationCount,
                error: refinementError instanceof Error ? { message: refinementError.message, name: refinementError.name } : String(refinementError),
            });
            console.error(`❌ [ResearchOrchestrator] Error during Iterative Refinement evaluation (Iteration ${iterationInput.iterationCount}):`, refinementError);
            // Logged error, iterativeRefinementEvaluation remains undefined.
        }
    } else {
        logger?.logToolInternalStep('ResearchOrchestrator', 'SKIPPING_ITERATIVE_REFINEMENT_NO_DOCS', {
            message: 'No analyzed documents to evaluate, skipping iterative refinement call.'
        });
        console.log('🟡 [ResearchOrchestrator] No analyzed documents. Skipping iterative refinement evaluation.');
    }


    logger?.logToolInternalStep('ResearchOrchestrator', 'END_RESEARCH_EXECUTION_PIPELINE_FULL', {
        finalUniqueHighSignalUrlCount: consolidatedResearchLeads.length,
        successfullyFetchedFullContentCount: fullContentItems.filter(item => item.success).length,
        successfullyAnalyzedDocumentCount: analyzedDocuments.length,
        iterativeRefinementWasCalled: analyzedDocuments.length > 0, // True if we attempted the call
        isResearchSufficientInitialEval: iterativeRefinementEvaluation?.isSufficient,
    });
    console.log(`🏁 [ResearchOrchestrator] Full research execution pipeline (up to initial iterative refinement evaluation) completed. Analyzed ${analyzedDocuments.length} documents.`);
    if (iterativeRefinementEvaluation) {
        console.log(`   Initial Evaluation: Sufficient: ${iterativeRefinementEvaluation.isSufficient}, Diminishing Returns: ${iterativeRefinementEvaluation.stoppedDueToDiminishingReturns}`);
    }


    return {
        researchPlan,
        generatedQueries,
        exaSearchOutcomes,
        highSignalSqaItems,
        consolidatedResearchLeads,
        fullContentItems,
        analyzedDocuments, 
        iterativeRefinementEvaluation,
    };
}

// --- Future Orchestration Phases will be added below ---
// e.g., 
// export async function orchestrateContentAnalysisPhase(fullContentItems: FullContentItem[], researchPlan: ResearchPlan): Promise<AnalyzedDocument[]> { ... }
// export async function orchestrateIterativeRefinementPhase(analyzedDocs: AnalyzedDocument[], researchPlan: ResearchPlan): Promise<...> { ... }
// export async function orchestrateFinalSynthesisPhase(allAnalyzedData: ...): Promise<FinalReport> { ... } 