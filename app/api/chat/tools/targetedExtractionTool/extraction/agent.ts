// app/api/chat/tools/targetedExtractionTool/extraction/agent.ts

import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { getLogger } from '../../../lib/traceLogger';
import { ExtractionAgentInput, ExtractionAgentOutput } from './types';
import { extractionOutputSchema } from './schema';
import { getExtractionPrompt } from './prompt';
import { AGENT_NAME, EXTRACTION_MODEL } from '../constants';

export async function extractFromDocument(
  input: ExtractionAgentInput
): Promise<ExtractionAgentOutput> {
  const logger = getLogger();
  
  logger?.logToolCallStart(AGENT_NAME, {
    url: input.url,
    objective: input.objective,
    contentLength: input.fullText.length
  });

  console.log(`  🔍 Analyzing content (${Math.round(input.fullText.length / 1000)}k chars)...`);

  const prompt = getExtractionPrompt(input);

  let error: unknown = null;
  let result: ExtractionAgentOutput | null = null;

  try {
    const { object: extractedData, usage } = await generateObject({
      model: google(EXTRACTION_MODEL),
      schema: extractionOutputSchema,
      prompt: prompt,
    });

    logger?.logToolInternalStep(AGENT_NAME, 'EXTRACTION_SUCCESS', {
      url: input.url,
      findingsCount: extractedData.findings.length,
      usage
    });

    console.log(`  ✓ Extracted ${extractedData.findings.length} findings`);
    
    result = extractedData;
    return extractedData;

  } catch (e) {
    error = e;
    logger?.logToolInternalStep(AGENT_NAME, 'EXTRACTION_ERROR', {
      url: input.url,
      error: e instanceof Error ? e.message : String(e)
    });
    
    throw e;
  } finally {
    logger?.logToolCallEnd(AGENT_NAME, result, error);
  }
}