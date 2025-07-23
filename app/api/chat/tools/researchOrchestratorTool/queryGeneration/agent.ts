// app/api/chat/tools/researchOrchestratorTool/queryGeneration/agent.ts

import { generateObject } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { QueryGenerationPromptInput } from "./types";
import { queryGenerationOutputSchema, QueryGenerationOutput } from "./schema";
import { getQueryGenerationPrompt } from "./prompt";

// Import logger utility
import { getLogger } from '../../../lib/traceLogger';

const TOOL_NAME = 'queryGenerationTool';

/**
 * Generates optimized Exa API queries for a specific research objective
 */
export async function generateQueriesForObjective(
  input: QueryGenerationPromptInput
): Promise<QueryGenerationOutput> {
  const logger = getLogger();
  // Log a reduced set of input arguments for conciseness
  logger?.logToolCallStart(TOOL_NAME, { 
    focusedObjective: input.focusedObjective, 
    currentDate: input.currentDate 
    // Other detailed fields from 'input' are available in earlier ResearchPlan logs
  });
  
  let error: unknown = null;
  let queryResult: QueryGenerationOutput | null = null;
  
  try {
    // Get current date for temporal context if not provided
    const currentDate = input.currentDate || new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    
    // Add current date if not provided
    const inputWithDefaults: QueryGenerationPromptInput = {
      ...input,
      currentDate
    };
    
    console.log(`
### Executing ${TOOL_NAME} ###
Focused Objective: ${input.focusedObjective}
Focus Areas: ${input.focusAreas.length} areas defined
`);

    // Generate queries using the provided prompting
    const { object: result, usage } = await generateObject({
      model: anthropic("claude-sonnet-4-20250514"),
      schema: queryGenerationOutputSchema,
      prompt: getQueryGenerationPrompt(inputWithDefaults),
    });
    
    queryResult = result as QueryGenerationOutput;
    
    logger?.logToolInternalStep(TOOL_NAME, 'GENERATE_QUERIES', {
      rationale: queryResult.queryStrategyRationale,
      keywordQueryCount: queryResult.keywordQueries.length,
      neuralQueryCount: queryResult.neuralQueries.length,
      usage
    });
    
    console.log(`   [${TOOL_NAME}] Successfully generated queries. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);
    console.log(`   - Keyword Queries: ${queryResult.keywordQueries.length}`);
    console.log(`   - Neural Queries: ${queryResult.neuralQueries.length}`);
    
    // Log all generated queries
    if (queryResult.keywordQueries.length > 0) {
      console.log(`   - Keyword Queries:`);
      queryResult.keywordQueries.forEach((query, index) => {
        console.log(`     ${index + 1}. "${query}"`);
      });
    }
    if (queryResult.neuralQueries.length > 0) {
      console.log(`   - Neural Queries:`);
      queryResult.neuralQueries.forEach((query, index) => {
        console.log(`     ${index + 1}. "${query}"`);
      });
    }
    
  } catch (e) {
    error = e;
    console.error(`[${TOOL_NAME}] Error during execution:`, e);
    throw new Error(`Query generation failed: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    logger?.logToolCallEnd(TOOL_NAME, queryResult, error);
  }

  console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
  return queryResult as QueryGenerationOutput;
}
