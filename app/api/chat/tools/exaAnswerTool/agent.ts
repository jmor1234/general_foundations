// app/api/chat/tools/exaAnswerTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import Exa from 'exa-js';

// Answer Query Agent components
import { answerQuerySchema } from "./answerQueryAgent/answerQuery-schema";
import { getAnswerQueryPrompt } from "./answerQueryAgent/answerQuery-prompt";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';
import { google } from "@ai-sdk/google";

const TOOL_NAME = 'exaAnswerTool';

// Define the expected structure of Exa answer results for typing citations
interface ExaAnswerResponse {
    answer: string | Record<string, unknown> | null;
    citations?: Array<{ title?: string | null; url?: string }>;
}

// Export result types for use in other files
export interface Citation {
    title: string | null;
    url: string;
}

export interface AnswerResultData {
    query: string;
    answer?: string | null;
    citations?: Citation[];
    error?: string;
}

export interface ExaAnswerToolResult {
    reasoning?: string;
    results?: AnswerResultData[];
    error?: string;
}

// Initialize Exa client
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
    description: 'Provides direct answers with web citations. Excellent for quick research and building contextual understanding.',
    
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
### Executing ${TOOL_NAME} ###
Purpose: ${purpose} 
Question: ${question}
Context: ${context}
`);

        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        
        let finalResult: ExaAnswerToolResult = { results: [], error: 'Initialization error or tool did not run.' };
        let error: unknown = null;
        const exaClient = getExaClient();
        let queryReasoning = "Query generation did not complete.";

        try {
            // Step 1: Generate Answer Queries
            console.log(`[${TOOL_NAME}] Step 1: Generating answer queries...`);
            logger?.logToolInternalStep(TOOL_NAME, 'GENERATING_QUERIES', { 
                question: args.question,
                purpose: args.purpose,
                currentDate: formattedDate
            });
            
            const { object: queryGenOutput, usage } = await generateObject({
                model: google("gemini-2.5-flash-preview-05-20"),
                schema: answerQuerySchema,
                prompt: getAnswerQueryPrompt(question, context, purpose, formattedDate),
            });
            
            queryReasoning = queryGenOutput.reasoning;
            const { queries } = queryGenOutput;
            
            logger?.logToolInternalStep(TOOL_NAME, 'QUERIES_GENERATED', { 
                reasoning: queryReasoning, 
                queries,
                queryCount: queries.length,
                usage
            });
            
            console.log(`[${TOOL_NAME}] Generated ${queries.length} strategic queries. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);

            // Step 2: Execute Exa /answer Calls Concurrently
            console.log(`[${TOOL_NAME}] Step 2: Starting Exa answer calls...`);
            logger?.logToolInternalStep(TOOL_NAME, 'STARTING_EXA_CALLS', {
                queryCount: queries.length
            });
            
            const queriesToRun = queries;
            const config = { model: "exa-pro" as const };
            const RATE_LIMIT_DELAY = 500; // 200ms between calls = 5 requests per second
            
            const promises: Promise<ExaAnswerResponse>[] = [];
            const queryTasks: { query: string; startTime: number }[] = [];

            for (let i = 0; i < queriesToRun.length; i++) {
                const currentQuery = queriesToRun[i];
                const startTime = Date.now();
                console.log(`   ➡️ [${TOOL_NAME}] Initiating call for query: "${currentQuery}"`);
                
                queryTasks.push({ query: currentQuery, startTime });
                promises.push(exaClient.answer(currentQuery, config));

                // Add delay to respect rate limit (5 requests per second)
                if (i < queriesToRun.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY));
                }
            }

            console.log(`[${TOOL_NAME}] All ${promises.length} Exa /answer calls initiated. Waiting for completion...`);
            const settledResults = await Promise.allSettled(promises);
            console.log(`[${TOOL_NAME}] All Exa /answer calls completed.`);

            const answerResults: AnswerResultData[] = [];
            for (let i = 0; i < settledResults.length; i++) {
                const result = settledResults[i];
                const task = queryTasks[i]; 
                const durationMs = Date.now() - task.startTime; 
                const queryResultData: Partial<AnswerResultData> = { query: task.query };
                let queryError: string | null = null;

                if (result.status === 'fulfilled') {
                    const answerResult = result.value;
                    // Handle case where answer might be an object
                    queryResultData.answer = typeof answerResult.answer === 'string' 
                        ? answerResult.answer 
                        : answerResult.answer ? JSON.stringify(answerResult.answer) : null;
                    queryResultData.citations = answerResult.citations?.map((cit: { title?: string | null; url?: string }): Citation => ({ 
                        title: cit.title ?? null, 
                        url: cit.url || ''
                    })) || [];
                    console.log(`   ✅ [${TOOL_NAME}] SUCCESS for query: "${task.query}" (took ${durationMs}ms)`);
                } else {
                    const reason = result.reason;
                    queryError = reason instanceof Error ? reason.message : String(reason);
                    queryResultData.error = queryError;
                    console.error(`   ❌ [${TOOL_NAME}] ERROR for query "${task.query}" (took ${durationMs}ms):`, queryError);
                }

                logger?.logToolInternalStep(TOOL_NAME, 'EXA_QUERY_RESULT', { 
                    query: task.query, 
                    success: result.status === 'fulfilled',
                    error: queryError, 
                    durationMs: durationMs,
                    citationCount: queryResultData.citations?.length || 0
                });
                answerResults.push(queryResultData as AnswerResultData);
            }
            
            // Step 3: Compile results
            logger?.logToolInternalStep(TOOL_NAME, 'EXA_CALLS_COMPLETE', {
                totalQueries: answerResults.length,
                successfulQueries: answerResults.filter(r => !r.error).length,
                failedQueries: answerResults.filter(r => r.error).length
            });
            
            console.log(`[${TOOL_NAME}] Step 3: Compiling results...`);
            console.log(`   - Total queries: ${answerResults.length}`);
            console.log(`   - Successful: ${answerResults.filter(r => !r.error).length}`);
            console.log(`   - Failed: ${answerResults.filter(r => r.error).length}`);
            
            finalResult = {
                reasoning: queryReasoning,
                results: answerResults
            };

        } catch (e) {
            error = e;
            console.error(`[${TOOL_NAME}] Error during execution:`, e);
            finalResult = { 
                reasoning: queryReasoning, 
                results: [], 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaAnswerTool." 
            };
        } finally {
            logger?.logToolCallEnd(TOOL_NAME, finalResult, error);
        }

        if (!error) {
            console.log(`[${TOOL_NAME}] Successfully generated answers with ${finalResult.results?.length || 0} results`);
        }
        console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
        return finalResult;
    }
});