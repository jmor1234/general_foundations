// app/api/chat/tools/shared/clarificationAgent/clarification-schema.ts

import { z } from 'zod';

// Schema for the Clarification Sub-Agent's output
export const clarificationSchema = z.object({
  reasoning: z.string().describe(
    "Document your analysis of the question's clarity, ambiguities, and their potential impact on research quality."
  ),
  
  needsClarification: z.boolean().describe(
    "True if clarification would substantially improve research outcomes; false otherwise."
  ),
  
  assumptionsIfProceeding: z.array(z.string()).optional().describe(
    "Specific interpretations you're making about ambiguous aspects. Empty if seeking clarification or if no assumptions needed."
  ),
  
  clarificationQuestions: z.array(z.string()).optional().describe(
    "Focused questions addressing specific ambiguities. Each should target a single issue. Empty if no clarification needed."
  )
}); 