// app/api/chat/tools/exaDeepSearchTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai'; // Or your preferred model for query generation

// Shared components
import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { performExaSearches } from "../shared/exaSearch/exaSearch";
import { evaluateResultsRelevance } from "../shared/resultRelevanceAgent/evaluateResults";
import { 
    ClarificationResult, 
    ExaDeepSearchToolResult, 
    ProcessedSearchResult 
} from "../shared/types";

// Search Query Agent components (specific to this tool)
import { searchQuerySchema, SearchQueryOutput } from "./searchQueryAgent/searchQuery-Schema";
import { getSearchQueryPrompt } from "./searchQueryAgent/searchQuery-Prompt";


export const exaDeepSearchTool = tool({
    description: 'Secondary research tool. Uses Exa\'s searchAndContents with keyword/neural queries to find detailed source material, including text highlights and summaries. Use when direct answers are insufficient or raw content is needed.',
    
    parameters: z.object({
        question: z.string().describe("The user\'s specific question or topic needing in-depth exploration."),
        context: z.string().describe("CRITICAL: All relevant background, constraints, conversation history, and details needed for accurate query generation and relevance filtering."),
        max_results_per_query: z.number().int().positive().optional().default(3).describe("Maximum number of results to retrieve for EACH internal keyword/neural query (default 3). Keep low to manage costs and focus.")
    }),
    
    execute: async ({ question, context, max_results_per_query }): Promise<ExaDeepSearchToolResult> => {
        console.log(`
### Executing exaDeepSearchTool ###
Question: ${question}
Max Results Per Query: ${max_results_per_query}
Context: ${context}
`);
        let finalResult: ExaDeepSearchToolResult;

        try {
            // --- 1. Clarification Step --- 
            console.log("   [DeepSearchTool] 1. Running Clarification Agent...");
            const clarificationAgent = await generateObject({
                model: openai("gpt-4o-mini"),
                schema: clarificationSchema,
                prompt: getClarificationPrompt(question, context),
                temperature: 0.1,
            });
            const clarification = clarificationAgent.object as ClarificationResult;

            if (clarification.needsClarification) {
                console.log("   [DeepSearchTool] Clarification needed.");
                return { 
                    needsClarification: true, 
                    clarificationQuestions: clarification.clarificationQuestions,
                    reasoning: clarification.reasoning
                };
            }
            console.log("   [DeepSearchTool] No clarification needed.");

            // --- 2. Generate Search Queries --- 
            console.log("   [DeepSearchTool] 2. Running Search Query Agent...");
            const searchQueryAgent = await generateObject({
                model: openai("gpt-4o"),
                schema: searchQuerySchema,
                prompt: getSearchQueryPrompt(question, context),
                temperature: 0.3,
            });
            const { reasoning: queryReasoning, keywordQueries, neuralQueries, dateFilters } = searchQueryAgent.object as SearchQueryOutput;
            console.log(`   [DeepSearchTool] Keyword/Neural queries generated.`);

            // --- 3. Execute Exa searchAndContents Calls --- 
            console.log("   [DeepSearchTool] 3. Performing Exa searches via searchAndContents...");
            const searchResults: ProcessedSearchResult[] = await performExaSearches(
                keywordQueries,
                neuralQueries,
                dateFilters,
                max_results_per_query
            );
            console.log(`   [DeepSearchTool] Exa searches completed. ${searchResults.length} raw results obtained.`);

            // --- 4. Evaluate Result Relevance --- 
            console.log("   [DeepSearchTool] 4. Evaluating result relevance...");
            const relevantResults: ProcessedSearchResult[] = await evaluateResultsRelevance(
                searchResults,
                question, 
                context
            );
            console.log(`   [DeepSearchTool] Relevance filtering complete. ${relevantResults.length} relevant results retained.`);
            
            // --- 5. Format Final Result --- 
            finalResult = {
                needsClarification: false,
                reasoning: queryReasoning, // Include reasoning from query generation
                results: relevantResults   // Return the filtered results
            };

        } catch (error) {
            console.error("[DeepSearchTool] Error during execution:", error);
            finalResult = { 
                needsClarification: false,
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaDeepSearchTool." 
            };
        }

        console.log("### exaDeepSearchTool Execution Finished ###\n");
        return finalResult;
    }
}); 