// app/api/chat/tools/shared/resultRelevanceAgent/evaluateResults.ts

import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { generateObject } from "ai";
import { ProcessedSearchResult } from "../types"; // Adjusted path
import { resultRelevanceSchema } from "./resultRelevance-schema";
import { getResultRelevancePrompt } from "./resultRelevance-prompt";

// Define a type for the model provider instances
type ModelProvider = ReturnType<typeof openai> | ReturnType<typeof anthropic> | ReturnType<typeof google>;

// Define a mapping from provider name to provider function
const providerMap: Record<string, ModelProvider> = {
    openai: openai("gpt-4o-mini"),
    anthropic: anthropic("claude-3-haiku-20240307"), // Updated model name if needed
    google: google("models/gemini-1.5-flash-latest") // Updated model name if needed
};

const providerNames = Object.keys(providerMap);

/**
 * Evaluates a single search result for relevance using a specific provider.
 */
async function evaluateSingleResult(
    result: ProcessedSearchResult,
    question: string,
    context: string,
    providerName: string
): Promise<{ isRelevant: boolean; reasoning: string }> {
    const provider = providerMap[providerName];
    if (!provider) {
        throw new Error(`Unknown provider name: ${providerName}`);
    }

    try {
        const response = await generateObject({
            model: provider,
            schema: resultRelevanceSchema,
            prompt: getResultRelevancePrompt(result, question, context),
            temperature: 0.1 // Lower temperature for more deterministic evaluation
        });
        // Validate response structure before returning
        const evaluation = response.object as { isRelevant: boolean; reasoning: string };
        if (typeof evaluation.isRelevant !== 'boolean' || typeof evaluation.reasoning !== 'string') {
            console.warn(`Invalid evaluation structure from ${providerName} for URL ${result.url}`);
            return { isRelevant: false, reasoning: 'Invalid structure from evaluation model.' };
        }
        return evaluation;
    } catch (error) {
        console.error(`Error evaluating result with ${providerName} for URL ${result.url}:`, error);
        // Return non-relevant on error to avoid including potentially bad results
        return { isRelevant: false, reasoning: `Evaluation failed with ${providerName}.` };
    }
}

/**
 * Evaluates search results for relevance using rotating providers with rate limiting.
 */
export const evaluateResultsRelevance = async (
  searchResults: ProcessedSearchResult[],
  originalQuestion: string,
  context: string
): Promise<ProcessedSearchResult[]> => {
  if (!searchResults || searchResults.length === 0) return [];
  
  console.log(`Starting relevance evaluation for ${searchResults.length} results...`);

  // Use a Map to track last usage time per provider
  const lastUsed = new Map<string, number>();
  providerNames.forEach(name => lastUsed.set(name, 0));
  const MIN_DELAY = 200; // ms - Increased delay slightly
  
  // Evaluate each result with a provider in a round-robin fashion
  const evaluationPromises = searchResults.map(async (result, index) => {
    const providerIndex = index % providerNames.length;
    const providerName = providerNames[providerIndex];
    
    // Apply rate limiting per provider
    const now = Date.now();
    const timeSinceLastCall = now - (lastUsed.get(providerName) ?? 0);
    if (timeSinceLastCall < MIN_DELAY) {
        const delay = MIN_DELAY - timeSinceLastCall;
      // console.log(`Rate limiting ${providerName}, waiting ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    lastUsed.set(providerName, Date.now()); // Update last used time immediately
    
    // console.log(` - Evaluating result ${index + 1}/${searchResults.length} using ${providerName}...`);
    const evaluation = await evaluateSingleResult(result, originalQuestion, context, providerName);
    // console.log(`   - Result ${index + 1}: Relevant = ${evaluation.isRelevant}, Reason: ${evaluation.reasoning}`);
    return { result, isRelevant: evaluation.isRelevant };
  });
  
  // Process all evaluations and filter relevant results
  const evaluations = await Promise.all(evaluationPromises);
  const relevantResults = evaluations
    .filter(evaluation => evaluation.isRelevant)
    .map(evaluation => evaluation.result);
  
  console.log(`Relevance evaluation complete. Filtered ${searchResults.length} results down to ${relevantResults.length} relevant results.`);
  return relevantResults;
}; 