// app/api/chat/tools/clarificationTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai';

// Shared clarification components
import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { ClarificationResult } from "../shared/types"; // Use the existing result type definition

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'clarificationTool';

// Define the tool
export const clarificationTool = tool({
    description: 'Analyzes the user query and context to identify ambiguities or missing information. Call this FIRST if you are unsure about the user request before attempting research.',
    
    parameters: z.object({
        question: z.string().describe("The user's potentially ambiguous question or request."),
        context: z.string().describe("Relevant conversational history and context to assess the question.")
    }),
    
    // The execute function calls the LLM to perform the clarification check
    execute: async (args): Promise<ClarificationResult> => {
        const logger = getLogger();
        logger?.logToolCallStart(TOOL_NAME, args);

        const { question, context } = args;
        console.log(`
### Executing clarificationTool ###
Question: ${question}
Context: ${context}
`);
        // Initialize result with a default error state
        let result: ClarificationResult = { 
            needsClarification: false, 
            reasoning: "Initialization error or tool did not run.",
            error: "Tool execution did not complete successfully."
        } as ClarificationResult & { error?: string }; 
        let error: unknown = null;

        try {
            const clarificationAgent = await generateObject({
                model: openai("gpt-4o-mini"), // Use a fast model
                schema: clarificationSchema, // Use the shared schema
                prompt: getClarificationPrompt(question, context), // Use the shared prompt
                temperature: 0.1, // Low temperature for deterministic check
            });
            // Assign successful result
            result = clarificationAgent.object as ClarificationResult;
            logger?.logToolInternalStep(TOOL_NAME, 'CLARIFICATION_CHECK_RESULT', { needsClarification: result.needsClarification, reasoning: result.reasoning });
            console.log(`   [ClarificationTool] Check complete. Needs Clarification: ${result.needsClarification}`);
            
        } catch (e) {
            error = e;
            console.error("[ClarificationTool] Error during execution:", error);
            // Assign error result state
            result = { 
                needsClarification: false, 
                reasoning: "Clarification check failed.", 
                error: error instanceof Error ? error.message : "An unexpected error occurred in clarificationTool."
            } as ClarificationResult & { error?: string }; 
        } finally {
            // Log the final state of result (either success or error state)
            logger?.logToolCallEnd(TOOL_NAME, result, error);
        }

        console.log("### clarificationTool Execution Finished ###\n");
        return result; 
    }
}); 