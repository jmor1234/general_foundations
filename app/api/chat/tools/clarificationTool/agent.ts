// app/api/chat/tools/clarificationTool/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai';

// Shared clarification components
import { clarificationSchema } from "../shared/clarificationAgent/clarification-schema";
import { getClarificationPrompt } from "../shared/clarificationAgent/clarification-prompt";
import { ClarificationResult } from "../shared/types"; // Use the existing result type definition

// Define the tool
export const clarificationTool = tool({
    description: 'Analyzes the user query and context to identify ambiguities or missing information. Call this FIRST if you are unsure about the user request before attempting research.',
    
    parameters: z.object({
        question: z.string().describe("The user's potentially ambiguous question or request."),
        context: z.string().describe("Relevant conversational history and context to assess the question.")
    }),
    
    // The execute function calls the LLM to perform the clarification check
    execute: async ({ question, context }): Promise<ClarificationResult> => {
        console.log(`
### Executing clarificationTool ###
Question: ${question}
Context: ${context}
`);
        let result: ClarificationResult;
        try {
            const clarificationAgent = await generateObject({
                model: openai("gpt-4o-mini"), // Use a fast model
                schema: clarificationSchema, // Use the shared schema
                prompt: getClarificationPrompt(question, context), // Use the shared prompt
                temperature: 0.1, // Low temperature for deterministic check
            });
            result = clarificationAgent.object as ClarificationResult;
            console.log(`   [ClarificationTool] Check complete. Needs Clarification: ${result.needsClarification}`);
            
        } catch (error) {
            console.error("[ClarificationTool] Error during execution:", error);
            // Return a default non-clarification state on error to avoid blocking unnecessarily?
            // Or rethrow/return specific error?
            // For now, let's assume clarification is not needed if the check fails, but log the error.
            result = { 
                needsClarification: false, 
                reasoning: "Clarification check failed.", 
                error: error instanceof Error ? error.message : "An unexpected error occurred in clarificationTool."
            } as ClarificationResult & { error?: string }; // Add error field for logging
        }
        console.log("### clarificationTool Execution Finished ###\n");
        return result; // Return the structured clarification result
    }
}); 