// app/api/chat/tools/targetedExtractionTool/retrieval/executor.ts

import { getLogger } from '../../../lib/traceLogger';
import { fetchFullTextContentsWithOptions } from '../../researchOrchestratorTool/exaSearch/exaClient';
import { extractFromDocument } from '../extraction/agent';
import { 
  ExtractionRequest, 
  ExtractionResult, 
  ExtractionSummary 
} from '../types';
import { TOOL_NAME } from '../constants';

export async function orchestrateTargetedExtraction(
  request: ExtractionRequest
): Promise<ExtractionSummary> {
  const logger = getLogger();
  const { urls, objective, crawlOptions } = request;

  // Log retrieval start
  logger?.logToolInternalStep(TOOL_NAME, 'CONTENT_RETRIEVAL_START', {
    urlCount: urls.length,
    crawlOptions
  });

  console.log(`\n📥 [${TOOL_NAME}] Fetching content from ${urls.length} URLs...`);
  
  if (crawlOptions) {
    console.log(`  🕸️ Using crawl options:`, crawlOptions);
  }

  // Fetch content using enhanced Exa client with crawl support
  // Always use 'auto' for liveCrawl to let Exa intelligently decide when fresh content is needed
  const effectiveCrawlOptions = {
    liveCrawl: 'auto' as const,
    ...crawlOptions
  };
  
  let contentResults;
  try {
    contentResults = await fetchFullTextContentsWithOptions(urls, effectiveCrawlOptions);
  } catch (error) {
    console.error(`❌ [${TOOL_NAME}] Failed to fetch content:`, error);
    throw new Error(`Content retrieval failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Log retrieval results
  const successCount = contentResults.filter(r => r.success).length;
  logger?.logToolInternalStep(TOOL_NAME, 'CONTENT_RETRIEVAL_COMPLETE', {
    total: contentResults.length,
    successful: successCount,
    failed: contentResults.length - successCount
  });

  console.log(`✓ Retrieved content: ${successCount}/${contentResults.length} successful\n`);

  // Process each document through extraction
  logger?.logToolInternalStep(TOOL_NAME, 'EXTRACTION_START', {
    documentsToProcess: successCount
  });

  const extractionResults: ExtractionResult[] = [];

  for (const content of contentResults) {
    if (content.success && content.fullText) {
      console.log(`\n🔍 Processing: ${content.url.substring(0, 60)}...`);
      
      try {
        const extractedData = await extractFromDocument({
          url: content.url,
          fullText: content.fullText,
          objective
        });

        extractionResults.push({
          url: content.url,
          success: true,
          extractedData
        });

      } catch (error) {
        console.error(`  ❌ Extraction failed:`, error);
        extractionResults.push({
          url: content.url,
          success: false,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    } else {
      extractionResults.push({
        url: content.url,
        success: false,
        error: content.error?.message || 'Failed to fetch content'
      });
    }
  }

  // Consolidate findings
  const consolidatedFindings = consolidateFindings(extractionResults, objective);

  // Log completion
  logger?.logToolInternalStep(TOOL_NAME, 'EXTRACTION_COMPLETE', {
    successful: extractionResults.filter(r => r.success).length,
    failed: extractionResults.filter(r => !r.success).length,
    totalFindings: extractionResults.reduce((acc, r) => 
      acc + (r.extractedData?.findings.length || 0), 0
    )
  });

  return {
    totalUrls: urls.length,
    successfulExtractions: extractionResults.filter(r => r.success).length,
    failedExtractions: extractionResults.filter(r => !r.success).length,
    results: extractionResults,
    consolidatedFindings
  };
}

function consolidateFindings(results: ExtractionResult[], objective: string): string {
  const successfulResults = results.filter(r => r.success && r.extractedData);
  
  if (successfulResults.length === 0) {
    return "No findings were successfully extracted from the provided URLs.";
  }

  // Group findings by URL
  let consolidation = `## Extracted Information\n\n`;
  consolidation += `**Objective:** ${objective}\n\n`;

  for (const result of successfulResults) {
    if (!result.extractedData) continue;
    
    consolidation += `### From: ${result.url}\n\n`;
    
    // Add summary
    consolidation += `**Summary:** ${result.extractedData.summary}\n\n`;
    
    // Add findings
    if (result.extractedData.findings.length > 0) {
      consolidation += `**Key Findings:**\n`;
      for (const finding of result.extractedData.findings) {
        consolidation += `- **${finding.insight}**\n`;
        consolidation += `  - Evidence: ${finding.evidence}\n`;
        consolidation += `  - Relevance: ${finding.relevance}\n`;
      }
      consolidation += '\n';
    }
    
    // Add additional context if present
    if (result.extractedData.additionalContext) {
      consolidation += `**Additional Context:** ${result.extractedData.additionalContext}\n\n`;
    }
  }

  return consolidation;
}