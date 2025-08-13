// app/api/chat/tools/researchOrchestratorTool/researchOrchestrator.ts

import { getLogger } from '../../lib/traceLogger';
import { generateQueriesForObjective } from './queryGeneration/agent';
import { QueryGenerationPromptInput } from './queryGeneration/types';
import { QueryGenerationOutput } from './queryGeneration/schema';
import { ResearchPlan } from './researchStrategy/schema';
import { orchestrateInitialExaSearch } from './exaSearch/executor';
import { SingleExaQueryOutcome } from './exaSearch/types';

// SQA Imports
import { SQAInput, SQAOutput } from './signalQualityAssessment/types';
import { assessSignalQuality } from './signalQualityAssessment/agent';

// Content Retrieval imports removed - no longer needed as we retrieve full text upfront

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
const CONCURRENT_SQA_CALLS_LIMIT = 100;
const DELAY_BETWEEN_SQA_BATCHES_MS = 50;

// Constants for Research Consolidation Phase
const CONCURRENT_CONSOLIDATION_CALLS_LIMIT = 100;
const DELAY_BETWEEN_CONSOLIDATION_BATCHES_MS = 50;

// Type for deduplicated search results - simplified to only essential metadata
interface DeduplicatedSearchResult {
  url: string;
  title?: string | null;
  publishedDate?: string;
}

// Type for URL with full text content
interface UrlWithFullText {
  url: string;
  title?: string | null;
  publishedDate?: string;
  fullText: string | null;
  retrievalSuccess: boolean;
  error?: { message: string; name: string };
}

/**
 * Deduplicates search results from multiple queries, keeping only essential metadata.
 * 
 * @param exaSearchOutcomes Array of search outcomes from different queries
 * @returns Array of deduplicated search results with only url, title, and publishedDate
 */
function deduplicateSearchResults(
  exaSearchOutcomes: SingleExaQueryOutcome[]
): DeduplicatedSearchResult[] {
  const logger = getLogger();
  const urlMap = new Map<string, DeduplicatedSearchResult>();
  
  const totalUrls = exaSearchOutcomes.reduce((sum, outcome) => 
    sum + (outcome.success && outcome.results ? outcome.results.length : 0), 0
  );
  
  logger?.logToolInternalStep('ResearchOrchestrator', 'START_URL_DEDUPLICATION', {
    totalSearchOutcomes: exaSearchOutcomes.length,
    totalUrls: totalUrls
  });
  
  for (const outcome of exaSearchOutcomes) {
    if (outcome.success && outcome.results) {
      for (const hit of outcome.results) {
        if (!hit.url) continue;
        
        if (!urlMap.has(hit.url)) {
          urlMap.set(hit.url, {
            url: hit.url,
            title: hit.title,
            publishedDate: hit.publishedDate
          });
        } else {
          const existing = urlMap.get(hit.url)!;
          // Keep most recent published date
          if (hit.publishedDate && (!existing.publishedDate || hit.publishedDate > existing.publishedDate)) {
            existing.publishedDate = hit.publishedDate;
          }
          // Keep first non-null title
          if (!existing.title && hit.title) {
            existing.title = hit.title;
          }
        }
      }
    }
  }
  
  const deduplicatedResults = Array.from(urlMap.values());
  
  logger?.logToolInternalStep('ResearchOrchestrator', 'END_URL_DEDUPLICATION', {
    uniqueUrlCount: deduplicatedResults.length,
    deduplicationRatio: totalUrls > 0 ? deduplicatedResults.length / totalUrls : 0
  });
  
  console.log(`🔄 [ResearchOrchestrator] URL Deduplication complete. ${deduplicatedResults.length} unique URLs from ${totalUrls} total results.`);
  
  return deduplicatedResults;
}

/**
 * Retrieves full text content for all deduplicated URLs.
 * 
 * @param deduplicatedUrls Array of deduplicated search results
 * @returns Array of URLs with their full text content
 */
