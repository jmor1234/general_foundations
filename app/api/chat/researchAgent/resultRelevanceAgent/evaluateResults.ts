// app/api/chat/researchAgent/resultRelevanceAgent/evaluateResults.ts

import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { generateObject } from "ai";
import { ProcessedSearchResult } from "../types";
import { resultRelevanceSchema } from "./resultRelevance-schema";
import { getResultRelevancePrompt } from "./resultRelevance-prompt";

// Type for provider function
type ProviderFunction = (result: ProcessedSearchResult, question: string, context: string) => Promise<{isRelevant: boolean, reasoning: string}>;

/**
 * Provider functions for each model
 */
const providers: ProviderFunction[] = [
  // OpenAI provider
  async (result, question, context) => {
    const response = await generateObject({
      model: openai("gpt-4o-mini"),
      schema: resultRelevanceSchema,
      prompt: getResultRelevancePrompt(result, question, context)
    });
    return response.object as {isRelevant: boolean, reasoning: string};
  },
  
  // Anthropic provider
  async (result, question, context) => {
    const response = await generateObject({
      model: anthropic("claude-3-5-haiku-latest"),
      schema: resultRelevanceSchema,
      prompt: getResultRelevancePrompt(result, question, context)
    });
    return response.object as {isRelevant: boolean, reasoning: string};
  },
  
  // Google provider
  async (result, question, context) => {
    const response = await generateObject({
      model: google("gemini-2.0-flash-001"),
      schema: resultRelevanceSchema,
      prompt: getResultRelevancePrompt(result, question, context)
    });
    return response.object as {isRelevant: boolean, reasoning: string};
  }
];

/**
 * Evaluates search results for relevance using rotating providers
 */
export const evaluateResultsRelevance = async (
  searchResults: ProcessedSearchResult[],
  originalQuestion: string,
  context: string
): Promise<ProcessedSearchResult[]> => {
  if (!searchResults.length) return [];
  
  // Last time a provider was used (for rate limiting)
  const lastUsed = [0, 0, 0];
  const MIN_DELAY = 100; // ms
  
  // Evaluate each result with a provider
  const evaluationPromises = searchResults.map(async (result, index) => {
    const providerIndex = index % providers.length;
    
    // Apply rate limiting
    const now = Date.now();
    const timeSinceLastCall = now - lastUsed[providerIndex];
    if (timeSinceLastCall < MIN_DELAY) {
      await new Promise(resolve => setTimeout(resolve, MIN_DELAY - timeSinceLastCall));
    }
    lastUsed[providerIndex] = Date.now();
    
    try {
      const evaluation = await providers[providerIndex](result, originalQuestion, context);
      return { result, isRelevant: evaluation.isRelevant };
    } catch (error) {
      console.error(`Error evaluating result ${index}:`, error);
      return { result, isRelevant: false }; // Skip on error
    }
  });
  
  // Process all evaluations and filter relevant results
  const evaluations = await Promise.all(evaluationPromises);
  const relevantResults = evaluations
    .filter(evaluation => evaluation.isRelevant)
    .map(evaluation => evaluation.result);
  
  console.log(`Filtered ${searchResults.length} results to ${relevantResults.length} relevant results`);
  return relevantResults;
}; 