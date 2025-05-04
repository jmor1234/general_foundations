// app/api/chat/tools/thinkTool/think-tool.ts

import { tool } from "ai";
import { z } from "zod";

export const thinkTool = tool({
  description: 'Provides a structured reasoning space that captures and logs your thought process without retrieving external information. Use this to analyze results, plan next steps, identify knowledge gaps, and decide which tool to use next. Returns simple acknowledgment of recorded thoughts.',
  
  parameters: z.object({
    thought: z.string().describe("Your structured reasoning about research decisions, information analysis, or response planning. Be specific about your evaluation of previous results and justification for the next action.")
  }),
  
  execute: async ({ thought }) => {
    console.log(`\n🤔 Think Tool: ${thought}\n`); // Added newlines for clarity
    return { acknowledged: true };
  }
}); 