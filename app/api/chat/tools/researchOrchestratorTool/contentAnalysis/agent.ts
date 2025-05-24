import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { getLogger } from '../../../lib/traceLogger';
import { ContentAnalysisAgentInput, ContentAnalysisAgentOutput, AnalyzedDocument } from './types';
import { contentAnalysisAgentOutputSchema } from './schema';
import { getContentAnalysisPrompt } from './prompt';

const TOOL_NAME = 'contentAnalysisAgent';
const LLM_MODEL_NAME = "gemini-2.0-flash";

/**
 * Analyzes the full text content of a single document against research objectives.
 * @param input Contextual and textual data needed for analysis.
 * @returns A promise resolving to the structured analysis of the document, including contextual pass-throughs.
 */
export async function analyzeDocument(input: ContentAnalysisAgentInput): Promise<AnalyzedDocument> {
  const logger = getLogger();
  const { url, mainResearchObjective, relevantSubAgentObjectives } = input;

  logger?.logToolCallStart(TOOL_NAME, {
    url,
    mainObjective: mainResearchObjective,
    subObjectivesCount: relevantSubAgentObjectives.length,
    documentPublishedDate: input.documentPublishedDate,
    fullTextLength: input.fullText.length,
  });

  const prompt = getContentAnalysisPrompt(input);
  logger?.logToolInternalStep(TOOL_NAME, 'PROMPT_GENERATED', {
    url,
  });

  let llmOutput: ContentAnalysisAgentOutput | null = null;
  let llmError: unknown = null;

  try {
    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_START', {
      model: LLM_MODEL_NAME,
      url,
    });
    console.log(`[${TOOL_NAME}] Calling LLM (${LLM_MODEL_NAME}) for URL: ${url}`);

    const { object: rawAnalysisResult, usage } = await generateObject({
      model: google(LLM_MODEL_NAME),
      schema: contentAnalysisAgentOutputSchema,
      prompt: prompt,
    });

    llmOutput = rawAnalysisResult as ContentAnalysisAgentOutput;

    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', {
      url,
      usage,
      // Log a summary of the assessment to avoid overly verbose logs with full findings
      assessmentSummary: {
        findingsCount: llmOutput.findings?.length || 0,
        newEntitiesCount: llmOutput.newlyIdentifiedRelevantEntities?.length || 0,
        summaryLength: llmOutput.summaryOfAnalysis.length,
      },
    });
    console.log(`[${TOOL_NAME}] LLM assessment received for URL: ${url}. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);

  } catch (error) {
    llmError = error;
    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', {
      url,
      error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0, 300) } : String(error),
    });
    console.error(`[${TOOL_NAME}] LLM call failed for URL ${url}:`, error);
    // Re-throw to be caught by the orchestrator, which will mark this item as failed
    throw new Error(`[${TOOL_NAME}] Content analysis LLM failed for URL ${url}: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Construct the final AnalyzedDocument object
  const finalAnalyzedDocument: AnalyzedDocument = {
    ...llmOutput, // Spread the LLM output (findings, newEntities, summaryOfAnalysis)
    url: input.url,
    relevantSubAgentObjectives: input.relevantSubAgentObjectives,
    mainResearchObjective: input.mainResearchObjective,
    documentPublishedDate: input.documentPublishedDate,
  };

  // Log the end of the tool call with the richer AnalyzedDocument object
  logger?.logToolCallEnd(TOOL_NAME, finalAnalyzedDocument, llmError);
  console.log(`[${TOOL_NAME}] Analysis complete for URL: ${url}`);
  return finalAnalyzedDocument;
} 