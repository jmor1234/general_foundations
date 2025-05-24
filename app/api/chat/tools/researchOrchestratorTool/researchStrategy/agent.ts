// app/api/chat/tools/researchOrchestratorTool/researchStrategy/agent.ts

import { tool, generateObject } from "ai";
import { z } from "zod";
import { google } from "@ai-sdk/google";  // Using Gemini for planning like in original code

import { researchPlannerSchema, ResearchPlan } from "./schema";
import { getResearchPlannerPrompt } from "./prompt";

// Import logger utility
import { getLogger, type TraceLogger } from '../../../lib/traceLogger';

const TOOL_NAME = 'researchStrategyTool';

/**
 * Generates a strategic research plan by analyzing the query and context.
 * This is the internal implementation extracted from researchStrategyTool.
 * 
 * @param args - Research planning inputs including query, context, and conversation history
 * @param currentDate - The current date string for temporal context
 * @returns Promise<ResearchPlan> - The generated research plan
 */
export async function generateResearchStrategy(args: {
  query: string;
  context: string;
  conversationHistory?: Array<{ role: string; content: string }>;
}, currentDate: string): Promise<ResearchPlan> {
  const logger = getLogger();
  
  // Log function call with internal step
  logger?.logToolInternalStep('generateResearchStrategy', 'FUNCTION_CALLED', {
    query: args.query,
    context: args.context,
    hasConversationHistory: !!args.conversationHistory,
    currentDate: currentDate
  });

  const { query, context, conversationHistory } = args;
  
  try {
    // Generate the research plan using the provided prompting
    const { object: result, usage } = await generateObject({
      model: google("gemini-2.5-pro-preview-05-06"),
      schema: researchPlannerSchema,
      prompt: getResearchPlannerPrompt(
        query, 
        context, 
        currentDate, 
        conversationHistory
      ),
    });
    
    const researchPlan = result as ResearchPlan;
    
    logger?.logToolInternalStep('generateResearchStrategy', 'GENERATE_RESEARCH_PLAN', {
      researchType: researchPlan.researchType,
      mainObjective: researchPlan.mainObjective,
      subAgentCount: researchPlan.subAgents.length,
      subAgents: researchPlan.subAgents.map(agent => ({
        id: agent.id,
        objective: agent.objective
      })),
      usage
    });
    
    console.log(`[generateResearchStrategy] Research plan generated. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total`);
    
    return researchPlan;
  } catch (e) {
    logger?.logToolInternalStep('generateResearchStrategy', 'ERROR', {
      error: e instanceof Error ? e.message : String(e)
    });
    throw new Error(`Research plan generation failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export const researchStrategyTool = tool({
  description: 'Creates a strategic research plan by analyzing the query and context, determining the optimal approach (depth-first or breadth-first), and defining specialized sub-agents with clear objectives.',
  
  parameters: z.object({
    query: z.string()
      .describe("The user's primary research request or question that needs investigation"),
    
    context: z.string()
      .describe("Additional information, constraints, or clarifications about the research objective"),
    
    conversationHistory: z.array(z.object({
      role: z.string(),
      content: z.string()
    }))
      .optional()
      .describe("Relevant prior messages that provide additional context for the research")
  }),
  
  execute: async (args): Promise<ResearchPlan> => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    const { query, context, conversationHistory } = args;
    console.log(`
### Executing ${TOOL_NAME} ###
Query: ${query}
Context: ${context}
Conversation History: ${conversationHistory ? 'Provided' : 'None'}
`);

    // Get current date for temporal context
    const currentDate = new Date();
    const formattedDate = currentDate.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    
    let error: unknown = null;
    let researchPlan: ResearchPlan | null = null;
    
    try {
      // Call the extracted function
      researchPlan = await generateResearchStrategy(args, formattedDate);
      
      console.log(`   [${TOOL_NAME}] Successfully created research plan:`);
      console.log(`   - Research Type: ${researchPlan.researchType}`);
      console.log(`   - Main Objective: ${researchPlan.mainObjective}`);
      console.log(`   - Sub-agents: ${researchPlan.subAgents.length}`);
      // Add detailed sub-agent logging
      researchPlan.subAgents.forEach((agent, index) => {
        console.log(`   - Sub-agent ${index + 1} (${agent.id}): ${agent.objective}`);
      });
      
    } catch (e) {
      error = e;
      console.error(`[${TOOL_NAME}] Error during execution:`, e);
      throw new Error(`Research plan generation failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      logger?.logToolCallEnd(TOOL_NAME, researchPlan, error);
    }

    console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
    return researchPlan as ResearchPlan;
  }
});