async function retrieveFullTextForUrls(
  deduplicatedUrls: DeduplicatedSearchResult[]
): Promise<UrlWithFullText[]> {
  const logger = getLogger();
  const phaseName = 'InitialFullTextRetrievalPhase';
  
  logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
    totalUrlsToRetrieve: deduplicatedUrls.length
  });
  console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${deduplicatedUrls.length} unique URLs...`);
  
  // Import the fetchFullTextContents function
  const { fetchFullTextContents } = await import('./exaSearch/exaClient');
  
  // Prepare URL list for batch retrieval
  const urlList = deduplicatedUrls.map(item => item.url);
  
  // Create a map for quick lookup of metadata
  const metadataMap = new Map<string, DeduplicatedSearchResult>();
  deduplicatedUrls.forEach(item => metadataMap.set(item.url, item));
  
  // Retrieve full text content in batches (fetchFullTextContents handles batching internally)
  const contentResults = await fetchFullTextContents(urlList);
  
  // Combine metadata with full text results
  const urlsWithFullText: UrlWithFullText[] = contentResults.map(result => {
    const metadata = metadataMap.get(result.url);
    return {
      url: result.url,
      title: metadata?.title,
      publishedDate: metadata?.publishedDate,
      fullText: result.fullText,
      retrievalSuccess: result.success,
      error: result.error
    };
  });
  
  // Log statistics
  const successCount = urlsWithFullText.filter(item => item.retrievalSuccess).length;
  const failureCount = urlsWithFullText.length - successCount;
  
  logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
    totalUrls: urlsWithFullText.length,
    successfulRetrievals: successCount,
    failedRetrievals: failureCount
  });
  
  console.log(`✅ [ResearchOrchestrator] ${phaseName} complete. Successfully retrieved ${successCount}/${urlsWithFullText.length} documents.`);
  
  if (failureCount > 0) {
    console.log(`⚠️  [ResearchOrchestrator] Failed to retrieve content for ${failureCount} URLs.`);
  }
  
  return urlsWithFullText;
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
 * Orchestrates the Signal Quality Assessment (SQA) phase for full text documents.
 * Evaluates complete document content to identify high-quality URLs.
 *
 * @param urlsWithFullText Array of URLs with their full text content.
 * @param researchPlan The overall research plan.
 * @param currentDate The current date for temporal context.
 * @returns A promise that resolves to an array of SQAOutput for assessed URLs.
 */
async function orchestrateFullTextSignalQualityAssessment(
    urlsWithFullText: UrlWithFullText[],
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<SQAOutput[]> {
    const logger = getLogger();
    const phaseName = 'FullTextSignalQualityAssessmentPhase';

    // Filter out URLs that failed to retrieve content
    const urlsWithValidContent = urlsWithFullText.filter(item => 
        item.retrievalSuccess && item.fullText && item.fullText.trim() !== ''
    );

    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        totalUrls: urlsWithFullText.length,
        validContentUrls: urlsWithValidContent.length,
        concurrencyLimit: CONCURRENT_SQA_CALLS_LIMIT
    });
    console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${urlsWithValidContent.length} URLs with valid content...`);

    if (urlsWithValidContent.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}_EMPTY`, { 
            message: 'No URLs with valid content to assess.' 
        });
        console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. No URLs to assess.`);
        return [];
    }

    // Prepare SQA inputs
    const sqaInputs: SQAInput[] = urlsWithValidContent.map(item => ({
        url: item.url,
        fullText: item.fullText!,
        title: item.title,
        focusedObjective: researchPlan.focusedObjective,
        focusAreas: researchPlan.focusAreas,
        keyEntities: researchPlan.keyEntities,
        publishedDate: item.publishedDate,
        currentDate: currentDate
    }));

    const allSqaAssessments: SQAOutput[] = [];
    
    // Process in batches
    for (let i = 0; i < sqaInputs.length; i += CONCURRENT_SQA_CALLS_LIMIT) {
        const batchInputs = sqaInputs.slice(i, i + CONCURRENT_SQA_CALLS_LIMIT);
        const batchNumber = Math.floor(i / CONCURRENT_SQA_CALLS_LIMIT) + 1;
        const totalBatches = Math.ceil(sqaInputs.length / CONCURRENT_SQA_CALLS_LIMIT);
        
        console.log(`    🌀 [${phaseName}] Processing SQA batch ${batchNumber}/${totalBatches}. Batch size: ${batchInputs.length}`);
        
        const promisesInBatch = batchInputs.map(input => 
            assessSignalQuality(input).catch(error => {
                console.error(`[${phaseName}] Error assessing ${input.url}:`, error.message);
                logger?.logToolInternalStep('ResearchOrchestrator', 'SQA_URL_ERROR', {
                    url: input.url,
                    error: error.message
                });
                return null;
            })
        );

        const batchResults = await Promise.all(promisesInBatch);
        const validResults = batchResults.filter((result): result is SQAOutput => result !== null);
        allSqaAssessments.push(...validResults);

        if (i + CONCURRENT_SQA_CALLS_LIMIT < sqaInputs.length) {
            console.log(`    ⏱️ [${phaseName}] Batch ${batchNumber} processed. Waiting ${DELAY_BETWEEN_SQA_BATCHES_MS}ms...`);
            await delay(DELAY_BETWEEN_SQA_BATCHES_MS);
        }
    }

    // Filter for high signal URLs
    const highSignalOutcomes = allSqaAssessments.filter(item => item.isHighSignal);
    
    logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
        totalAssessed: allSqaAssessments.length,
        highSignalCount: highSignalOutcomes.length,
        totalBatches: Math.ceil(sqaInputs.length / CONCURRENT_SQA_CALLS_LIMIT)
    });
    
    console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Identified ${highSignalOutcomes.length} high-signal URLs out of ${allSqaAssessments.length} assessed.`);
    
    if (highSignalOutcomes.length > 0) {
        const summary = highSignalOutcomes.slice(0, 3).map(item => ({
            url: item.url,
            title: item.title,
            rationale: item.rationale.substring(0, 100) + '...'
        }));
        console.log('\n📊 High-Signal URLs Summary (Sample):', JSON.stringify(summary, null, 2));
    }

    return highSignalOutcomes;
}


/**
 * Orchestrates the Content Analysis phase for a list of high-signal documents from SQA.
 * @param sqaOutputs Array of SQAOutput objects from the SQA phase.
 * @param researchPlan The overall research plan for context.
 * @param currentDate The current date for temporal context.
 * @returns A promise that resolves to an array of AnalyzedDocument objects.
 */
async function orchestrateContentAnalysisPhase(
    sqaOutputs: SQAOutput[],
    researchPlan: ResearchPlan,
    currentDate: string
): Promise<AnalyzedDocument[]> {
    const logger = getLogger();
    const phaseName = 'ContentAnalysisPhase';

    if (sqaOutputs.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', `NO_DOCUMENTS_FOR_${phaseName.toUpperCase()}`, {
            message: 'No documents to analyze.',
        });
        console.log(`[${phaseName}] No documents to analyze. Skipping.`);
        return [];
    }

    logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
        totalDocumentsToAnalyze: sqaOutputs.length,
        batchSize: CONCURRENT_CONTENT_ANALYSIS_CALLS_LIMIT,
        delayBetweenBatches: DELAY_BETWEEN_CONTENT_ANALYSIS_BATCHES_MS,
    });
    console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${sqaOutputs.length} documents.`);

    const allAnalyzedOutputs: AnalyzedDocument[] = [];
    // Prepare all inputs first - direct mapping from SQA output
    const analysisTasksInputs: ContentAnalysisAgentInput[] = sqaOutputs.map(sqaOutput => {
        return {
            url: sqaOutput.url,
            fullText: sqaOutput.fullText,
            focusedObjective: researchPlan.focusedObjective,
            focusAreas: researchPlan.focusAreas,
            keyEntities: researchPlan.keyEntities,
            documentPublishedDate: sqaOutput.publishedDate,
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
 * @param researchPlan The research plan containing the objective and strategic context.
 * @param currentDate The current date for temporal context.
 * @returns A promise that resolves to an array of ConsolidatedDocument objects.
 */
async function orchestrateResearchConsolidationPhase(
    analyzedDocuments: AnalyzedDocument[],
    researchPlan: ResearchPlan,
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
        focusedObjective: researchPlan.focusedObjective,
        focusAreas: researchPlan.focusAreas,
        keyEntities: researchPlan.keyEntities,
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
    let urlsWithFullText: UrlWithFullText[] = [];
    let highSignalUrls: SQAOutput[] = [];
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

    // Phase 2.5: Deduplicate URLs immediately after search
    logger?.startLogSection('url_deduplication_phase', executionIndex);
    const deduplicatedUrls = deduplicateSearchResults(exaSearchOutcomes);
    
    if (!deduplicatedUrls || deduplicatedUrls.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_URLS_AFTER_DEDUPLICATION', {});
        console.log(`⚠️ [ResearchOrchestrator] No URLs after deduplication.`);
        throw new Error('No URLs remaining after deduplication');
    }

    // Phase 2.6: Retrieve full text content for all deduplicated URLs
    logger?.startLogSection('initial_full_text_retrieval_phase', executionIndex);
    urlsWithFullText = await retrieveFullTextForUrls(deduplicatedUrls);
    
    const validUrlsWithContent = urlsWithFullText.filter(item => item.retrievalSuccess && item.fullText && item.fullText.trim() !== '');
    if (validUrlsWithContent.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_VALID_CONTENT_RETRIEVED_INITIAL', {});
        console.log(`⚠️ [ResearchOrchestrator] No valid content retrieved from any URLs.`);
        throw new Error('Failed to retrieve valid content from any URLs');
    }

    // Phase 3: Signal Quality Assessment (Full Text)
    logger?.startLogSection('sqa_phase', executionIndex);
    highSignalUrls = await orchestrateFullTextSignalQualityAssessment(urlsWithFullText, researchPlan, currentDate);

    if (!highSignalUrls || highSignalUrls.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_HIGH_SIGNAL_URLS', {});
        console.log(`⚠️ [ResearchOrchestrator] No high-signal URLs identified.`);
        throw new Error('No high-signal URLs identified from search results');
    }

    // Note: Phase 4 (URL Consolidation) and Phase 5 (Content Retrieval) are no longer needed
    // - URLs were already deduplicated in Phase 2.5
    // - Full text was already retrieved in Phase 2.6
    // - SQA now includes full text in its output

    // Phase 4: Content Analysis (using SQA output with full text)
    logger?.startLogSection('content_analysis_phase', executionIndex);
    
    // Pass SQA output directly to Content Analysis
    analyzedDocuments = await orchestrateContentAnalysisPhase(highSignalUrls, researchPlan, currentDate);

    if (analyzedDocuments.length === 0) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'NO_DOCUMENTS_ANALYZED', {});
        console.log(`⚠️ [ResearchOrchestrator] No documents were successfully analyzed.`);
        throw new Error('Failed to analyze any documents');
    }

    // Phase 6.5: Research Consolidation
    logger?.startLogSection('research_consolidation_phase', executionIndex);
    consolidatedDocuments = await orchestrateResearchConsolidationPhase(
        analyzedDocuments,
        researchPlan,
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
        finalUniqueHighSignalUrlCount: highSignalUrls.length,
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
