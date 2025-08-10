// app/api/chat/tools/targetedExtractionTool/targetedExtractionTool.ts

import { tool } from "ai";
import { z } from "zod";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';
import { orchestrateTargetedExtraction } from './retrieval/executor';
import { TOOL_NAME } from './constants';
import { ExtractionSummary, ExtractionRequest } from './types';

export const targetedExtractionTool = tool({
  description: 'Measurement operator that collapses uncertainty about specific sources. Transforms sources from superposition (could contain various information) to definite states (contains this specific information). Performs quantum measurement when synthesis requires collapsing specific uncertainties. Each extraction is an irreversible measurement that reduces the possibility space but increases definite knowledge.',
  
  parameters: z.object({
    extractionTargets: z.array(z.object({
      url: z.string().url().describe("URL to extract information from"),
      objective: z.string().describe("Specific information to extract from this URL"),
      crawlOptions: z.object({
        subpages: z.number().min(0).max(10).optional()
          .describe("Number of subpages to explore from this URL"),
        subpageTargets: z.array(z.string()).optional()
          .describe("Keywords to target when exploring subpages")
      }).optional()
        .describe("Optional crawl configuration for this specific URL")
    }))
      .min(1)
      .max(5)
      .describe("Array of extraction targets with URL-specific objectives"),
    globalObjective: z.string().optional()
      .describe("Optional global context or overarching objective for all extractions")
  }),
  
  execute: async (args: ExtractionRequest) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    // Start log section for the entire extraction flow
    logger?.startLogSection('targeted_extraction_flow');
    
    // Log initial request details
    logger?.logToolInternalStep(TOOL_NAME, 'REQUEST_DETAILS', {
      targetCount: args.extractionTargets.length,
      targets: args.extractionTargets.map(t => ({
        url: t.url,
        objective: t.objective,
        hasCrawlOptions: !!t.crawlOptions
      })),
      globalObjective: args.globalObjective
    });
    
    console.log(`\n🎯 [${TOOL_NAME}] Starting targeted extraction:`);
    console.log(`📍 Targets to process: ${args.extractionTargets.length}`);
    args.extractionTargets.forEach((target, i) => {
      console.log(`\n   ${i + 1}. URL: ${target.url.substring(0, 80)}${target.url.length > 80 ? '...' : ''}`);
      console.log(`      🎯 Objective: "${target.objective.substring(0, 100)}${target.objective.length > 100 ? '...' : ''}"`);
      if (target.crawlOptions) {
        console.log(`      🕸️ Crawl: ${target.crawlOptions.subpages || 'default'} subpages${target.crawlOptions.subpageTargets ? `, targeting: ${target.crawlOptions.subpageTargets.join(', ')}` : ''}`);
      }
    });
    if (args.globalObjective) {
      console.log(`\n🌐 Global context: "${args.globalObjective}"`);
    }
    console.log('');
    
    let error: unknown = null;
    let result: ExtractionSummary | null = null;
    
    try {
      result = await orchestrateTargetedExtraction(args);
      
      // Log extraction summary
      const totalFindings = result.results.reduce((acc, r) => acc + (r.extractedData?.findings.length || 0), 0);
      logger?.logToolInternalStep(TOOL_NAME, 'EXTRACTION_SUMMARY', {
        totalUrls: result.totalUrls,
        successfulExtractions: result.successfulExtractions,
        failedExtractions: result.failedExtractions,
        totalFindings: totalFindings
      });
      
      console.log(`\n✅ [${TOOL_NAME}] Extraction complete:`);
      console.log(`  ✓ Successful extractions: ${result.successfulExtractions}/${result.totalUrls}`);
      console.log(`  ✗ Failed extractions: ${result.failedExtractions}`);
      console.log(`  📊 Total findings: ${totalFindings}`);
      
      // Log successful extractions with key findings
      if (result.successfulExtractions > 0) {
        console.log(`\n  Key findings by URL:`);
        result.results.forEach((r, i) => {
          if (r.success && r.extractedData) {
            console.log(`\n  ${i + 1}. ${r.url.substring(0, 60)}...`);
            console.log(`     - ${r.extractedData.findings.length} findings extracted`);
            if (r.extractedData.findings.length > 0) {
              console.log(`     - Top finding: "${r.extractedData.findings[0].insight.substring(0, 80)}..."`);
            }
          }
        });
      }
      console.log('');
      
    } catch (e) {
      error = e;
      
      // Log error details
      logger?.logToolInternalStep(TOOL_NAME, 'EXTRACTION_ERROR', {
        error: e instanceof Error ? {
          message: e.message,
          name: e.name,
          stack: e.stack?.substring(0, 500)
        } : String(e)
      });
      
      console.error(`\n❌ [${TOOL_NAME}] Extraction failed:`, e);
      throw new Error(`Targeted extraction failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      logger?.logToolCallEnd(TOOL_NAME, result, error);
    }
    
    return result;
  }
});