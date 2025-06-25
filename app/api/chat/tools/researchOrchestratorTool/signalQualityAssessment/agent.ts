// app/api/chat/tools/researchOrchestratorTool/signalQualityAssessment/agent.ts

import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { SQAInput, SQAOutput } from './types';
import { sqaAssessmentSchema, SqaAssessment } from './schema';
import { getSignalQualityAssessmentPrompt } from './prompt';
import { getLogger } from '../../../lib/traceLogger';

const SQA_AGENT_TOOL_NAME = 'signalQualityAssessmentAgent';
const LLM_MODEL_NAME = "gemini-2.5-flash-lite-preview-06-17";

export async function assessSignalQuality(input: SQAInput): Promise<SQAOutput> {
  const logger = getLogger();
  
  logger?.logToolCallStart(SQA_AGENT_TOOL_NAME, {
    url: input.url,
    focusedObjective: input.focusedObjective,
    title: input.title
  });
  console.log(`[${SQA_AGENT_TOOL_NAME}] Assessing URL: ${input.url} for objective: ${input.focusedObjective}`);
  
  const prompt = getSignalQualityAssessmentPrompt(input);
  logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'PROMPT_GENERATED', {});
  
  let assessmentResult: SqaAssessment | null = null;
  let llmError: unknown = null;
  
  try {
    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'LLM_CALL_START', {
      model: LLM_MODEL_NAME,
      fullTextLength: input.fullText.length
    });
    console.log(`[${SQA_AGENT_TOOL_NAME}] Calling LLM (${LLM_MODEL_NAME}) for URL: ${input.url} with ${input.fullText.length} characters of text`);
  
    const { object: assessmentData, usage } = await generateObject({
      model: google(LLM_MODEL_NAME),
      schema: sqaAssessmentSchema,
      prompt: prompt,
    });
    assessmentResult = assessmentData as SqaAssessment;
  
    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'LLM_CALL_SUCCESS', {
      assessment: assessmentResult,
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
    throw new Error(`[${SQA_AGENT_TOOL_NAME}] SQA LLM assessment failed for URL ${input.url}: ${error instanceof Error ? error.message : String(error)}`);
  }
  
  if (!assessmentResult) {
    const criticalErrorMsg = `[${SQA_AGENT_TOOL_NAME}] Assessment result is null after LLM call for URL: ${input.url} - this should not happen.`;
    logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'CRITICAL_ERROR_NULL_ASSESSMENT', {
        message: criticalErrorMsg,
        url: input.url
    });
    console.error(criticalErrorMsg);
    throw new Error(criticalErrorMsg);
  }
  
  const finalOutput: SQAOutput = {
    url: input.url,
    title: input.title,
    isHighSignal: assessmentResult.isHighSignal,
    rationale: assessmentResult.rationale,
    focusedObjective: input.focusedObjective,
    publishedDate: input.publishedDate,
    fullText: input.fullText // Pass through for downstream processing
  };
  
  logger?.logToolInternalStep(SQA_AGENT_TOOL_NAME, 'FINAL_OUTPUT_CONSTRUCTED', {
    constructedOutput: {
      url: finalOutput.url,
      isHighSignal: finalOutput.isHighSignal,
      rationaleLength: finalOutput.rationale.length
    }
  });
  
  logger?.logToolCallEnd(SQA_AGENT_TOOL_NAME, finalOutput, llmError);
  console.log(`[${SQA_AGENT_TOOL_NAME}] Assessment complete for URL: ${input.url} - ${finalOutput.isHighSignal ? 'HIGH SIGNAL' : 'LOW SIGNAL'}`);
  return finalOutput;
}