// app/api/chat/tools/exaAnswerTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import Exa from 'exa-js';
import { openai } from '@ai-sdk/openai'; // Or your preferred model for query generation

// Shared components
import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { ClarificationResult, ExaAnswerToolResult, AnswerResultData } from "../shared/types";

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
    description: 'Primary research tool. Uses the Exa /answer endpoint (exa-pro model) to get direct, synthesized answers with citations. Ideal first step for most research tasks.',
    
    parameters: z.object({
        question: z.string().describe("The user's specific question or information need that requires a direct answer."),
        context: z.string().describe("CRITICAL: All relevant background, constraints, conversation history, and details needed for accurate query generation and answering.")
    }),
    
    execute: async ({ question, context }): Promise<ExaAnswerToolResult> => {
        console.log(`
### Executing exaAnswerTool ###
Question: ${question}
Context: ${context}
`);
        const exaClient = getExaClient();
        let finalResult: ExaAnswerToolResult;

        try {
            // --- 1. Clarification Step --- 
            console.log("   [AnswerTool] 1. Running Clarification Agent...");
            const clarificationAgent = await generateObject({
                model: openai("gpt-4o-mini"), // Use a fast model for clarification
                schema: clarificationSchema,
                prompt: getClarificationPrompt(question, context),
                temperature: 0.1,
            });
            const clarification = clarificationAgent.object as ClarificationResult;

            if (clarification.needsClarification) {
                console.log("   [AnswerTool] Clarification needed.");
                return { 
                    needsClarification: true, 
                    clarificationQuestions: clarification.clarificationQuestions,
                    reasoning: clarification.reasoning
                };
            }
            console.log("   [AnswerTool] No clarification needed.");

            // --- 2. Generate Answer Queries --- 
            console.log("   [AnswerTool] 2. Running Answer Query Agent...");
            const answerQueryAgent = await generateObject({
                model: openai("gpt-4o"), // Use a capable model for query generation
                schema: answerQuerySchema,
                prompt: getAnswerQueryPrompt(question, context),
                temperature: 0.3,
            });
            const { reasoning: queryReasoning, primaryQuery, alternativeQueries } = answerQueryAgent.object as AnswerQueryOutput;
            console.log(`   [AnswerTool] Queries generated. Primary: "${primaryQuery}"`);

            // --- 3. Execute Exa /answer Calls --- 
            console.log("   [AnswerTool] 3. Executing Exa /answer calls...");
            const queriesToRun = [primaryQuery, ...alternativeQueries];
            const answerResults: AnswerResultData[] = [];
            const config = { model: "exa-pro" as const };
            const MIN_DELAY = 500; // Delay between /answer calls (adjust as needed)

            for (const currentQuery of queriesToRun) {
                console.log(`      - Calling /answer for query: "${currentQuery}"`);
                try {
                    const answerResult = await exaClient.answer(currentQuery, config);
                    answerResults.push({
                        query: currentQuery,
                        answer: answerResult.answer,
                        citations: answerResult.citations?.map(cit => ({ title: cit.title, url: cit.url })) || []
                    });
                    console.log(`      - Success for query: "${currentQuery}"`);
                } catch (answerError) {
                    console.error(`      - Error during Exa /answer for "${currentQuery}":`, answerError);
                    answerResults.push({
                        query: currentQuery,
                        error: answerError instanceof Error ? answerError.message : String(answerError)
                    });
                }
                // Add delay between calls
                await new Promise(resolve => setTimeout(resolve, MIN_DELAY));
            }
            console.log(`   [AnswerTool] Exa /answer calls completed. ${answerResults.length} results obtained.`);

            // --- 4. Format Final Result --- 
            finalResult = {
                needsClarification: false,
                reasoning: queryReasoning, // Include reasoning from query generation
                results: answerResults
            };

        } catch (error) {
            console.error("[AnswerTool] Error during execution:", error);
            finalResult = { 
                needsClarification: false, // Assume false if error occurred mid-way
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaAnswerTool." 
            };
        }

        console.log("### exaAnswerTool Execution Finished ###\n");
        return finalResult;
    }
}); 