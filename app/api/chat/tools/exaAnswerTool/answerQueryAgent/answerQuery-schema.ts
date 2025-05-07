// app/api/chat/tools/exaAnswerTool/answerQueryAgent/answerQuery-schema.ts

import { z } from 'zod';

// Schema for the Answer Query Generation Agent's output (strategically revised)
export const answerQuerySchema = z.object({
  reasoning: z.string().describe(
    "Analysis of the research task and clear strategic rationale behind selecting the specific set of queries."
  ),

  queries: z.array(z.string()).describe(
    "A strategic set of descriptive, nuanced queries designed collectively to comprehensively cover all significant and relevant aspects of the user's request without redundancy."
  ),
});

// Export the inferred type for convenience
export type AnswerQueryOutput = z.infer<typeof answerQuerySchema>;
