// app/api/chat/thinkTool/think-tool.ts

import { tool } from "ai";
import { z } from "zod";

export const thinkTool = tool({
  description: 'Provides a structured reasoning space that captures and logs your thought process without retrieving external information. Returns simple acknowledgment of recorded thoughts.',
  
  parameters: z.object({
    thought: z.string().describe("Your structured reasoning about research decisions, information analysis, or response planning")
  }),
  
  execute: async ({ thought }) => {
    console.log(`💭 THINKING: ${thought}`);
    return { acknowledged: true };
  }
}); 