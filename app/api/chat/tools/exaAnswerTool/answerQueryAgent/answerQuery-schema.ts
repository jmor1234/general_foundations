// app/api/chat/tools/exaAnswerTool/answerQueryAgent/answerQuery-schema.ts

import { z } from 'zod';

// Schema for the Answer Query Generation Agent's output
export const answerQuerySchema = z.object({
  reasoning: z.string().describe(
    "Your analysis of the research task and the rationale behind choosing the primary and alternative queries for the Exa /answer endpoint."
  ),
  
  primaryQuery: z.string().describe(
    "The main comprehensive query designed to elicit a direct, cited answer from the Exa /answer endpoint."
  ),
  
  alternativeQueries: z.array(z.string()).min(2).max(4).describe(
    "Alternative formulations of the query optimized for the /answer endpoint, exploring different facets or phrasings to maximize comprehensive coverage."
  ),
});

// Export the inferred type for convenience
export type AnswerQueryOutput = z.infer<typeof answerQuerySchema>; 