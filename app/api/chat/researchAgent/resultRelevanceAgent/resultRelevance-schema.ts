// app/api/chat/researchAgent/resultRelevanceAgent/resultRelevance-schema.ts

import { z } from 'zod';

export const resultRelevanceSchema = z.object({
  isRelevant: z.boolean().describe(
    "Whether this search result is directly relevant to the user's information need. True only if the content substantively addresses aspects of the query."
  ),
  
  reasoning: z.string().describe(
    "Brief explanation of why this result is considered relevant or not relevant. Focus on specific content elements that match or don't match the query context."
  )
});