// app/api/chat/researchAgent/agent.ts
import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai';
import {google} from '@ai-sdk/google';
import { clarificationSchema } from "./clarificationAgent/clarification-schema";
import { getClarificationPrompt } from "./clarificationAgent/clarification-prompt";
import { exaSearchQueriesSchema } from "./searyQueryAgent/searchQuery-Schema";
import { getSearchQueryPrompt } from "./searyQueryAgent/searchQuery-Prompt";
import { performExaSearches } from "./exaSearch/exaSearch";
import { ClarificationResult, SearchQueryResult, ResearchResult } from "./types";
import { evaluateResultsRelevance } from "./resultRelevanceAgent/evaluateResults";

// Define the exaResearch tool that the Primary Agent will call
export const exaResearchTool = tool({
    description: 'Retrieve factual information from the web. Use when questions require current data, specialized knowledge, or verification of facts beyond your training. Returns researched information with source citations.',
    
    parameters: z.object({
        context: z.string().describe("CRITICAL: All relevant background, constraints, and details that would enable accurate research. Include conversation history context, user preferences, and any specific requirements."),
        question: z.string().describe("The user's exact question or information need that requires research")
    }),
    
    execute: async ({ question, context }) => {
        console.log(`Research initiated for: ${question}`);
        console.log(`Here is the relevant context: ${context}`);
        
        // Step 1: Run the clarification sub-agent
        const clarificationAgent = await generateObject({
            model: openai("gpt-4o"),
            schema: clarificationSchema,
            prompt: getClarificationPrompt(question, context)
        });
        
        // Destructure clarification result to avoid repetitive type casting
        const { needsClarification, reasoning: clarificationReasoning, 
                clarificationQuestions, assumptionsIfProceeding } = 
            clarificationAgent.object as ClarificationResult;
        
        // Step 2: Handle clarification or proceed with research
        if (needsClarification) {
            return {
                needsClarification: true,
                reasoning: clarificationReasoning,
                clarificationQuestions,
            } as ResearchResult;
        }
        
        // Step 3: If no clarification needed, proceed with search strategy
        const searchQueryAgent = await generateObject({
            model: openai("gpt-4o"),
            schema: exaSearchQueriesSchema,
            prompt: getSearchQueryPrompt(question, context, assumptionsIfProceeding)
        });

        // Destructure search query result to avoid repetitive type casting
        const { reasoning: searchReasoning, keywordQueries, 
                neuralQueries, dateFilters } = 
            searchQueryAgent.object as SearchQueryResult;

        console.log("Search queries generated:", {
            keywordQueries,
            neuralQueries,
            dateFilters
        });

        // Step 4: Execute the search queries with Exa
        const searchResults = await performExaSearches(
            keywordQueries,
            neuralQueries,
            dateFilters
        );

        console.log(`Retrieved ${searchResults.length} results from Exa`);

        // Step 5: Filter results for relevance
        const relevantResults = await evaluateResultsRelevance(
            searchResults,
            question,
            context
        );

        console.log(`Filtered to ${relevantResults.length} relevant results`);

        // Step 6: Return only relevant research results
        return {
            reasoning: searchReasoning,
            results: relevantResults,
            sources: relevantResults.map(result => ({
                title: result.title,
                url: result.url,
                source: result.source
            }))
        } as ResearchResult;
    }
});