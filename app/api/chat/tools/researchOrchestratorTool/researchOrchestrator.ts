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

// Research Consolidation Imports
import { consolidateDocument } from './researchConsolidation/agent';
import { ResearchConsolidationAgentInput } from './researchConsolidation/types';
import { ConsolidatedDocument } from './researchConsolidation/schema';

// Iterative Refinement Imports
import { evaluateResearchIteration } from './iterativeRefinement/agent';
import { IterativeRefinementAgentOutput } from './iterativeRefinement/schema';

// Placeholder import for the new refined research planning function
import { generateRefinedResearchPlan } from './refinedResearchStrategy/agent';

// Import for Final Synthesis
import { generateFinalReport } from './finalSynthesis/agent';
import { FinalSynthesisAgentOutput } from './finalSynthesis/schema';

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

// Constants for Research Consolidation Phase
const CONCURRENT_CONSOLIDATION_CALLS_LIMIT = 30;
const DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS = 100;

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
    consolidatedDocuments: ConsolidatedDocument[];
    iterativeRefinementEvaluation?: IterativeRefinementAgentOutput;
    iterationCount?: number;
    finalSynthesisReport?: FinalSynthesisAgentOutput | null;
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
 * Orchestrates the Research Consolidation phase for analyzed documents.
 * Distills each analyzed document to its essential contributions.
 * 
 * @param analyzedDocuments Array of AnalyzedDocument objects from content analysis phase.
 * @param mainObjective The main research objective for evaluation context.
 * @returns A promise that resolves to an array of ConsolidatedDocument objects.
 */
