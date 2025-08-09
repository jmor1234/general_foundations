// app/api/chat/tools/thinkTool/think-tool.ts

import { tool } from "ai";
import { z } from "zod";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'thinkTool';

export const thinkTool = tool({
  description: 'Structured reasoning space for processing information, identifying patterns, and working through complex problems. Essential for genuine understanding and decision-making.',
  
  parameters: z.object({
    thought: z.string().describe("Your structured reasoning about research decisions, information analysis, or response planning. Be specific about your evaluation of previous results and justification for the next action.")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    const { thought } = args;
    
    console.log(`\n🤔 [${TOOL_NAME}] Reasoning: ${thought}\n`);
    
    const result = { acknowledged: true };
    logger?.logToolCallEnd(TOOL_NAME, result, null); 
    return result;
  }
});