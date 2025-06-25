// app/api/chat/tools/researchOrchestratorTool/researchConsolidation/agent.ts

import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { getLogger } from '../../../lib/traceLogger';
import { ResearchConsolidationAgentInput } from './types';
import { consolidatedDocumentSchema, ConsolidatedDocument } from './schema';
import { getResearchConsolidationPrompt } from './prompt';

const TOOL_NAME = 'researchConsolidationAgent';
const LLM_MODEL_NAME = "gemini-2.5-flash-lite-preview-06-17";

/**
 * Consolidates a single analyzed document to its essential contributions.
 * @param input The analyzed document and main research objective.
 * @returns A promise resolving to the consolidated document with essential findings.
 */
export async function consolidateDocument(
  input: ResearchConsolidationAgentInput
): Promise<ConsolidatedDocument> {
  const logger = getLogger();
  const { analyzedDocument, focusedObjective } = input;

  logger?.logToolCallStart(TOOL_NAME, {
    url: analyzedDocument.url,
    focusedObjective: focusedObjective,
    originalFindingsCount: analyzedDocument.findings?.length || 0,
    originalEntitiesCount: analyzedDocument.newlyIdentifiedRelevantEntities?.length || 0
  });

  const prompt = getResearchConsolidationPrompt(input);
  logger?.logToolInternalStep(TOOL_NAME, 'PROMPT_GENERATED', {
    url: analyzedDocument.url
  });

  let llmOutput: ConsolidatedDocument | null = null;
  let llmError: unknown = null;

  try {
    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_START', {
      model: LLM_MODEL_NAME,
      url: analyzedDocument.url
    });
    console.log(`[${TOOL_NAME}] Consolidating document: ${analyzedDocument.url}`);

    const { object: consolidatedResult, usage } = await generateObject({
      model: google(LLM_MODEL_NAME),
      schema: consolidatedDocumentSchema,
      prompt: prompt
    });

    llmOutput = consolidatedResult as ConsolidatedDocument;

    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', {
      url: analyzedDocument.url,
      usage,
      consolidationSummary: {
        essentialFindingsCount: llmOutput.essentialFindings.length,
        primaryContributionLength: llmOutput.primaryContribution.length
      }
    });
    console.log(`[${TOOL_NAME}] Successfully consolidated document: ${analyzedDocument.url}. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);

  } catch (error) {
    llmError = error;
    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', {
      url: analyzedDocument.url,
      error: error instanceof Error ? { 
        message: error.message, 
        name: error.name, 
        stack: error.stack?.substring(0, 300) 
      } : String(error)
    });
    console.error(`[${TOOL_NAME}] Error consolidating document ${analyzedDocument.url}:`, error);
    throw new Error(`[${TOOL_NAME}] Document consolidation failed for URL ${analyzedDocument.url}: ${error instanceof Error ? error.message : String(error)}`);
  }

  logger?.logToolCallEnd(TOOL_NAME, llmOutput, llmError);
  console.log(`[${TOOL_NAME}] Consolidation complete for URL: ${analyzedDocument.url}`);
  
  return llmOutput as ConsolidatedDocument;
}