async function orchestrateResearchConsolidationPhase(
    analyzedDocuments: AnalyzedDocument[],
    mainObjective: string
): Promise<ConsolidatedDocument[]> {
    const logger = getLogger();
    const phaseName = 'ResearchConsolidationPhase';

    if (!analyzedDocuments || analyzedDocuments.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', `NO_DOCUMENTS_FOR_${phaseName.toUpperCase()}`, {
            message: 'No analyzed documents to consolidate.',
        });
        console.log(`[${phaseName}] No documents to consolidate. Skipping.`);
        return [];
    }

    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        totalDocumentsToConsolidate: analyzedDocuments.length,
        batchSize: CONCURRENT_CONSOLIDATION_CALLS_LIMIT,
        delayBetweenBatches: DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS,
    });
    console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${analyzedDocuments.length} documents.`);

    const allConsolidatedDocuments: ConsolidatedDocument[] = [];
    
    // Prepare consolidation inputs
    const consolidationInputs: ResearchConsolidationAgentInput[] = analyzedDocuments.map(doc => ({
        analyzedDocument: doc,
        mainResearchObjective: mainObjective
    }));

    for (let i = 0; i < consolidationInputs.length; i += CONCURRENT_CONSOLIDATION_CALLS_LIMIT) {
        const batchInputs = consolidationInputs.slice(i, i + CONCURRENT_CONSOLIDATION_CALLS_LIMIT);
        const batchNumber = Math.floor(i / CONCURRENT_CONSOLIDATION_CALLS_LIMIT) + 1;
        const totalBatches = Math.ceil(consolidationInputs.length / CONCURRENT_CONSOLIDATION_CALLS_LIMIT);

        logger?.logToolInternalStep('ResearchOrchestrator', 'CONSOLIDATING_DOCUMENTS_BATCH', {
            batchNumber,
            totalBatches,
            batchSize: batchInputs.length,
            sampleUrlInBatch: batchInputs.length > 0 ? batchInputs[0].analyzedDocument.url : "N/A",
        });
        console.log(`  🌀 [${phaseName}] Processing batch ${batchNumber}/${totalBatches}. Consolidating ${batchInputs.length} documents.`);

        const promisesInBatch = batchInputs.map(input =>
            consolidateDocument(input).catch(error => {
                console.error(`[${phaseName}] Error consolidating document ${input.analyzedDocument.url}:`, error instanceof Error ? error.message : String(error));
                logger?.logToolInternalStep('ResearchOrchestrator', 'CONSOLIDATION_ITEM_PROCESSING_ERROR', {
                    url: input.analyzedDocument.url,
                    batchNumber,
                    error: error instanceof Error ? { message: error.message, name: error.name } : String(error)
                });
                return null; // So Promise.all doesn't fail the whole batch
            })
        );

        const batchResults = await Promise.all(promisesInBatch);
        
        batchResults.forEach((result) => {
            if (result) { // Filter out nulls (failed items)
                allConsolidatedDocuments.push(result);
                logger?.logToolInternalStep('ResearchOrchestrator', 'CONSOLIDATION_ITEM_COMPLETED_SUCCESS', {
                    url: result.url,
                    essentialFindingsCount: result.essentialFindings.length,
                    primaryContributionLength: result.primaryContribution.length,
                });
            }
        });

        if (i + CONCURRENT_CONSOLIDATION_CALLS_LIMIT < consolidationInputs.length && DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS > 0) {
            logger?.logToolInternalStep('ResearchOrchestrator', 'DELAYING_BEFORE_NEXT_CONSOLIDATION_BATCH', {
                delayMs: DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS,
            });
            console.log(`    ⏱️ [${phaseName}] Batch ${batchNumber} processed. Waiting ${DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS}ms...`);
            await delay(DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS);
        }
    }

    logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
        totalDocumentsAttempted: consolidationInputs.length,
        successfulConsolidations: allConsolidatedDocuments.length,
        failedConsolidations: consolidationInputs.length - allConsolidatedDocuments.length,
    });
    console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Successfully consolidated ${allConsolidatedDocuments.length} out of ${consolidationInputs.length} documents.`);
    
    return allConsolidatedDocuments;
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

    // --- Initialize Iteration State Variables ---
    const originalResearchPlan: ResearchPlan = researchPlan; // Store the very first plan
    let currentPlan: ResearchPlan = originalResearchPlan; // Plan for the current iteration, starts with the original

    let iterationCount: number = 0; // To be incremented at the start of each iteration's execution
    const maxIterations: number = 3; // Maximum number of iterations

    let cumulativeAnalyzedDocuments: AnalyzedDocument[] = [];
    let cumulativeConsolidatedDocuments: ConsolidatedDocument[] = [];
    let finalEvaluationResult: IterativeRefinementAgentOutput | undefined = undefined;
    let previousMissingInformationSummary: string | undefined = undefined;

    // Extract the main objective from the original plan to anchor evaluations
    const mainResearchObjective: string = originalResearchPlan.mainObjective;
    // --- End of Iteration State Variables Initialization ---

    // Variables to hold results from the latest iteration for the final return object
    let lastIterationGeneratedQueries: SubAgentGeneratedQueries[] = [];
    let lastIterationExaSearchOutcomes: SingleExaQueryOutcome[] = [];
    let lastIterationHighSignalSqaItems: SQAOutputItem[] = [];
    let lastIterationConsolidatedResearchLeads: ConsolidatedUrlInfo[] = [];
    let lastIterationFullContentItems: FullContentItem[] = [];

    // Variable to hold the final synthesis output
    let finalReportOutput: FinalSynthesisAgentOutput | null = null;

    const initialPipelineLogData = {
        researchPlanObjective: originalResearchPlan.mainObjective,
        subAgentCount: originalResearchPlan.subAgents.length
    };
    logger?.logToolInternalStep('ResearchOrchestrator', 'START_RESEARCH_EXECUTION_PIPELINE', initialPipelineLogData);

    // --- Start Iterative Loop ---
    while (true) {
        iterationCount++;
        logger?.logToolInternalStep('ResearchOrchestrator', `START_ITERATION`, { iterationCount, maxIterations });
        console.log(`🔄 [ResearchOrchestrator] Starting Iteration: ${iterationCount} / ${maxIterations}`);

        // --- I. Potentially Refine Research Plan (for iterations > 1) ---
        if (iterationCount > 1) {
            if (!finalEvaluationResult || !finalEvaluationResult.refinedResearchPrompts || finalEvaluationResult.refinedResearchPrompts.length === 0) {
                logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_ABORTED_NO_REFINED_PROMPTS`, {
                    iterationCount,
                    message: "Cannot proceed with new iteration without refined prompts from previous evaluation."
                });
                console.warn(`[ResearchOrchestrator] Iteration ${iterationCount}: Aborting, no refined prompts available from previous evaluation.`);
                break; // Exit loop if no prompts to guide re-planning
            }

            logger?.logToolInternalStep('ResearchOrchestrator', `CALLING_GENERATE_REFINED_RESEARCH_PLAN`, { 
                iterationCount,
                previousPlanObjective: currentPlan.mainObjective,
                missingSummaryLength: previousMissingInformationSummary?.length || 0,
                refinedPromptsCount: finalEvaluationResult.refinedResearchPrompts.length
            });
            console.log(`   ➡️ [Iteration ${iterationCount}] Generating refined research plan based on previous evaluation...`);

            try {
                currentPlan = await generateRefinedResearchPlan({
                    mainObjective: mainResearchObjective, 
                    previousPlan: currentPlan, // currentPlan here is from the iteration that was just evaluated
                    evaluationRationale: finalEvaluationResult.evaluationRationale!, // Known to be present due to checks above
                    missingInformationSummary: finalEvaluationResult.missingInformationSummary || "No specific missing information summary was provided in the previous evaluation.", // Provide a default for optional field
                    refinedResearchPrompts: finalEvaluationResult.refinedResearchPrompts!, // Known to be present
                    currentDate: currentDate
                });
                
                logger?.logToolInternalStep('ResearchOrchestrator', `REFINED_RESEARCH_PLAN_GENERATED`, { iterationCount, newPlanObjective: currentPlan.mainObjective, newPlanRationaleSnippet: currentPlan.rationale.substring(0,100) + '...' });
                console.log(`   ✅ [Iteration ${iterationCount}] New research plan generated: "${currentPlan.mainObjective.substring(0,70)}..." Rationale: ${currentPlan.rationale.substring(0,100)}...`);
            } catch (rePlanError: any) {
                logger?.logToolInternalStep('ResearchOrchestrator', `REFINED_PLAN_GENERATION_ERROR`, { 
                    iterationCount, 
                    error: rePlanError instanceof Error ? { message: rePlanError.message, name: rePlanError.name } : String(rePlanError) 
                });
                console.error(`[ResearchOrchestrator] Iteration ${iterationCount}: Error generating refined research plan:`, rePlanError);
                break; // Exit loop on re-planning error
            }
        }

        // --- II. Execute Standard Research Pipeline (Phases 1-6) using 'currentPlan' ---
        let generatedQueriesThisIteration: SubAgentGeneratedQueries[] = [];
        let exaSearchOutcomesThisIteration: SingleExaQueryOutcome[] = [];
        let highSignalSqaItemsThisIteration: SQAOutputItem[] = [];
        let consolidatedResearchLeadsThisIteration: ConsolidatedUrlInfo[] = [];
        let fullContentItemsThisIteration: FullContentItem[] = [];
        let analyzedDocumentsForThisIteration: AnalyzedDocument[] = [];
        let consolidatedDocumentsForThisIteration: ConsolidatedDocument[] = [];

        // Phase 1: Generate Queries
        generatedQueriesThisIteration = await orchestrateQueryGenerationPhase(currentPlan, currentDate);
        lastIterationGeneratedQueries = generatedQueriesThisIteration; // Update last iteration results

        if (!generatedQueriesThisIteration || generatedQueriesThisIteration.length === 0) {
            logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_EMPTY_QUERY_GENERATION`, { iterationCount });
            console.log(`⚠️ [Iteration ${iterationCount}] No queries generated. Proceeding to evaluation with existing cumulative documents.`);
        } else {
            // Phase 2: Execute Initial Exa Search
            logger?.startLogSection(`exa_initial_search_phase_iter_${iterationCount}`);
            exaSearchOutcomesThisIteration = await orchestrateInitialExaSearch({
                generatedQueriesPerSubAgent: generatedQueriesThisIteration,
                researchPlan: currentPlan
            });
            lastIterationExaSearchOutcomes = exaSearchOutcomesThisIteration; // Update

            if (exaSearchOutcomesThisIteration && exaSearchOutcomesThisIteration.filter(o => o.success && o.results && o.results.length > 0).length > 0) {
                // Phase 3: Signal Quality Assessment
                logger?.startLogSection(`sqa_phase_iter_${iterationCount}`);
                highSignalSqaItemsThisIteration = await orchestrateSignalQualityAssessmentPhase(exaSearchOutcomesThisIteration, currentPlan);
                lastIterationHighSignalSqaItems = highSignalSqaItemsThisIteration; // Update

                if (highSignalSqaItemsThisIteration && highSignalSqaItemsThisIteration.length > 0) {
                    // Phase 4: URL Consolidation
                    logger?.startLogSection(`url_consolidation_phase_iter_${iterationCount}`);
                    consolidatedResearchLeadsThisIteration = consolidateAndDeduplicateSqaResults(highSignalSqaItemsThisIteration, logger);
                    lastIterationConsolidatedResearchLeads = consolidatedResearchLeadsThisIteration; // Update

                    if (consolidatedResearchLeadsThisIteration && consolidatedResearchLeadsThisIteration.length > 0) {
    // Phase 5: Comprehensive Content Retrieval
                        logger?.startLogSection(`content_retrieval_phase_iter_${iterationCount}`);
                        fullContentItemsThisIteration = await orchestrateContentRetrievalPhase({ consolidatedResearchLeads: consolidatedResearchLeadsThisIteration });
                        lastIterationFullContentItems = fullContentItemsThisIteration; // Update

                        if (fullContentItemsThisIteration.some(item => item.success && item.fullText && item.fullText.trim() !== '')) {
                            // Phase 6: Content Analysis
                            logger?.startLogSection(`content_analysis_phase_iter_${iterationCount}`);
                            analyzedDocumentsForThisIteration = await orchestrateContentAnalysisPhase(fullContentItemsThisIteration, currentPlan, currentDate);
                            
                            // Phase 6.5: Research Consolidation
                            if (analyzedDocumentsForThisIteration.length > 0) {
                                logger?.startLogSection(`research_consolidation_phase_iter_${iterationCount}`);
                                consolidatedDocumentsForThisIteration = await orchestrateResearchConsolidationPhase(
                                    analyzedDocumentsForThisIteration,
                                    originalResearchPlan.mainObjective
                                );
                            }
                        }
                    }
                }
            }
        }
        
        cumulativeAnalyzedDocuments.push(...analyzedDocumentsForThisIteration);
        cumulativeConsolidatedDocuments.push(...consolidatedDocumentsForThisIteration);
        logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_CONTENT_ANALYSIS_COMPLETED`, { 
            iterationCount, 
            newDocsAnalyzedThisIteration: analyzedDocumentsForThisIteration.length,
            newDocsConsolidatedThisIteration: consolidatedDocumentsForThisIteration.length,
            totalCumulativeDocs: cumulativeAnalyzedDocuments.length,
            totalCumulativeConsolidatedDocs: cumulativeConsolidatedDocuments.length
        });
        console.log(`   📄 [Iteration ${iterationCount}] Analyzed ${analyzedDocumentsForThisIteration.length} new documents. Consolidated to ${consolidatedDocumentsForThisIteration.length}. Total cumulative: ${cumulativeAnalyzedDocuments.length} analyzed, ${cumulativeConsolidatedDocuments.length} consolidated.`);

        // --- III. Evaluate Current State (Iterative Refinement - Phase 7) ---
        if (cumulativeConsolidatedDocuments.length === 0) {
            logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_SKIPPING_EVALUATION_NO_CUMULATIVE_CONSOLIDATED_DOCS`, { 
                iterationCount,
                analyzedDocsCount: cumulativeAnalyzedDocuments.length,
                consolidatedDocsCount: cumulativeConsolidatedDocuments.length
            });
            console.warn(`[Iteration ${iterationCount}] Skipping evaluation as no documents have been consolidated. Analyzed: ${cumulativeAnalyzedDocuments.length}, Consolidated: 0`);
            finalEvaluationResult = { 
                isSufficient: false,
                evaluationRationale: "Skipped evaluation as no documents were successfully consolidated.",
                missingInformationSummary: previousMissingInformationSummary || "No consolidated information available.",
                refinedResearchPrompts: [],
                stoppedDueToDiminishingReturns: true
            };
        } else {
            logger?.startLogSection(`iterative_refinement_evaluation_phase_iter_${iterationCount}`);
            const iterationInput = {
                consolidatedDocuments: cumulativeConsolidatedDocuments,
                researchPlan: originalResearchPlan, 
                iterationCount: iterationCount,
                previousMissingInformationSummary: previousMissingInformationSummary,
            };
            logger?.logToolInternalStep('ResearchOrchestrator', `CALLING_ITERATIVE_REFINEMENT_AGENT`, { 
                iterationCount, 
                cumulativeConsolidatedDocs: cumulativeConsolidatedDocuments.length,
                cumulativeAnalyzedDocs: cumulativeAnalyzedDocuments.length,  // Log both for comparison
                prevMissingSummary: !!previousMissingInformationSummary 
            });
            finalEvaluationResult = await evaluateResearchIteration(iterationInput);
            logger?.logToolInternalStep('ResearchOrchestrator', `ITERATIVE_REFINEMENT_AGENT_COMPLETED`, { 
                iterationCount, 
                evaluation: finalEvaluationResult 
            });
            console.log(`   🔎 [Iteration ${iterationCount}] Evaluation complete. Sufficient: ${finalEvaluationResult.isSufficient}, Diminishing Returns: ${finalEvaluationResult.stoppedDueToDiminishingReturns}`);
        }

        // --- IV. Loop Termination Checks & State Update for Next Iteration ---
        if (finalEvaluationResult?.isSufficient || finalEvaluationResult?.stoppedDueToDiminishingReturns) {
            logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_LOOP_TERMINATING_CONDITION_MET`, { 
                iterationCount, 
                isSufficient: finalEvaluationResult?.isSufficient,
                stoppedDiminishing: finalEvaluationResult?.stoppedDueToDiminishingReturns
            });
            console.log(`[ResearchOrchestrator] Loop terminating. Sufficient: ${finalEvaluationResult?.isSufficient}, Diminishing Returns: ${finalEvaluationResult?.stoppedDueToDiminishingReturns}`);
            break; 
        }

        if (iterationCount >= maxIterations) {
            logger?.logToolInternalStep('ResearchOrchestrator', `ITERATION_LOOP_TERMINATING_MAX_ITERATIONS`, { iterationCount });
            console.log(`[ResearchOrchestrator] Loop terminating. Reached max iterations (${maxIterations}).`);
            // If max iterations reached, and still not sufficient, ensure finalEvaluationResult reflects this if it wasn't already set
            if (finalEvaluationResult && !finalEvaluationResult.isSufficient) {
                finalEvaluationResult.evaluationRationale += ` Stopped after reaching max iterations (${maxIterations}).`;
            } else if (!finalEvaluationResult) {
                 finalEvaluationResult = { 
                    isSufficient: false,
                    evaluationRationale: `Stopped after reaching max iterations (${maxIterations}) with no conclusive evaluation prior. `,
                    missingInformationSummary: previousMissingInformationSummary || "Max iterations reached without sufficient findings.",
                    refinedResearchPrompts: [],
                    stoppedDueToDiminishingReturns: true // Consider this a form of diminishing returns
                };
            }
            break;
        }

        // If loop continues:
        previousMissingInformationSummary = finalEvaluationResult?.missingInformationSummary;
        logger?.logToolInternalStep('ResearchOrchestrator', `END_ITERATION_PREPARING_FOR_NEXT`, { 
            iterationCount, 
            nextIteration: iterationCount + 1,
            updatedPreviousMissingSummary: !!previousMissingInformationSummary 
        });
        console.log(`   Preparing for next iteration (${iterationCount + 1}). Previous missing info summary updated.`);

    } // --- End Iterative Loop ---


    // --- V. Final Synthesis Phase (after loop completion) ---
    if (finalEvaluationResult && cumulativeConsolidatedDocuments.length > 0) {
        logger?.startLogSection('final_synthesis_phase');
        logger?.logToolInternalStep('ResearchOrchestrator', 'CALLING_FINAL_SYNTHESIS_AGENT', {
            analyzedDocCount: cumulativeAnalyzedDocuments.length,
            consolidatedDocCount: cumulativeConsolidatedDocuments.length,
            mainObjective: originalResearchPlan.mainObjective.substring(0, 70) + '...',
            evaluationSufficient: finalEvaluationResult.isSufficient,
            evaluationStoppedDiminishing: finalEvaluationResult.stoppedDueToDiminishingReturns
        });
        console.log(`🔄 [ResearchOrchestrator] Starting Final Synthesis Phase with ${cumulativeConsolidatedDocuments.length} consolidated documents...`);

        try {
            finalReportOutput = await generateFinalReport({
                consolidatedDocuments: cumulativeConsolidatedDocuments,
                researchPlan: originalResearchPlan, // Use the original plan for context
                iterativeRefinementEvaluation: finalEvaluationResult
            });
            logger?.logToolInternalStep('ResearchOrchestrator', 'FINAL_SYNTHESIS_AGENT_SUCCESS', {
                reportOutlineLength: finalReportOutput.reportOutline?.length || 0,
                reportMarkdownLength: finalReportOutput.reportMarkdown.length
            });
            console.log(`   ✅ [ResearchOrchestrator] Final Synthesis Agent completed successfully. Outline length: ${finalReportOutput.reportOutline?.length || 'N/A'}, Report length: ${finalReportOutput.reportMarkdown.length}`);
        } catch (synthesisError: any) {
            logger?.logToolInternalStep('ResearchOrchestrator', 'FINAL_SYNTHESIS_AGENT_ERROR', {
                error: synthesisError instanceof Error ? { message: synthesisError.message, name: synthesisError.name, stack: synthesisError.stack?.substring(0, 300) } : String(synthesisError)
            });
            console.error(`   ❌ [ResearchOrchestrator] Error during Final Synthesis Phase:`, synthesisError);
            // finalReportOutput remains null. The overall result will still be returned.
        }
    } else {
        logger?.logToolInternalStep('ResearchOrchestrator', 'FINAL_SYNTHESIS_AGENT_SKIPPED', {
            reason: !finalEvaluationResult ? "No final evaluation result from iterative refinement." : "No consolidated documents to synthesize.",
            hasFinalEvaluation: !!finalEvaluationResult,
            cumulativeDocCount: cumulativeAnalyzedDocuments.length,
            cumulativeConsolidatedDocCount: cumulativeConsolidatedDocuments.length
        });
        console.log(`   ⚠️ [ResearchOrchestrator] Final Synthesis Agent skipped: ${!finalEvaluationResult ? "No final evaluation from iterative refinement." : "No consolidated documents to synthesize."}`);
    }
    // --- End of Final Synthesis Phase ---


    // Initial early exits will now be caught by the loop logic or by final result checks
    // The return statement needs to be adapted to use the loop-managed variables.

    // Fallback if loop somehow exits without setting finalEvaluationResult (shouldn't happen with new checks)
    if (!finalEvaluationResult) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'WARNING_NO_FINAL_EVALUATION_RESULT_AFTER_LOOP', {iterationCount});
        finalEvaluationResult = {
            isSufficient: false,
            evaluationRationale: "Loop completed without a final evaluation. This may indicate an issue.",
            missingInformationSummary: previousMissingInformationSummary || "No summary available.",
            stoppedDueToDiminishingReturns: true // Default to stop if in an unknown state
        };
    }

    logger?.logToolInternalStep('ResearchOrchestrator', 'END_RESEARCH_EXECUTION_PIPELINE_FULL', {
        finalUniqueHighSignalUrlCount: lastIterationConsolidatedResearchLeads.length, // From last iteration
        successfullyFetchedFullContentCount: lastIterationFullContentItems.filter(item => item.success).length, // From last iteration
        successfullyAnalyzedDocumentCount: cumulativeAnalyzedDocuments.length,
        successfullyConsolidatedDocumentCount: cumulativeConsolidatedDocuments.length,
        iterativeRefinementWasCalled: iterationCount > 0 && cumulativeAnalyzedDocuments.length > 0,
        isResearchSufficientInitialEval: finalEvaluationResult?.isSufficient, // This is the final evaluation
        totalIterations: iterationCount,
        finalSynthesisAttempted: !!finalEvaluationResult && cumulativeConsolidatedDocuments.length > 0, // Log if synthesis was attempted
        finalSynthesisSuccessful: !!finalReportOutput // Log if synthesis produced an output
    });
    console.log(`🏁 [ResearchOrchestrator] Full research execution pipeline completed after ${iterationCount} iteration(s). Analyzed ${cumulativeAnalyzedDocuments.length} documents, consolidated to ${cumulativeConsolidatedDocuments.length}.`);
    if (finalEvaluationResult) {
        console.log(`   Final Evaluation: Sufficient: ${finalEvaluationResult.isSufficient}, Diminishing Returns: ${finalEvaluationResult.stoppedDueToDiminishingReturns}`);
    }

    return {
        researchPlan: originalResearchPlan,
        generatedQueries: lastIterationGeneratedQueries,
        exaSearchOutcomes: lastIterationExaSearchOutcomes,
        highSignalSqaItems: lastIterationHighSignalSqaItems,
        consolidatedResearchLeads: lastIterationConsolidatedResearchLeads,
        fullContentItems: lastIterationFullContentItems,
        analyzedDocuments: cumulativeAnalyzedDocuments,
        consolidatedDocuments: cumulativeConsolidatedDocuments,
        iterativeRefinementEvaluation: finalEvaluationResult,
        iterationCount: iterationCount, 
        finalSynthesisReport: finalReportOutput
    };
}
