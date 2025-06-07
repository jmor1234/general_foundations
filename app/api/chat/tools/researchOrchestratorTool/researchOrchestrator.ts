// app/api/chat/tools/researchOrchestratorTool/researchOrchestrator.ts

import { getLogger } from '../../lib/traceLogger';
import { generateQueriesForObjective } from './queryGeneration/agent';
import { QueryGenerationPromptInput } from './queryGeneration/types';
import { QueryGenerationOutput } from './queryGeneration/schema';
import { ResearchPlan } from './researchStrategy/schema';
import { orchestrateInitialExaSearch } from './exaSearch/executor';
import { SingleExaQueryOutcome } from './exaSearch/types';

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

// Note: Iterative refinement and refined research strategy are now handled by the primary agent

// Import for Final Synthesis
import { generateFinalReport } from './finalSynthesis/agent';
import { FinalSynthesisAgentOutput } from './finalSynthesis/schema';

// Remove SubAgentGeneratedQueries - we'll use QueryGenerationOutput directly

/**
 * Helper function to add a delay between API calls
 * @param ms Milliseconds to delay
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Constants for SQA Phase
const CONCURRENT_SQA_CALLS_LIMIT = 45;
const DELAY_BETWEEN_SQA_BATCHES_MS = 50;

// Constants for Research Consolidation Phase
const CONCURRENT_CONSOLIDATION_CALLS_LIMIT = 45;
const DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS = 50;

// New Types for URL Consolidation
interface SqaAssessmentContext {
  focusedObjective: string;
  originalExaQuery: string;
  influentialSnippets: string[];
  rationale?: string;
  exaScore?: number;
  publishedDate?: string;
}

export interface ConsolidatedUrlInfo {
  url: string;
  assessments: SqaAssessmentContext[];
  allUniqueInfluentialSnippets: string[];
}

// Type for the research execution result - simplified for single-cycle execution
export interface ResearchExecutionResult {
    researchPlan: ResearchPlan;
    finalSynthesisReport: FinalSynthesisAgentOutput;
}

/**
 * Orchestrates the generation of search queries for a focused research objective.
 * This is the first phase of executing the research plan.
 *
 * @param researchPlan The focused research plan.
 * @param currentDate The current date string, used for temporal context in queries.
 * @returns A promise that resolves to generated queries for the research objective.
 */
