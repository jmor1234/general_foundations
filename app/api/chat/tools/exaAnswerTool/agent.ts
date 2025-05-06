// app/api/chat/tools/exaAnswerTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import Exa from 'exa-js';
import { openai } from '@ai-sdk/openai'; // Or your preferred model for query generation

// REMOVED Clarification imports as it's handled by a separate tool
// import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
// import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { ExaAnswerToolResult, AnswerResultData, Citation } from "../shared/types";

// Answer Query Agent components
import { answerQuerySchema, AnswerQueryOutput } from "./answerQueryAgent/answerQuery-schema";
import { getAnswerQueryPrompt } from "./answerQueryAgent/answerQuery-prompt";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'exaAnswerTool';

// Define the expected structure of Exa answer results for typing citations
interface ExaAnswerResponse {
    answer: string | null;
    citations?: Array<{ title?: string | null; url?: string }>;
}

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

            // --- Step 2: Execute Exa /answer Calls Concurrently --- 
            console.log("   [AnswerTool] 2. Initiating Exa /answer calls concurrently...");
            const queriesToRun = [primaryQuery, ...alternativeQueries];
            const config = { model: "exa-pro" as const };
            const MIN_DELAY = 1000; // Delay between starting calls (e.g., 1 second)
            
            const promises: Promise<ExaAnswerResponse>[] = []; // Use specific type if known, otherwise Promise<unknown>
            const queryTasks: { query: string; startTime: number }[] = []; // Store query details

            for (let i = 0; i < queriesToRun.length; i++) {
                const currentQuery = queriesToRun[i];
                const startTime = Date.now();
                console.log(`      - Initiating call for query: "${currentQuery}"`);
                
                // Store promise and task details
                queryTasks.push({ query: currentQuery, startTime });
                promises.push(exaClient.answer(currentQuery, config));

                // Add delay before initiating the next call (unless it's the last one)
                if (i < queriesToRun.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, MIN_DELAY));
                }
            }

            console.log(`   [AnswerTool] All ${promises.length} Exa /answer calls initiated. Waiting for completion...`);
            const settledResults = await Promise.allSettled(promises);
            console.log(`   [AnswerTool] All Exa /answer calls completed.`);

            const answerResults: AnswerResultData[] = [];
            for (let i = 0; i < settledResults.length; i++) {
                const result = settledResults[i];
                const task = queryTasks[i]; 
                const durationMs = Date.now() - task.startTime; 
                const queryResultData: Partial<AnswerResultData> = { query: task.query }; // Use const
                let queryError: string | null = null;

                if (result.status === 'fulfilled') {
                    const answerResult = result.value;
                    queryResultData.answer = answerResult.answer;
                    // Type the citation mapping function parameter
                    queryResultData.citations = answerResult.citations?.map((cit: { title?: string | null; url?: string }): Citation => ({ 
                        title: cit.title ?? null, 
                        url: cit.url ?? '' // Provide default empty string if url is missing
                    })) || [];
                    console.log(`      - SUCCESS for query: "${task.query}" (took ${durationMs}ms)`);
                } else {
                    const reason = result.reason;
                    queryError = reason instanceof Error ? reason.message : String(reason);
                    queryResultData.error = queryError;
                    console.error(`      - Error for query "${task.query}" (took ${durationMs}ms):`, queryError);
                }

                // Log *summary* for this specific query attempt after completion
                logger?.logToolInternalStep(TOOL_NAME, 'EXECUTE_EXA_ANSWER_QUERY', { 
                    query: task.query, 
                    error: queryError, 
                    durationMs: durationMs 
                });
                answerResults.push(queryResultData as AnswerResultData);
            }
            
            // --- Step 3: Format Final Result --- 
            finalResult = {
                reasoning: queryReasoning,
                results: answerResults
            };

        } catch (e) {
            error = e; // Catch errors from query gen or initial setup
            console.error("[AnswerTool] Error during execution:", error);
            finalResult = { 
                reasoning: queryReasoning, 
                results: [], 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaAnswerTool." 
            };
        } finally {
            logger?.logToolCallEnd(TOOL_NAME, finalResult, error);
        }

        console.log("### exaAnswerTool Execution Finished ###\n");
        return finalResult;
    }
}); 