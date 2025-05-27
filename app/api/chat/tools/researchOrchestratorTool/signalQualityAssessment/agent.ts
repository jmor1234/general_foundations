// app/api/chat/tools/researchOrchestratorTool/signalQualityAssessment/agent.ts

import { generateObject } from 'ai';

import { google } from '@ai-sdk/google';

import { SQAInputForSingleUrl, SQAOutputItem } from './types';

import { coreSqaAssessmentSchema, CoreSqaAssessment } from './schema';

import { getSignalQualityAssessmentPrompt } from './prompt';

import { getLogger } from '../../../lib/traceLogger';

  

const SQA_AGENT_TOOL_NAME = 'signalQualityAssessmentAgent';

const LLM_MODEL_NAME = "gemini-2.0-flash";

  

export async function assessSignalQualityForUrl(input: SQAInputForSingleUrl): Promise<SQAOutputItem> {

  const logger = getLogger();

  

  logger?.logToolCallStart(SQA_AGENT_TOOL_NAME, {

    url: input.url,

    researchObjective: input.researchObjective,

    originalExaQuery: input.exaQuery

  });

  console.log(`[${SQA_AGENT_TOOL_NAME}] Assessing URL: ${input.url} for objective: ${input.researchObjective}`);

  

  const prompt = getSignalQualityAssessmentPrompt(input);

  logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'PROMPT_GENERATED', {});

  

  let coreAssessmentResult: CoreSqaAssessment | null = null;

  let llmError: unknown = null;

  

  try {

    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'LLM_CALL_START', {

      model: LLM_MODEL_NAME

    });

    console.log(`[${SQA_AGENT_TOOL_NAME}] Calling LLM (${LLM_MODEL_NAME}) for URL: ${input.url}`);

  

    const { object: assessmentData, usage } = await generateObject({

      model: google("gemini-2.0-flash"),

      schema: coreSqaAssessmentSchema,

      prompt: prompt,

      // TODO: Consider adding maxRetries or other relevant LLM settings if needed based on testing

    });

    coreAssessmentResult = assessmentData as CoreSqaAssessment;

  

    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'LLM_CALL_SUCCESS', {

      assessment: coreAssessmentResult,

      usage,

      url: input.url

    });

    console.log(`[${SQA_AGENT_TOOL_NAME}] LLM assessment received for URL: ${input.url}. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);

  

  } catch (error) {

    llmError = error;

    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'LLM_CALL_ERROR', {

      error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack } : String(error),

      url: input.url

    });

    console.error(`[${SQA_AGENT_TOOL_NAME}] LLM call failed for URL: ${input.url}`, error);

    // Propagate error to be handled by the orchestrator

    throw new Error(`[${SQA_AGENT_TOOL_NAME}] SQA LLM assessment failed for URL ${input.url}: ${error instanceof Error ? error.message : String(error)}`);

  }

  

  // Safeguard, though the catch block should handle LLM failures

  if (!coreAssessmentResult) {

    const criticalErrorMsg = `[${SQA_AGENT_TOOL_NAME}] Core assessment result is null after LLM call for URL: ${input.url} - this should not happen.`;

    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'CRITICAL_ERROR_NULL_ASSESSMENT', {

        message: criticalErrorMsg,

        url: input.url

    });

    console.error(criticalErrorMsg);

    throw new Error(criticalErrorMsg);

  }

  

  const finalOutputItem: SQAOutputItem = {

    url: input.url,

    isHighSignal: coreAssessmentResult.isHighSignal,

    influentialSnippets: coreAssessmentResult.influentialSnippets,

    rationale: coreAssessmentResult.rationale,

    researchObjective: input.researchObjective,

    originalExaQuery: input.exaQuery, // Corrected to use input.exaQuery

    exaScore: input.exaScore,

    publishedDate: input.publishedDate,

  };

  

  logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'FINAL_OUTPUT_CONSTRUCTED', {

    constructedOutput: finalOutputItem,

    url: input.url

  });

  

  logger?.logToolCallEnd(SQA_AGENT_TOOL_NAME, finalOutputItem, llmError);

  console.log(`[${SQA_AGENT_TOOL_NAME}] Assessment complete for URL: ${input.url}`);

  return finalOutputItem;

}

