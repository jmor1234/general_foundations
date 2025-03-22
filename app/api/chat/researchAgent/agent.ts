// app/api/chat/researchAgent/agent.ts
import { tool, generateObject } from "ai";
import { z } from "zod";
import { openai } from '@ai-sdk/openai';
import { clarificationSchema } from "./clarification/clarification-schema";
import { getClarificationPrompt } from "./clarification/clarification-prompt";
import { exaSearchSchema } from "./exaSearch/exaSearch-schema";
import { getExaSearchPrompt } from "./exaSearch/exaSearch-prompt";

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
        
        // Step 2: Handle clarification or proceed with research
        if (clarificationAgent.object.needsClarification) {
            return {
                needsClarification: true,
                reasoning: clarificationAgent.object.reasoning,
                clarificationQuestions: clarificationAgent.object.clarificationQuestions,
            };
        }
        
        // Step 3: If no clarification needed, proceed with search strategy
        const searchStrategyAgent = await generateObject({
            model: openai("gpt-4o"),
            schema: exaSearchSchema,
            prompt: getExaSearchPrompt(question, context, clarificationAgent.object.assumptionsIfProceeding)
        });

    }
});