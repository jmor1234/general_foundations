/* eslint-disable @typescript-eslint/no-explicit-any */

import { generateObject, generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { ResearchContext } from '../types/researchTypes';
import { searchResultEvaluationPrompt, searchReassessmentPrompt } from '../prompts/evaluation';
import { cumulativeKnowledgePrompt, missingInformationPrompt } from '../prompts/summary';

/**
 * Evaluates search results to determine if additional searches are needed
 */
export async function evaluateSearchResults(context: ResearchContext): Promise<ResearchContext> {
  console.log(`\n🔍 Evaluating search results for round ${context.currentSearchRound}...`);
  
  // Generate a brief overview of each search for the model to evaluate
  const searchResultsSummary = context.searchResults.map((searchResult, index) => {
    const query = context.searchQueries[index]?.query || searchResult.query;
    let summary = `Search "${query}":`;
    
    if (!searchResult.results || !searchResult.results.results || searchResult.results.results.length === 0) {
      return `${summary} No results found`;
    }
    
    const resultCount = searchResult.results.results.length;
    summary += `\n- Found ${resultCount} results`;
    
    // Add some example titles
    const titles = searchResult.results.results.slice(0, 3).map((r: any) => r.title).filter(Boolean);
    if (titles.length > 0) {
      summary += `\n- Example results: ${titles.join(', ')}`;
    }
    
    // Add some example highlights
    const highlights = searchResult.results.results
      .slice(0, 2)
      .flatMap((r: any) => r.highlights?.slice(0, 1) || [])
      .filter(Boolean);
      
    if (highlights.length > 0) {
      summary += `\n- Key information: ${highlights.join(' | ')}`;
    }
    
    return summary;
  }).join('\n\n');
  
  // Create summary of previously discovered information
  const previousKnowledgeSummary = context.searchRounds.length > 0
    ? `Information Already Discovered:
${context.searchRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Queries: ${round.queries.map(q => q.query).join(', ')}
  Content: ${round.contentSummary || round.reasoning}`
).join('\n\n')}`
    : '';
  
  // Use LLM to evaluate the search results
  const { object: evaluation } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      searchResultsQuality: z.enum(['high', 'medium', 'low']),
      missingInformation: z.string(),
      additionalSearchNeeded: z.boolean(),
      additionalSearchReasoning: z.string(),
      recommendedSearchCount: z.number().min(1).max(4).optional(),
    }),
    prompt: searchResultEvaluationPrompt(
      context,
      searchResultsSummary,
      previousKnowledgeSummary
    ),
  });

  // Update the current search round's reasoning if it exists
  if (context.searchRounds.length > 0) {
    const lastRoundIndex = context.searchRounds.length - 1;
    context.searchRounds[lastRoundIndex].reasoning = evaluation.additionalSearchReasoning;
  }
  
  // Update the context with the evaluation results
  context.additionalSearchNeeded = evaluation.additionalSearchNeeded;
  context.additionalSearchReasoning = evaluation.additionalSearchReasoning;
  context.recommendedSearchCount = evaluation.recommendedSearchCount;
  
  console.log(`\n📊 Search results evaluation:`);
  console.log(`   Quality: ${evaluation.searchResultsQuality.toUpperCase()}`);
  console.log(`   Missing information: ${evaluation.missingInformation}`);
  console.log(`   Additional search needed: ${evaluation.additionalSearchNeeded ? "YES" : "NO"}`);
  console.log(`   Reasoning: ${evaluation.additionalSearchReasoning}`);
  
  if (evaluation.additionalSearchNeeded && evaluation.recommendedSearchCount) {
    console.log(`   Recommended additional searches: ${evaluation.recommendedSearchCount}`);
  }
  
  return context;
}

/**
 * Reassesses search needs after multiple rounds to check for diminishing returns
 */
export async function reassessSearchNeeds(context: ResearchContext): Promise<ResearchContext> {
  console.log(`\n🔍 Reassessing search needs after round ${context.currentSearchRound}...`);
  
  // Create a cumulative knowledge representation
  let cumulativeKnowledge: string;
  try {
    console.log(`🧠 Creating cumulative knowledge representation...`);
    
    // Get all content summaries
    const allContentSummaries = context.searchRounds
      .map(round => round.contentSummary || "")
      .filter(Boolean)
      .join("\n\n");
    
    // Create a cohesive representation of everything we know so far
    const { text: knowledgeRepresentation } = await generateText({
      model: anthropic("claude-3-5-haiku-latest"),
      prompt: cumulativeKnowledgePrompt(context, allContentSummaries),
    });
    
    cumulativeKnowledge = knowledgeRepresentation;
  } catch (error) {
    console.error("Error creating knowledge representation:", error);
    
    // Fallback to raw summaries if knowledge representation fails
    cumulativeKnowledge = "Error creating knowledge representation. Raw content from rounds:\n\n" + 
      context.searchRounds
        .map((round, i) => `Round ${i+1}: ${round.contentSummary || "No content summary"}`)
        .join("\n\n");
  }
  
  // Use LLM to evaluate if more searches are needed
  const { object: evaluation } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      informationCompleteness: z.enum(['complete', 'partial', 'insufficient']),
      missingInformation: z.string(),
      keyInformationFound: z.string(),
      infoRedundancyLevel: z.enum(['low', 'medium', 'high']),
      diminishingReturns: z.boolean(),
      additionalSearchNeeded: z.boolean(),
      additionalSearchReasoning: z.string(),
      recommendedSearchCount: z.number().min(1).max(3).optional(),
    }),
    prompt: searchReassessmentPrompt(context, cumulativeKnowledge),
  });
  
  // Set the context values from the evaluation
  context.additionalSearchNeeded = evaluation.additionalSearchNeeded;
  context.additionalSearchReasoning = evaluation.additionalSearchReasoning;
  context.recommendedSearchCount = evaluation.recommendedSearchCount;
  
  // Override additionalSearchNeeded if diminishing returns and high redundancy
  if (evaluation.diminishingReturns && evaluation.infoRedundancyLevel === 'high') {
    if (evaluation.additionalSearchNeeded) {
      console.log(`\n⚠️ Overriding search decision: High redundancy and diminishing returns detected`);
      context.additionalSearchNeeded = false;
      context.additionalSearchReasoning = "Search terminated due to high redundancy and diminishing returns: " + 
        evaluation.additionalSearchReasoning;
    }
  }
  
  console.log(`\n📊 Search needs reassessment:`);
  console.log(`   Completeness: ${evaluation.informationCompleteness.toUpperCase()}`);
  console.log(`   Key information found: ${evaluation.keyInformationFound}`);
  console.log(`   Missing information: ${evaluation.missingInformation}`);
  console.log(`   Info redundancy level: ${evaluation.infoRedundancyLevel.toUpperCase()}`);
  console.log(`   Diminishing returns: ${evaluation.diminishingReturns ? "YES" : "NO"}`);
  console.log(`   Additional search needed: ${context.additionalSearchNeeded ? "YES" : "NO"}`);
  console.log(`   Reasoning: ${context.additionalSearchReasoning}`);
  
  if (context.additionalSearchNeeded && context.recommendedSearchCount) {
    console.log(`   Recommended additional searches: ${context.recommendedSearchCount}`);
  }
  
  return context;
}

/**
 * Determines how many additional searches to perform
 */
export async function determineAdditionalSearchCount(context: ResearchContext): Promise<number> {
  if (context.recommendedSearchCount) {
    return context.recommendedSearchCount;
  }
  
  // Default to 2 searches if not specified
  return 2;
}

/**
 * Creates a focused summary of information still missing
 */
export async function createMissingInformationSummary(additionalSearchReasoning: string): Promise<string> {
  try {
    console.log(`🧠 Creating focused summary of information gaps...`);
    
    // Generate a more structured analysis of what's missing
    const { text: gapsAnalysis } = await generateText({
      model: anthropic("claude-3-5-haiku-latest"),
      prompt: missingInformationPrompt(additionalSearchReasoning),
    });
    
    return gapsAnalysis;
  } catch (error) {
    console.error("Error creating missing information summary:", error);
    return additionalSearchReasoning;
  }
} 