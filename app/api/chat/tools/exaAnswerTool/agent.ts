// app/api/chat/tools/exaAnswerTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import Exa from 'exa-js';
import { openai } from '@ai-sdk/openai'; // Or your preferred model for query generation

// REMOVED Clarification imports as it's handled by a separate tool
// import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
// import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { ExaAnswerToolResult, AnswerResultData } from "../shared/types";

// Answer Query Agent components
import { answerQuerySchema, AnswerQueryOutput } from "./answerQueryAgent/answerQuery-schema";
import { getAnswerQueryPrompt } from "./answerQueryAgent/answerQuery-prompt";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'exaAnswerTool';

// Initialize Exa client (Consider managing API key centrally)
let exa: Exa | undefined;
function getExaClient(): Exa {
    if (!exa) {
        if (!process.env.EXA_API_KEY) {
            throw new Error("EXA_API_KEY environment variable is not set.");
        }
        exa = new Exa(process.env.EXA_API_KEY);
    }
    return exa;
}

export const exaAnswerTool = tool({
    description: 'Primary research tool. Uses the Exa /answer endpoint (exa-pro model) to get direct, synthesized answers with citations. Call ONLY after confirming no clarification is needed.',
    
    parameters: z.object({
        question: z.string().describe("The user's specific question or information need that requires a direct answer."),
        context: z.string().describe("CRITICAL: All relevant background, constraints, conversation history, and details needed for accurate query generation and answering."),
        purpose: z.string().describe("Specific goal for THIS tool invocation, derived from the preceding planning step.")
    }),
    
    execute: async (args): Promise<ExaAnswerToolResult> => {
        const logger = getLogger();
        logger?.logToolCallStart(TOOL_NAME, args);
        
        const { question, context, purpose } = args;
        console.log(`
### Executing exaAnswerTool ###
Purpose: ${purpose} 
Question: ${question}
Context: ${context}
`);
        
        let finalResult: ExaAnswerToolResult = { results: [], error: 'Initialization error or tool did not run.' }; // Default error state
        let error: unknown = null;
        const exaClient = getExaClient(); // Get client early
        let queryReasoning = "Query generation did not complete.";

        try {
            // --- Step 1: Generate Answer Queries --- 
            console.log("   [AnswerTool] 1. Running Answer Query Agent...");
            const answerQueryAgent = await generateObject({
                model: openai("gpt-4o"),
                schema: answerQuerySchema,
                prompt: getAnswerQueryPrompt(question, context),
            });
            const queryGenOutput = answerQueryAgent.object as AnswerQueryOutput;
            queryReasoning = queryGenOutput.reasoning;
            const { primaryQuery, alternativeQueries } = queryGenOutput;
            logger?.logToolInternalStep(TOOL_NAME, 'GENERATE_ANSWER_QUERIES', { reasoning: queryReasoning, primaryQuery, alternativeQueries });
            console.log(`   [AnswerTool] Queries generated. Primary: "${primaryQuery}"`);

            // --- Step 2: Execute Exa /answer Calls --- 
            console.log("   [AnswerTool] 2. Executing Exa /answer calls...");
            const queriesToRun = [primaryQuery, ...alternativeQueries];
            const answerResults: AnswerResultData[] = [];
            const config = { model: "exa-pro" as const };
            const MIN_DELAY = 500;

            for (const currentQuery of queriesToRun) {
                const queryStartTime = Date.now();
                let queryError: unknown = null;
                const queryResultData: Partial<AnswerResultData> = { query: currentQuery };
                
                console.log(`      - Calling /answer for query: "${currentQuery}"`);
                try {
                    const answerResult = await exaClient.answer(currentQuery, config);
                    console.log(`      - SUCCESS for query: "${currentQuery}"`);
                    console.log(`        > ${answerResult.answer ?? 'N/A'}`); 

                    queryResultData.answer = answerResult.answer;
                    queryResultData.citations = answerResult.citations?.map(cit => ({ title: cit.title, url: cit.url })) || [];
                    
                } catch (e) {
                    queryError = e;
                    console.error(`      - Error during Exa /answer for "${currentQuery}":`, queryError);
                    queryResultData.error = queryError instanceof Error ? queryError.message : String(queryError);
                }
                // Log *summary* for this specific query attempt (error status, duration)
                logger?.logToolInternalStep(TOOL_NAME, 'EXECUTE_EXA_ANSWER_QUERY', { 
                    query: currentQuery, 
                    error: queryResultData.error, // Log error message or null
                    durationMs: Date.now() - queryStartTime 
                });
                answerResults.push(queryResultData as AnswerResultData);
                await new Promise(resolve => setTimeout(resolve, MIN_DELAY));
            }
            console.log(`   [AnswerTool] Exa /answer calls completed. ${answerResults.length} results obtained.`);

            // --- Step 3: Format Final Result --- 
            finalResult = {
                reasoning: queryReasoning,
                results: answerResults
            };

        } catch (e) {
            error = e; // Catch errors from query gen or other setup
            console.error("[AnswerTool] Error during execution:", error);
            finalResult = { 
                reasoning: queryReasoning, // Include reasoning even if main part failed
                results: [], // No results if error occurred here
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaAnswerTool." 
            };
        } finally {
            logger?.logToolCallEnd(TOOL_NAME, finalResult, error);
        }

        console.log("### exaAnswerTool Execution Finished ###\n");
        return finalResult;
    }
}); 