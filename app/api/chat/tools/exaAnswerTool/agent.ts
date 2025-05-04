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
    
    execute: async ({ question, context, purpose }): Promise<ExaAnswerToolResult> => {
        console.log(`
### Executing exaAnswerTool ###
Purpose: ${purpose} 
Question: ${question}
Context: ${context}
`);
        const exaClient = getExaClient();
        let finalResult: ExaAnswerToolResult;

        try {
            // --- Step 1 (was 2): Generate Answer Queries --- 
            console.log("   [AnswerTool] 1. Running Answer Query Agent...");
            const answerQueryAgent = await generateObject({
                model: openai("gpt-4o"),
                schema: answerQuerySchema,
                prompt: getAnswerQueryPrompt(question, context),
            });
            const { reasoning: queryReasoning, primaryQuery, alternativeQueries } = answerQueryAgent.object as AnswerQueryOutput;
            console.log(`   [AnswerTool] Queries generated. Primary: "${primaryQuery}"`);

            // --- Step 2 (was 3): Execute Exa /answer Calls --- 
            console.log("   [AnswerTool] 2. Executing Exa /answer calls...");
            const queriesToRun = [primaryQuery, ...alternativeQueries];
            const answerResults: AnswerResultData[] = [];
            const config = { model: "exa-pro" as const };
            const MIN_DELAY = 500;

            for (const currentQuery of queriesToRun) {
                console.log(`      - Calling /answer for query: "${currentQuery}"`);
                try {
                    const answerResult = await exaClient.answer(currentQuery, config);
                    
                    // <<< UPDATED LOGGING: Focus on Answer Preview >>>
                    console.log(`      - SUCCESS for query: "${currentQuery}"`);
                    // Log a longer preview of the answer text
                    console.log(`        > ${answerResult.answer ?? 'N/A'}`); 
                    // REMOVED separate citation logging block
                    // <<< END UPDATED LOGGING >>>

                    answerResults.push({
                        query: currentQuery,
                        answer: answerResult.answer,
                        citations: answerResult.citations?.map(cit => ({ title: cit.title, url: cit.url })) || []
                    });
                } catch (answerError) {
                    console.error(`      - Error during Exa /answer for "${currentQuery}":`, answerError);
                    answerResults.push({
                        query: currentQuery,
                        error: answerError instanceof Error ? answerError.message : String(answerError)
                    });
                }
                await new Promise(resolve => setTimeout(resolve, MIN_DELAY));
            }
            console.log(`   [AnswerTool] Exa /answer calls completed. ${answerResults.length} results obtained.`);

            // --- Step 3 (was 4): Format Final Result --- 
            // needsClarification is no longer relevant here
            finalResult = {
                // needsClarification: false, 
                reasoning: queryReasoning,
                results: answerResults
            };

        } catch (error) {
            console.error("[AnswerTool] Error during execution:", error);
            finalResult = { 
                // needsClarification: false, 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaAnswerTool." 
            };
        }

        console.log("### exaAnswerTool Execution Finished ###\n");
        // Cast to expected return type (which no longer includes clarification fields)
        return finalResult;
    }
}); 