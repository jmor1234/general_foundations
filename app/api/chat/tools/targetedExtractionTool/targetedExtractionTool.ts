// app/api/chat/tools/targetedExtractionTool/targetedExtractionTool.ts

import { tool } from "ai";
import { z } from "zod";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';
import { orchestrateTargetedExtraction } from './retrieval/executor';
import { TOOL_NAME } from './constants';
import { ExtractionSummary } from './types';

export const targetedExtractionTool = tool({
  description: 'Extract specific information from URLs identified in research citations. Provide URLs and your extraction objective. Supports live crawling and subpage exploration for comprehensive extraction when needed.',
  
  parameters: z.object({
    urls: z.array(z.string().url())
      .min(1)
      .max(5)
      .describe("URLs to extract deeper information from"),
    
    objective: z.string()
      .describe("What specific information you need from these URLs"),
    
    crawlOptions: z.object({
      subpages: z.number().min(0).max(10).optional()
        .describe("Number of subpages to explore from each URL"),
      subpageTargets: z.array(z.string()).optional()
        .describe("Keywords to target when exploring subpages")
    }).optional()
      .describe("Optional configuration for exploring subpages within the target URLs")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    console.log(`\n🎯 [${TOOL_NAME}] Starting targeted extraction:`);
    console.log(`📍 URLs: ${args.urls.length}`);
    console.log(`🎯 Objective: ${args.objective}`);
    if (args.crawlOptions) {
      console.log(`🕸️ Crawl options:`, args.crawlOptions);
    }
    console.log('');
    
    let error: unknown = null;
    let result: ExtractionSummary | null = null;
    
    try {
      result = await orchestrateTargetedExtraction(args);
      
      console.log(`\n✅ [${TOOL_NAME}] Extraction complete:`);
      console.log(`  ✓ Successful: ${result.successfulExtractions}`);
      console.log(`  ✗ Failed: ${result.failedExtractions}`);
      console.log(`  📊 Total findings: ${result.results.reduce((acc, r) => acc + (r.extractedData?.findings.length || 0), 0)}\n`);
      
    } catch (e) {
      error = e;
      console.error(`\n❌ [${TOOL_NAME}] Extraction failed:`, e);
      throw new Error(`Targeted extraction failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      logger?.logToolCallEnd(TOOL_NAME, result, error);
    }
    
    return result;
  }
});