// app/api/chat/tools/researchOrchestratorTool/queryGeneration/agent.ts

import { generateObject } from "ai";
import { google } from "@ai-sdk/google";  // Using the same model as the research strategy tool

import { QueryGenerationPromptInput } from "./types";
import { queryGenerationOutputSchema, QueryGenerationOutput } from "./schema";
import { getQueryGenerationPrompt } from "./prompt";

// Import logger utility
import { getLogger } from '../../../lib/traceLogger';

const TOOL_NAME = 'queryGenerationTool';

/**
 * Generates optimized Exa API queries for a specific sub-agent's research task
 */
export async function generateQueriesForSubAgent(
  input: QueryGenerationPromptInput
): Promise<QueryGenerationOutput> {
  const logger = getLogger();
  // Log a reduced set of input arguments for conciseness
  logger?.logToolCallStart(TOOL_NAME, { 
    subAgentObjective: input.subAgentObjective, 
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
    
    // Ensure research type has a default if not provided
    const inputWithDefaults: QueryGenerationPromptInput = {
      ...input,
      currentDate,
      overallResearchType: input.overallResearchType || 'depth-first'
    };
    
    console.log(`
### Executing ${TOOL_NAME} ###
Sub-agent Objective: ${input.subAgentObjective}
Focus Areas: ${input.subAgentFocusAreas.length} areas defined
Research Type: ${inputWithDefaults.overallResearchType}
`);

    // Generate queries using the provided prompting
    const { object: result, usage } = await generateObject({
      model: google("gemini-2.5-flash-preview-05-20"),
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
    
    // Log a few sample queries for debugging
    if (queryResult.keywordQueries.length > 0) {
      console.log(`   - Sample Keyword Query: "${queryResult.keywordQueries[0]}"`);
    }
    if (queryResult.neuralQueries.length > 0) {
      console.log(`   - Sample Neural Query: "${queryResult.neuralQueries[0]}"`);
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
