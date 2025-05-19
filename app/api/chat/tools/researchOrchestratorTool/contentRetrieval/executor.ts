import { getLogger } from '../../../lib/traceLogger';
import { ConsolidatedUrlInfo } from '../researchOrchestrator';
import { fetchFullTextContents } from '../exaSearch/exaClient';
import { FullContentItem, OrchestrateContentRetrievalInput } from './types';
import { URLS_PER_EXA_CONTENTS_CALL, DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS } from './constants';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Orchestrates the retrieval of full textual content for a list of consolidated high-signal URLs.
 * @param input Contains the list of ConsolidatedUrlInfo objects.
 * @returns A promise that resolves to an array of FullContentItem objects.
 */
export async function orchestrateContentRetrievalPhase(
  { consolidatedResearchLeads }: OrchestrateContentRetrievalInput
): Promise<FullContentItem[]> {
  const logger = getLogger();
  const phaseName = 'ContentRetrievalPhase';
  logger?.startLogSection('content_retrieval_phase');

  if (!consolidatedResearchLeads || consolidatedResearchLeads.length === 0) {
    logger?.logToolInternalStep('ResearchOrchestrator', `NO_URLS_FOR_${phaseName.toUpperCase()}` , {
      message: 'No consolidated URLs provided for content retrieval.',
    });
    console.log(`[${phaseName}] No URLs to retrieve content for. Skipping.`);
    return [];
  }

  logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
    totalUniqueUrlsToProcess: consolidatedResearchLeads.length,
    batchSize: URLS_PER_EXA_CONTENTS_CALL,
    delayBetweenBatches: DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS,
  });
  console.log(`
🔄 [ResearchOrchestrator] Starting ${phaseName} for ${consolidatedResearchLeads.length} unique URLs.`);

  const allFullContentItems: FullContentItem[] = [];
  const urlsToFetchMap = new Map<string, ConsolidatedUrlInfo>();
  consolidatedResearchLeads.forEach(lead => urlsToFetchMap.set(lead.url, lead));
  const uniqueUrls = Array.from(urlsToFetchMap.keys());

  for (let i = 0; i < uniqueUrls.length; i += URLS_PER_EXA_CONTENTS_CALL) {
    const batchUrls = uniqueUrls.slice(i, i + URLS_PER_EXA_CONTENTS_CALL);
    const batchNumber = Math.floor(i / URLS_PER_EXA_CONTENTS_CALL) + 1;
    const totalBatches = Math.ceil(uniqueUrls.length / URLS_PER_EXA_CONTENTS_CALL);

    logger?.logToolInternalStep('ResearchOrchestrator', 'FETCHING_CONTENT_BATCH', {
      batchNumber,
      totalBatches,
      batchSize: batchUrls.length,
      urlsInBatch: batchUrls,
    });
    console.log(`  🌀 [${phaseName}] Processing batch ${batchNumber}/${totalBatches}. Fetching content for ${batchUrls.length} URLs.`);

    try {
      const batchResults = await fetchFullTextContents(batchUrls);

      for (const result of batchResults) {
        const originalInfo = urlsToFetchMap.get(result.url);
        if (originalInfo) {
          const fullContentItem: FullContentItem = {
            url: result.url,
            fullText: result.fullText,
            success: result.success && !!result.fullText && result.fullText.length > 0,
            error: result.error,
            originalConsolidatedUrlInfo: originalInfo,
          };
          allFullContentItems.push(fullContentItem);

          logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_FETCH_URL_PROCESSED', {
            url: result.url,
            successStatus: fullContentItem.success,
            hasText: !!fullContentItem.fullText && fullContentItem.fullText.length > 0,
            textSize: fullContentItem.fullText ? fullContentItem.fullText.length : 0,
            errorMsg: result.error ? (result.error.message || JSON.stringify(result.error)) : null,
            retrievedFullText: fullContentItem.fullText, // Logging full text as requested
          });
          console.log(`    ${fullContentItem.success ? '✅' : '❌'} [${phaseName}] URL: ${result.url}, Success: ${fullContentItem.success}, Text Length: ${fullContentItem.fullText?.length || 0}`);
        } else {
          // This should not happen if uniqueUrls are derived from consolidatedResearchLeads correctly
          logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_FETCH_URL_INFO_MISSING_ERROR', {
            url: result.url,
            message: 'Original ConsolidatedUrlInfo not found for fetched URL.'
          });
          console.error(`[${phaseName}] Error: Original ConsolidatedUrlInfo not found for URL: ${result.url}`);
        }
      }
    } catch (batchError: any) {
      // This catch is more for unexpected errors in fetchFullTextContents orchestration logic itself,
      // as fetchFullTextContents is designed to return per-URL status rather than throwing for batch Exa errors.
      logger?.logToolInternalStep('ResearchOrchestrator', 'CONTENT_FETCH_BATCH_PROCESSING_ERROR', {
        batchNumber,
        urlsInBatch: batchUrls,
        error: batchError instanceof Error ? { message: batchError.message, name: batchError.name } : String(batchError),
      });
      console.error(`[${phaseName}] Error processing batch ${batchNumber}:`, batchError);
      // Mark all URLs in this specific batch as failed if a batch-level processing error occurs here
      batchUrls.forEach(url => {
        const originalInfo = urlsToFetchMap.get(url);
        if (originalInfo) {
          allFullContentItems.push({
            url,
            fullText: null,
            success: false,
            error: { message: `Batch processing error: ${String(batchError)}`, name: 'BatchError' },
            originalConsolidatedUrlInfo: originalInfo,
          });
        }
      });
    }

    if (i + URLS_PER_EXA_CONTENTS_CALL < uniqueUrls.length) {
      logger?.logToolInternalStep('ResearchOrchestrator', 'DELAYING_BEFORE_NEXT_CONTENT_BATCH', {
        delayMs: DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS,
      });
      console.log(`    ⏱️ [${phaseName}] Batch ${batchNumber} processed. Waiting ${DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS}ms before next batch...`);
      await delay(DELAY_BETWEEN_EXA_CONTENTS_CALLS_MS);
    }
  }

  const successfulFetches = allFullContentItems.filter(item => item.success).length;
  logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, {
    totalUrlsAttempted: uniqueUrls.length,
    successfulFetchesWithText: successfulFetches,
    failedFetches: uniqueUrls.length - successfulFetches,
  });
  console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Processed ${uniqueUrls.length} URLs. Successfully fetched text for ${successfulFetches} URLs.`);

  return allFullContentItems;
} 