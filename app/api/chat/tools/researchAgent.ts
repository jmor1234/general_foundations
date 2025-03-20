// app/api/chat/tools/researchAgent.ts
import { tool } from 'ai';
import { generateObject, generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { 
  ResearchContext, 
  ResearchResult,
  ClarificationResult, 
  CompletedResult, 
  ErrorResult,
  SearchResult,
  ResultItem,
  clarificationSchema,
  searchQuerySchema,
  evaluationSchema
} from './types';
import { 
  performParallelSearches 
} from './searchService';
import {
  log,
  logPhaseSeparator,
  logSubPhase,
  logResearchStart,
  logResearchComplete
} from './logging';

// Default model
const defaultModel = openai("gpt-4o");

/**
 * Utility for LLM calls with error handling
 */
async function llmCall<T>(prompt: string, schema: z.ZodType<T> | "text", options: {model?: typeof defaultModel} = {}) {
  try {
    if (schema === "text") {
      const { text } = await generateText({
        model: options.model || defaultModel,
        prompt
      });
      return text as unknown as T;
    } else {
      const { object } = await generateObject({
        model: options.model || defaultModel,
        schema,
        prompt
      });
      return object as T;
    }
  } catch (error) {
    console.error("LLM call failed:", error);
    
    // Return safe defaults that allow continuing
    if (schema === "text") return "Error generating text." as unknown as T;
    
    // Create empty object with properties from schema
    const safeDefault: Record<string, unknown> = {};
    if ('shape' in schema && schema.shape) {
      Object.keys(schema.shape).forEach(key => {
        if (key === 'needsClarification' || key === 'needsMoreSearches') {
          safeDefault[key] = false;
        } else if (key === 'questions') {
          safeDefault[key] = [];
        } else if (key === 'currentKnowledge' || key === 'missingInformation' || key === 'reasoning') {
          safeDefault[key] = "Unable to generate content.";
        } else if (key === 'queries') {
          safeDefault[key] = [];
        }
      });
    }
    return safeDefault as T;
  }
}

/**
 * Initialize or restore research context
 */
function initializeContext(params: Record<string, unknown>): ResearchContext {
  if (params.previousResearchState && typeof params.previousResearchState === 'string') {
    try {
      return JSON.parse(params.previousResearchState);
    } catch (error) {
      log("ERROR", "Failed to restore context, creating new one", { error: (error as Error).message });
    }
  }
  
  return {
    question: params.currentIntent as string,
    conversationContext: params.conversationContext as string,
    needsClarification: false,
    clarificationQuestions: [],
    clarificationResponses: (params.clarificationResponses as string[]) || [],
    searchRound: 1,
    searches: [],
    currentKnowledge: "",
    missingInformation: "",
    needsMoreSearches: true
  };
}

/**
 * Check if we should handle clarification
 */
function shouldHandleClarification(ctx: ResearchContext, params: Record<string, unknown>): boolean {
  // If we've received clarification responses, always process them
  if (params.clarificationResponses && Array.isArray(params.clarificationResponses) && params.clarificationResponses.length > 0) {
    return true;
  }
  
  // Otherwise, check if we need to assess clarification need
  return ctx.needsClarification === false && ctx.clarificationQuestions.length === 0;
}

/**
 * Check if we should continue searching
 */
function shouldContinueSearching(ctx: ResearchContext): boolean {
  // Stop if we've reached our max rounds
  if (ctx.searchRound > 3) {
    return false;
  }
  
  return ctx.needsMoreSearches;
}

/**
 * Create clarification response to send back to the user
 */
function createClarificationResponse(ctx: ResearchContext): ClarificationResult {
  return {
    status: 'needs_clarification',
    questions: ctx.clarificationQuestions,
    researchState: JSON.stringify(ctx)
  };
}

/**
 * Create completed response with final research results
 */
function createCompletedResponse(ctx: ResearchContext): CompletedResult {
  return {
    status: 'complete',
    searchRounds: ctx.searches.map((search) => ({
      queries: [{ query: search.query, type: search.type }],
      resultCount: search.results.results?.length || 0
    })),
    researchSummary: ctx.finalSummary || "No research summary generated.",
    clarificationExchange: ctx.clarificationResponses.length > 0 ? {
      questions: ctx.clarificationQuestions,
      responses: ctx.clarificationResponses
    } : null
  };
}

/**
 * Create error response
 */
function createErrorResponse(error: Error): ErrorResult {
  return {
    status: 'error',
    error: `Research error: ${error.message}`
  };
}

/**
 * Process clarification flow
 */
async function processClarification(ctx: ResearchContext): Promise<ResearchResult | null> {
  logPhaseSeparator("Clarification");
  log("INFO", "Processing clarification phase");
  
  // If we have responses, process them
  if (ctx.clarificationResponses.length > 0) {
    logSubPhase("Processing User Responses");
    log("INFO", "Processing clarification responses", { responses: ctx.clarificationResponses });
    
    // Update the context with the responses
    ctx.needsClarification = false;
    
    return null; // Continue to search phase
  }
  
  // Determine if we need clarification
  logSubPhase("Assessing Clarification Need");
  await assessClarificationNeeded(ctx);
  
  if (ctx.needsClarification) {
    log("INFO", "Clarification needed, returning questions", { questions: ctx.clarificationQuestions });
    return createClarificationResponse(ctx);
  }
  
  log("INFO", "No clarification needed, proceeding to search");
  return null; // Continue to search phase
}

/**
 * Assess if clarification is needed
 */
async function assessClarificationNeeded(ctx: ResearchContext): Promise<void> {
  log("INFO", "Assessing if clarification is needed");
  
  const response = await llmCall(
    buildClarificationPrompt(ctx),
    clarificationSchema
  );
  
  ctx.needsClarification = response.needsClarification;
  ctx.clarificationQuestions = response.questions || [];
  
  log("INFO", "Clarification assessment complete", { 
    needsClarification: ctx.needsClarification,
    questionCount: ctx.clarificationQuestions.length
  });
}

/**
 * Generate search queries
 */
async function generateSearchQueries(ctx: ResearchContext): Promise<Array<{
  query: string;
  type: 'neural' | 'keyword' | 'auto';
  dateRange?: { start?: string, end?: string };
}>> {
  log("INFO", `Generating ${ctx.searchRound === 1 ? 'initial' : 'follow-up'} search queries`);
  
  const response = await llmCall(
    buildSearchQueryPrompt(ctx),
    searchQuerySchema
  );
  
  const queries = response.queries || [];
  
  log("INFO", "Generated search queries", { 
    count: queries.length,
    queries: queries.map((q) => q.query)
  });
  
  return queries;
}

/**
 * Filter search results for relevance
 */
async function filterSearchResults(ctx: ResearchContext, results: SearchResult[]): Promise<ResultItem[][]> {
  // Simple implementation - in a real system, this could use a smaller model
  // to evaluate each result for relevance
  
  const filteredResults = results.map((result, index) => {
    if (!result.results || !Array.isArray(result.results)) {
      log("INFO", `No results to filter for query ${index + 1}`, {
        query: ctx.searches.length > 0 ? ctx.searches[ctx.searches.length - 1]?.query : "Unknown query"
      });
      return [];
    }
    
    // Log autoprompt info
    if (result.autopromptString) {
      log("INFO", `Autoprompt for query ${index + 1}`, {
        query: ctx.searches.length > 0 ? ctx.searches[ctx.searches.length - 1]?.query : "Unknown query",
        autoprompt: result.autopromptString
      });
    }
    
    // Log original results count
    const originalCount = result.results.length;
    
    // Filter results
    const filtered = result.results.filter((item: ResultItem) => 
      item && item.title && item.url && (item.highlights && item.highlights.length > 0 || item.summary)
    );
    
    // Log filtering decisions with more details
    log("INFO", `Filtered results for query ${index + 1}`, {
      original: originalCount,
      filtered: filtered.length,
      removed: originalCount - filtered.length
    }, {
      keptTitles: filtered.map(item => item.title).slice(0, 3),
      removedTitles: result.results
        .filter(item => !filtered.includes(item))
        .map(item => item.title || "No title")
        .slice(0, 3)
    });
    
    return filtered;
  });
  
  return filteredResults;
}

/**
 * Execute a complete search round
 */
async function executeSearchRound(ctx: ResearchContext): Promise<void> {
  logPhaseSeparator("Search");
  log("SEARCH", `Executing search round ${ctx.searchRound}`);
  
  // Generate search queries
  logSubPhase("Query Generation");
  const queryCount = ctx.searchRound === 1 ? 3 : 2;
  const queries = await generateSearchQueries(ctx);
  
  // Limit queries to the desired count
  const limitedQueries = queries.slice(0, queryCount);
  
  // Log detailed query information
  log("INFO", "Search queries with reasoning", {
    count: limitedQueries.length,
    queries: limitedQueries.map(q => q.query)
  }, {
    fullQueries: limitedQueries.map((q, i) => ({
      number: i + 1,
      query: q.query,
      type: q.type,
      dateRange: q.dateRange || "None",
      reasoning: "No reasoning provided"
    }))
  });
  
  // Execute searches with staggered timing
  logSubPhase("Search Execution");
  log("SEARCH", "Executing searches", { queries: limitedQueries.map(q => q.query) });
  const results = await performParallelSearches(limitedQueries);
  
  // Log detailed results before filtering
  results.forEach((result, i) => {
    const resultCount = result.results?.length || 0;
    log("SEARCH", `Search results for query ${i + 1}: "${limitedQueries[i].query}"`, {
      count: resultCount,
      hasAutoprompt: !!result.autopromptString
    }, {
      autoprompt: result.autopromptString,
      topResults: (result.results || []).slice(0, 3).map(r => ({
        title: r.title,
        url: r.url,
        highlights: (r.highlights || []).slice(0, 1)
      }))
    });
  });
  
  // Filter for relevance
  logSubPhase("Result Filtering");
  const relevantResults = await filterSearchResults(ctx, results);
  
  // Store in context
  for (let i = 0; i < limitedQueries.length; i++) {
    ctx.searches.push({
      query: limitedQueries[i].query,
      type: limitedQueries[i].type,
      dateRange: limitedQueries[i].dateRange,
      results: results[i],
      relevantResults: relevantResults[i]
    });
  }
  
  log("SEARCH", "Search round complete", { 
    round: ctx.searchRound,
    searchCount: limitedQueries.length,
    totalResults: results.reduce((count, result) => count + (result.results?.length || 0), 0)
  });
}

/**
 * Evaluate search results to determine if more searches are needed
 */
async function evaluateSearchResults(ctx: ResearchContext): Promise<void> {
  logSubPhase("Results Evaluation");
  log("EVAL", "Evaluating search results");
  
  // Create a summary of results for logging
  const resultsSummary = ctx.searches.map((search, idx) => {
    const results = search.results.results || [];
    return {
      number: idx + 1,
      query: search.query,
      count: results.length,
      topTitles: results.slice(0, 3).map(r => r.title || "No title"),
      topHighlights: results.slice(0, 2).flatMap(r => (r.highlights || []).slice(0, 1))
    };
  });
  
  log("EVAL", "Current search summary for evaluation", {
    roundNumber: ctx.searchRound,
    totalQueries: ctx.searches.length
  }, {
    searchSummary: resultsSummary
  });
  
  // Evaluate current state of knowledge
  const evaluation = await llmCall(
    buildEvaluationPrompt(ctx),
    evaluationSchema
  );
  
  // Update context
  ctx.currentKnowledge = evaluation.currentKnowledge;
  ctx.missingInformation = evaluation.missingInformation;
  ctx.needsMoreSearches = evaluation.needsMoreSearches;
  
  // Limit rounds to prevent infinite loops
  if (ctx.searchRound >= 3) {
    ctx.needsMoreSearches = false;
  }
  
  log("EVAL", "Evaluation complete", {
    needsMoreSearches: ctx.needsMoreSearches,
    searchRound: ctx.searchRound,
    knowledgeLength: ctx.currentKnowledge.length,
    missingInfoLength: ctx.missingInformation.length
  }, {
    currentKnowledge: ctx.currentKnowledge,
    missingInformation: ctx.missingInformation,
    reasoning: evaluation.reasoning
  });
}

/**
 * Generate final research summary
 */
async function generateFinalSummary(ctx: ResearchContext): Promise<string> {
  logPhaseSeparator("Summary");
  log("SUMMARY", "Generating final research summary");
  
  // Summary of all gathered information
  const informationSummary = {
    totalSearches: ctx.searches.length,
    uniqueUrls: new Set(
      ctx.searches.flatMap(search => 
        (search.results.results || []).map(r => r.url)
      )
    ).size,
    knowledgeAreas: ctx.currentKnowledge.split('\n').filter(l => l.trim().length > 0).slice(0, 5)
  };
  
  log("SUMMARY", "Information gathered for summary", informationSummary);
  
  // Generate comprehensive research summary
  const summaryResult = await llmCall<string>(
    buildSummaryPrompt(ctx),
    "text",
    { model: defaultModel }
  );
  
  const summary = summaryResult || "Unable to generate summary";
  
  log("SUMMARY", "Summary generation complete", { 
    length: summary.length
  }, {
    preview: summary.substring(0, 200) + "..."
  });
  
  return summary;
}

// ========================
// PROMPT TEMPLATES
// ========================

/**
 * Build clarification assessment prompt
 */
function buildClarificationPrompt(ctx: ResearchContext): string {
  return `
You're assessing if a user's research question needs clarification.

CONVERSATION CONTEXT: ${ctx.conversationContext}
QUESTION: ${ctx.question}

Determine if the question is specific enough for effective web research.
If not, generate 1-3 clarification questions.

Focus on issues like:
- Ambiguous terms that could have multiple interpretations
- Missing time frames or date ranges
- Overly broad topics that need narrowing
- Missing context about the user's specific needs

Return:
- Whether clarification is needed
- Questions to ask (if needed)
- Brief reasoning
`;
}

/**
 * Build search query generation prompt
 */
function buildSearchQueryPrompt(ctx: ResearchContext): string {
  const isFollowUp = ctx.searchRound > 1;
  const queryCount = isFollowUp ? 2 : 3;
  
  return `
Generate ${isFollowUp ? 'follow-up' : 'initial'} search queries for web research.

QUESTION: ${ctx.question}
${isFollowUp ? `
CURRENT KNOWLEDGE: ${ctx.currentKnowledge}
MISSING INFORMATION: ${ctx.missingInformation}
PREVIOUS QUERIES: ${ctx.searches.map(s => s.query).join(', ')}
` : ''}

Create ${queryCount} diverse search queries that will find relevant information ${isFollowUp ? 'focusing on the missing information above' : ''}.

For each query:
1. Write an effective search query text
2. Choose appropriate search type (neural, keyword, auto)
   - neural: Semantic search using embeddings (best for concepts)
   - keyword: Traditional keyword search (best for specific terms)
   - auto: Let search engine decide (good default)
3. Include date range if appropriate
4. Explain your reasoning

Aim for a mix of:
- Direct queries about main question
- Queries about specific aspects
- Queries with different phrasings
${isFollowUp ? '- Queries targeting the specific missing information' : ''}
`;
}

/**
 * Build search results evaluation prompt
 */
function buildEvaluationPrompt(ctx: ResearchContext): string {
  // Create search results summary
  const resultsSummary = ctx.searches.map(search => {
    const results = search.results.results || [];
    const relevant = search.relevantResults || [];
    
    let summary = `Query: "${search.query}" (${search.type})`;
    summary += `\nResults: ${results.length} total, ${relevant.length} relevant`;
    
    // Add example titles
    const exampleTitles = results.slice(0, 3).map((r: ResultItem) => r.title || "Untitled").join(", ");
    if (exampleTitles) {
      summary += `\nExample titles: ${exampleTitles}`;
    }
    
    // Add example highlights
    const exampleHighlights = results
      .slice(0, 2)
      .flatMap((r: ResultItem) => (r.highlights || []).slice(0, 1))
      .join(" | ");
    
    if (exampleHighlights) {
      summary += `\nExcerpts: ${exampleHighlights}`;
    }
    
    return summary;
  }).join("\n\n");

  return `
Evaluate the current state of research for the following question:

QUESTION: ${ctx.question}

SEARCH RESULTS:
${resultsSummary}

Your task:
1. Summarize what we've learned so far (current knowledge)
2. Identify what information is still missing
3. Determine if additional searches would be valuable

Consider:
- How well the searches have answered the original question
- Major gaps in the information found
- Whether new searches would provide significant new information
- If we have enough information for a comprehensive answer

Return:
- A summary of current knowledge
- Missing information that would improve the answer
- Whether more searches are needed
- Your reasoning
`;
}

/**
 * Build final summary generation prompt
 */
function buildSummaryPrompt(ctx: ResearchContext): string {
  // Create a comprehensive view of all search results
  const allResults = ctx.searches.flatMap(search => {
    const results = search.results.results || [];
    return results.map((result: ResultItem) => ({
      title: result.title || "Untitled",
      url: result.url || "",
      highlights: result.highlights || [],
      summary: result.summary || ""
    }));
  });
  
  // Format result content
  const formattedResults = allResults.map((result, index) => {
    let formatted = `[${index + 1}] ${result.title}\nURL: ${result.url}\n`;
    
    if (result.summary) {
      formatted += `Summary: ${result.summary}\n`;
    }
    
    if (result.highlights && result.highlights.length > 0) {
      formatted += `Key excerpts:\n${result.highlights.map((h: string) => `- ${h}`).join('\n')}\n`;
    }
    
    return formatted;
  }).join('\n\n');

  return `
Create a comprehensive research summary answering the following question:

QUESTION: ${ctx.question}

RESEARCH RESULTS:
${formattedResults}

Your task:
1. Synthesize all the information above into a clear, well-structured answer
2. Include all relevant facts and data from the research
3. Organize information logically with headings if appropriate
4. Use proper citations with the format [n] where n is the source number
5. Aim for a comprehensive yet concise response
6. Include a sources section at the end listing all URLs

IMPORTANT:
- Focus on answering the specific question
- Provide a balanced perspective on any controversial topics
- Clearly indicate when information is limited or inconclusive
- Use citations consistently throughout
`;
}

// ========================
// MAIN TOOL EXPORT
// ========================

/**
 * Research Agent Tool
 * A simplified yet powerful web research tool that handles
 * clarification, adaptive searching, and summarization.
 */
export const researchAgent = tool({
  description: "A comprehensive research tool that handles clarification questions, web searches, and summarization to find information about any topic. Current date: " + new Date().toISOString().split('T')[0],
  
  parameters: z.object({
    conversationContext: z.string()
      .describe('Summary of the current conversation context and topic'),
    currentIntent: z.string()
      .describe('The current user intent or question'),
    clarificationResponses: z.array(z.string())
      .describe('User responses to any clarification questions')
      .optional(),
    previousResearchState: z.string()
      .describe('JSON serialized previous research state if continuing research')
      .optional(),
  }),
  
  execute: async ({ conversationContext, currentIntent, clarificationResponses = [], previousResearchState }): Promise<ResearchResult> => {
    try {
      logResearchStart(currentIntent);
      
      log("START", "Research agent execution started", { 
        question: currentIntent,
        hasClarificationResponses: clarificationResponses.length > 0
      });
      
      // 1. Initialize/restore context
      const ctx = initializeContext({
        conversationContext,
        currentIntent,
        clarificationResponses,
        previousResearchState
      });
      
      // 2. Handle clarification if needed
      if (shouldHandleClarification(ctx, { clarificationResponses })) {
        const result = await processClarification(ctx);
        if (result) {
          return result;
        }
      }
      
      // 3. Execute search rounds
      while (shouldContinueSearching(ctx)) {
        await executeSearchRound(ctx);
        await evaluateSearchResults(ctx);
        ctx.searchRound++;
      }
      
      // 4. Generate final summary
      ctx.finalSummary = await generateFinalSummary(ctx);
      
      // 5. Return completed research
      logResearchComplete(currentIntent);
      
      log("END", "Research completed successfully");
      return createCompletedResponse(ctx);
      
    } catch (error) {
      // Handle errors gracefully
      log("ERROR", "Research agent execution failed", { error: (error as Error).message });
      return createErrorResponse(error as Error);
    }
  }
}); 