export async function orchestrateQueryGenerationPhase(
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<QueryGenerationOutput> {
    const logger = getLogger();
    
    logger?.logToolInternalStep('ResearchOrchestrator', 'START_QUERY_GENERATION_PHASE', {
        focusedObjective: researchPlan.focusedObjective,
        focusAreasCount: researchPlan.focusAreas.length,
        timeContext: researchPlan.timeContext
    });
    console.log(`\n🔄 [ResearchOrchestrator] Generating queries for focused objective: "${researchPlan.focusedObjective.substring(0, 70)}..."`);

    if (researchPlan.timeContext) {
        console.log(`\n⏱️ [ResearchOrchestrator] Research has temporal context:`, {
            startDate: researchPlan.timeContext.startDate || 'not specified',
            endDate: researchPlan.timeContext.endDate || 'not specified',
            recencyRequired: researchPlan.timeContext.recencyRequired
        });
    }

    const queryGenerationInput: QueryGenerationPromptInput = {
        focusedObjective: researchPlan.focusedObjective,
        focusAreas: researchPlan.focusAreas,
        keyEntities: researchPlan.keyEntities,
        currentDate: currentDate,
        recommendedCategories: researchPlan.recommendedCategories,
        timeConstraints: researchPlan.timeContext ? {
            startDate: researchPlan.timeContext.startDate,
            endDate: researchPlan.timeContext.endDate,
            recencyRequired: researchPlan.timeContext.recencyRequired
        } : undefined
    };

    logger?.logToolInternalStep('ResearchOrchestrator', 'PREPARE_QUERY_GENERATION', {
        objective: researchPlan.focusedObjective,
        timeConstraints: queryGenerationInput.timeConstraints,
        categories: researchPlan.recommendedCategories
    });
    
    try {
        console.log(`   ➡️ [ResearchOrchestrator] Generating queries for objective...`);
        if(researchPlan.recommendedCategories?.length > 0) {
             console.log(`      Categories: ${researchPlan.recommendedCategories.join(', ')}`);
        }
        const generatedQueriesOutput = await generateQueriesForObjective(queryGenerationInput);
        
        logger?.logToolInternalStep('ResearchOrchestrator', 'QUERIES_GENERATED_SUCCESS', {
            keywordCount: generatedQueriesOutput.keywordQueries.length,
            neuralCount: generatedQueriesOutput.neuralQueries.length,
        });
        
        console.log('\n✅ [ResearchOrchestrator] Queries generated:', {
            keywords: generatedQueriesOutput.keywordQueries.length,
            neurals: generatedQueriesOutput.neuralQueries.length
        });
        
        return generatedQueriesOutput;
    } catch (error) {
        console.error(`[ResearchOrchestrator] Error generating queries:`, error);
        logger?.logToolInternalStep('ResearchOrchestrator', 'QUERY_GENERATION_ERROR', {
            error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0,200) } : String(error),
        });
        throw error;
    }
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
    researchPlan: ResearchPlan,
    currentDate: string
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
            for (const searchHit of exaOutcome.results) {
                if (!searchHit.url) {
                    logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_SKIP_URL_MISSING_WARN', {
                        query: exaOutcome.originalQuery,
                        title: searchHit.title
                    });
                    console.warn(`[${phaseName}] Skipping Exa result with no URL: Title "${searchHit.title}" from query "${exaOutcome.originalQuery}"`);
                    continue;
                }
                const sqaInput: SQAInputForSingleUrl = {
                    url: searchHit.url,
                    exaQuery: exaOutcome.originalQuery,
                    exaQueryType: exaOutcome.queryType,
                    exaHighlights: searchHit.highlights,
                    exaSummary: searchHit.summary,
                    focusedObjective: researchPlan.focusedObjective,
                    exaScore: searchHit.exaScore,
                    publishedDate: searchHit.publishedDate,
                    currentDate: currentDate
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
                focusedObjective: task.focusedObjective.substring(0, 100) + '...'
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
            objective: item.focusedObjective.substring(0,70) + '...',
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
            focusedObjective: sqaItem.focusedObjective,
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
                allUniqueInfluentialSnippets: [...new Set(assessmentContext.influentialSnippets)],
            });
        } else {
            const existingEntry = consolidatedUrlMap.get(sqaItem.url)!;
            existingEntry.assessments.push(assessmentContext);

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
            snippetCount: u.allUniqueInfluentialSnippets.length,
        }))
    });
    console.log(`✅ [ResearchOrchestrator] ${phaseName} complete. Found ${finalConsolidatedUrls.length} unique high-signal URLs.`);
    if (finalConsolidatedUrls.length > 0) {
        console.log('   Sample Consolidated URLs (first 1):', JSON.stringify(finalConsolidatedUrls.slice(0,1).map(u => ({ url: u.url, assessmentCount: u.assessments.length, uniqueSnippets: u.allUniqueInfluentialSnippets.length })), null, 2));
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
            focusedObjective: researchPlan.focusedObjective,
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
        
        batchResults.forEach((result) => {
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
 * @param focusedObjective The focused research objective for evaluation context.
 * @returns A promise that resolves to an array of ConsolidatedDocument objects.
 */
async function orchestrateResearchConsolidationPhase(
    analyzedDocuments: AnalyzedDocument[],
    focusedObjective: string,
    currentDate: string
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
        focusedObjective: focusedObjective,
        currentDate: currentDate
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
 * Orchestrates a single research cycle execution.
 * Executes query generation, Exa search, SQA, URL consolidation, content retrieval,
 * content analysis, consolidation, and final synthesis.
 *
 * @param researchPlan The research plan with focused objective from the primary agent.
 * @param currentDate The current date string, used for temporal context.
 * @param executionIndex Optional index for differentiating parallel executions in logs.
 * @returns A promise that resolves to a ResearchExecutionResult object containing the final synthesis report.
 */
export async function orchestrateResearchExecution(
    researchPlan: ResearchPlan,
    currentDate: string,
    executionIndex?: number
): Promise<ResearchExecutionResult> { 
    const logger = getLogger();

    // Variables to hold results from each phase
    let exaSearchOutcomes: SingleExaQueryOutcome[] = [];
    let highSignalSqaItems: SQAOutputItem[] = [];
    let consolidatedResearchLeads: ConsolidatedUrlInfo[] = [];
    let fullContentItems: FullContentItem[] = [];
    let analyzedDocuments: AnalyzedDocument[] = [];
    let consolidatedDocuments: ConsolidatedDocument[] = [];
    let finalReportOutput: FinalSynthesisAgentOutput;

    const initialPipelineLogData = {
        researchPlanObjective: researchPlan.focusedObjective,
        focusAreasCount: researchPlan.focusAreas.length
    };
    logger?.logToolInternalStep('ResearchOrchestrator', 'START_RESEARCH_EXECUTION_PIPELINE', initialPipelineLogData);
    console.log(`\n🔄 [ResearchOrchestrator] Starting research execution for: "${researchPlan.focusedObjective.substring(0, 70)}..."`);

    // Phase 1: Generate Queries
    logger?.startLogSection('query_generation_phase', executionIndex);
    const generatedQueries = await orchestrateQueryGenerationPhase(researchPlan, currentDate);

    if (!generatedQueries || (generatedQueries.keywordQueries.length === 0 && generatedQueries.neuralQueries.length === 0)) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'EMPTY_QUERY_GENERATION', {});
        console.log(`⚠️ [ResearchOrchestrator] No queries generated. Cannot proceed with research.`);
        throw new Error('No queries generated for the research objective');
    }

    // Phase 2: Execute Initial Exa Search
    logger?.startLogSection('exa_initial_search_phase', executionIndex);
    exaSearchOutcomes = await orchestrateInitialExaSearch({
        generatedQueries: generatedQueries,
        researchPlan: researchPlan
    });

    if (!exaSearchOutcomes || exaSearchOutcomes.filter(o => o.success && o.results && o.results.length > 0).length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_SEARCH_RESULTS', {});
        console.log(`⚠️ [ResearchOrchestrator] No search results found.`);
        throw new Error('No search results found for the generated queries');
    }

    // Phase 3: Signal Quality Assessment
    logger?.startLogSection('sqa_phase', executionIndex);
    highSignalSqaItems = await orchestrateSignalQualityAssessmentPhase(exaSearchOutcomes, researchPlan, currentDate);

    if (!highSignalSqaItems || highSignalSqaItems.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_HIGH_SIGNAL_URLS', {});
        console.log(`⚠️ [ResearchOrchestrator] No high-signal URLs identified.`);
        throw new Error('No high-signal URLs identified from search results');
    }

    // Phase 4: URL Consolidation
    logger?.startLogSection('url_consolidation_phase', executionIndex);
    consolidatedResearchLeads = consolidateAndDeduplicateSqaResults(highSignalSqaItems, logger);

    if (!consolidatedResearchLeads || consolidatedResearchLeads.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_CONSOLIDATED_URLS', {});
        console.log(`⚠️ [ResearchOrchestrator] No URLs after consolidation.`);
        throw new Error('No URLs remaining after consolidation');
    }

    // Phase 5: Comprehensive Content Retrieval
    logger?.startLogSection('content_retrieval_phase', executionIndex);
    fullContentItems = await orchestrateContentRetrievalPhase({ consolidatedResearchLeads });

    const validFullContent = fullContentItems.filter(item => item.success && item.fullText && item.fullText.trim() !== '');
    if (validFullContent.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_VALID_CONTENT_RETRIEVED', {});
        console.log(`⚠️ [ResearchOrchestrator] No valid content retrieved.`);
        throw new Error('Failed to retrieve valid content from any URLs');
    }

    // Phase 6: Content Analysis
    logger?.startLogSection('content_analysis_phase', executionIndex);
    analyzedDocuments = await orchestrateContentAnalysisPhase(fullContentItems, researchPlan, currentDate);

    if (analyzedDocuments.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_DOCUMENTS_ANALYZED', {});
        console.log(`⚠️ [ResearchOrchestrator] No documents were successfully analyzed.`);
        throw new Error('Failed to analyze any documents');
    }

    // Phase 6.5: Research Consolidation
    logger?.startLogSection('research_consolidation_phase', executionIndex);
    consolidatedDocuments = await orchestrateResearchConsolidationPhase(
        analyzedDocuments,
        researchPlan.focusedObjective,
        currentDate
    );

    if (consolidatedDocuments.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_DOCUMENTS_CONSOLIDATED', {});
        console.log(`⚠️ [ResearchOrchestrator] No documents were successfully consolidated.`);
        throw new Error('Failed to consolidate any documents');
    }

    logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_PROCESSING_COMPLETED', { 
        analyzedDocsCount: analyzedDocuments.length,
        consolidatedDocsCount: consolidatedDocuments.length
    });
    console.log(`   📄 [ResearchOrchestrator] Analyzed ${analyzedDocuments.length} documents. Consolidated to ${consolidatedDocuments.length}.`);


    // Phase 7: Final Synthesis
    logger?.startLogSection('final_synthesis_phase', executionIndex);
    logger?.logToolInternalStep('ResearchOrchestrator', 'CALLING_FINAL_SYNTHESIS_AGENT', {
        analyzedDocCount: analyzedDocuments.length,
        consolidatedDocCount: consolidatedDocuments.length,
        focusedObjective: researchPlan.focusedObjective.substring(0, 70) + '...'
    });
    console.log(`🔄 [ResearchOrchestrator] Starting Final Synthesis Phase with ${consolidatedDocuments.length} consolidated documents...`);

    try {
        finalReportOutput = await generateFinalReport({
            consolidatedDocuments: consolidatedDocuments,
            researchPlan: researchPlan,
            currentDate: currentDate
        });
        logger?.logToolInternalStep('ResearchOrchestrator', 'FINAL_SYNTHESIS_AGENT_SUCCESS', {
            reportOutlineLength: finalReportOutput.reportOutline?.length || 0,
            reportMarkdownLength: finalReportOutput.finalDocument.length
        });
        console.log(`   ✅ [ResearchOrchestrator] Final Synthesis Agent completed successfully. Outline length: ${finalReportOutput.reportOutline?.length || 'N/A'}, Report length: ${finalReportOutput.finalDocument.length}`);
    } catch (synthesisError: unknown) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'FINAL_SYNTHESIS_AGENT_ERROR', {
            error: synthesisError instanceof Error ? { message: synthesisError.message, name: synthesisError.name, stack: synthesisError.stack?.substring(0, 300) } : String(synthesisError)
        });
        console.error(`   ❌ [ResearchOrchestrator] Error during Final Synthesis Phase:`, synthesisError);
        throw new Error(`Final synthesis failed: ${synthesisError instanceof Error ? synthesisError.message : String(synthesisError)}`);
    }


    logger?.logToolInternalStep('ResearchOrchestrator', 'END_RESEARCH_EXECUTION_PIPELINE_FULL', {
        finalUniqueHighSignalUrlCount: consolidatedResearchLeads.length,
        successfullyFetchedFullContentCount: fullContentItems.filter(item => item.success).length,
        successfullyAnalyzedDocumentCount: analyzedDocuments.length,
        successfullyConsolidatedDocumentCount: consolidatedDocuments.length,
        finalSynthesisSuccessful: true
    });
    console.log(`🏁 [ResearchOrchestrator] Research execution pipeline completed. Analyzed ${analyzedDocuments.length} documents, consolidated to ${consolidatedDocuments.length}.`);

    return {
        researchPlan: researchPlan,
        finalSynthesisReport: finalReportOutput
    };
}
