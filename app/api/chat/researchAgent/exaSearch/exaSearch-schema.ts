// app/api/chat/researchAgent/exaSearch/exaSearch-schema.ts
import { z } from 'zod';

export const exaSearchSchema = z.object({
    reasoning: z.string().describe(""),
    
})
