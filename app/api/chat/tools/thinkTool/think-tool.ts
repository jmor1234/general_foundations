// app/api/chat/tools/thinkTool/think-tool.ts

import { tool } from "ai";
import { z } from "zod";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'thinkTool';

export const thinkTool = tool({
  description: 'Provides a structured reasoning space that captures and logs your thought process without retrieving external information. Use this to analyze results, plan next steps, identify knowledge gaps, and decide which tool to use next. Returns simple acknowledgment of recorded thoughts.',
  
  parameters: z.object({
    thought: z.string().describe("Your structured reasoning about research decisions, information analysis, or response planning. Be specific about your evaluation of previous results and justification for the next action.")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    // NOTE: logToolCallStart is implicitly covered by logAgentPlanning in route.ts
    // We mainly want route.ts to log the *planning step* using the thought input.
    // This execute function just logs the thought itself for simple visibility here.
    const { thought } = args;
    
    console.log(`\n🤔 Think Tool Input: ${thought}\n`); // Log the thought to console
    
    // Optional: Explicitly log the thought content via internal step if needed for trace file?
    // logger?.logToolInternalStep(TOOL_NAME, 'RECEIVED_THOUGHT', { thought });

    const result = { acknowledged: true };
    // Log the simple acknowledgment output
    logger?.logToolCallEnd(TOOL_NAME, result, null); 
    return result;
  }
}); 