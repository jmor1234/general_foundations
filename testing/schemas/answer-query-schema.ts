// testing/schemas/answer-query-schema.ts

import { z } from 'zod';

export const answerQuerySchema = z.object({
  reasoning: z.string().describe(
    "Your analysis of the research task and the rationale behind choosing the primary and alternative queries."
  ),
  
  primaryQuery: z.string().describe(
    "The main comprehensive query that directly addresses the core of the research task."
  ),
  
  alternativeQueries: z.array(z.string()).min(2).max(4).describe(
    "Alternative formulations of the query that might yield different perspectives or additional information. Each should approach the research task from a slightly different angle."
  ),
});

export type AnswerQueryOutput = z.infer<typeof answerQuerySchema>; 