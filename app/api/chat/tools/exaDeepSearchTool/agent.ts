// app/api/chat/tools/exaDeepSearchTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai'; // Or your preferred model for query generation

// Shared components
// import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
// import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { performExaSearches } from "../shared/exaSearch/exaSearch";
import { evaluateResultsRelevance } from "../shared/resultRelevanceAgent/evaluateResults";
import { 
    // ClarificationResult, 
    ExaDeepSearchToolResult, 
    ProcessedSearchResult 
} from "../shared/types";

// Search Query Agent components (specific to this tool)
import { searchQuerySchema, SearchQueryOutput } from "./searchQueryAgent/searchQuery-Schema";
import { getSearchQueryPrompt } from "./searchQueryAgent/searchQuery-Prompt";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'exaDeepSearchTool';

export const exaDeepSearchTool = tool({
    description: 'Secondary research tool. Uses Exa\'s searchAndContents with keyword/neural queries to find detailed source material. Call ONLY after confirming no clarification is needed.',
    
    parameters: z.object({
        question: z.string().describe("The user\'s specific question or topic needing in-depth exploration."),
        context: z.string().describe("CRITICAL: All relevant background, constraints, conversation history, and details needed for accurate query generation and relevance filtering."),
        max_results_per_query: z.number().int().positive().optional().default(3).describe("Maximum number of results to retrieve for EACH internal keyword/neural query (default 3)."),
        purpose: z.string().describe("Specific goal for THIS tool invocation, derived from the preceding planning step.")
    }),
    
    execute: async (args): Promise<ExaDeepSearchToolResult> => {
        const logger = getLogger();
        logger?.logToolCallStart(TOOL_NAME, args);

        const { question, context, max_results_per_query, purpose } = args;
        console.log(`
### Executing exaDeepSearchTool ###
Purpose: ${purpose}
Question: ${question}
Max Results Per Query: ${max_results_per_query}
Context: ${context}
`);
        
        let finalResult: ExaDeepSearchToolResult = { results: [], error: 'Initialization error or tool did not run.' }; // Default error state
        let error: unknown = null;
        let queryReasoning = "Query generation did not complete.";
        let rawSearchResults: ProcessedSearchResult[] = [];
        let relevantResults: ProcessedSearchResult[] = [];

        try {
            // --- Step 1: Generate Search Queries --- 
            console.log("   [DeepSearchTool] 1. Running Search Query Agent...");
            const searchQueryAgent = await generateObject({
                model: openai("gpt-4o"),
                schema: searchQuerySchema,
                prompt: getSearchQueryPrompt(question, context),
                temperature: 0.3,
            });
            const queryGenOutput = searchQueryAgent.object as SearchQueryOutput;
            queryReasoning = queryGenOutput.reasoning;
            const { keywordQueries, neuralQueries, dateFilters } = queryGenOutput;
            logger?.logToolInternalStep(TOOL_NAME, 'GENERATE_SEARCH_QUERIES', { reasoning: queryReasoning, keywordQueries, neuralQueries, dateFilters });
            console.log(`   [DeepSearchTool] Keyword/Neural queries generated.`);

            // --- Step 2: Execute Exa searchAndContents Calls --- 
            console.log("   [DeepSearchTool] 2. Performing Exa searches via searchAndContents...");
            rawSearchResults = await performExaSearches(
                keywordQueries,
                neuralQueries,
                dateFilters,
                max_results_per_query
            );
            // Log only the count of raw results obtained
            logger?.logToolInternalStep(TOOL_NAME, 'EXECUTE_EXA_SEARCH', { count: rawSearchResults.length });
            console.log(`   [DeepSearchTool] Exa searches completed. ${rawSearchResults.length} raw results obtained.`);

            // --- Step 3: Evaluate Result Relevance --- 
            console.log("   [DeepSearchTool] 3. Evaluating result relevance...");
            relevantResults = await evaluateResultsRelevance(
                rawSearchResults,
                question, 
                context
            );
             // Log only the count of results after relevance filtering
            logger?.logToolInternalStep(TOOL_NAME, 'EVALUATE_RELEVANCE', { retainedCount: relevantResults.length });
            console.log(`   [DeepSearchTool] Relevance filtering complete. ${relevantResults.length} relevant results retained.`);
            
            // --- Step 4: Format Final Result --- 
            // The final result logged by logToolCallEnd will contain the full relevant results
            finalResult = {
                reasoning: queryReasoning,
                results: relevantResults 
            };

        } catch (e) {
            error = e;
            console.error("[DeepSearchTool] Error during execution:", error);
            finalResult = { 
                reasoning: queryReasoning,
                results: [], 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaDeepSearchTool." 
            };
        } finally {
             logger?.logToolCallEnd(TOOL_NAME, finalResult, error);
        }

        console.log("### exaDeepSearchTool Execution Finished ###\n");
        return finalResult;
    }
}); 