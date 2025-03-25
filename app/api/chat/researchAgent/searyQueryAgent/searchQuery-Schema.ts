// app/api/chat/researchAgent/searyQueryAgent/searchQuery-Schema.ts
import { z } from 'zod';

export const exaSearchQueriesSchema = z.object({
  reasoning: z.string().describe(
    "Your analysis of the information need and explanation of your search strategy."
  ),
  
  keywordQueries: z.array(z.string()).min(2).max(5).describe(
    "Keyword search queries optimized for finding exact matches and factual information. Each query should target a different aspect of the information need."
  ),
  
  neuralQueries: z.array(z.string()).min(2).max(5).describe(
    "Neural semantic search queries that capture conceptual meaning rather than exact keywords. Each query should explore a different facet of the information need."
  ),
  
  dateFilters: z.object({
    startPublishedDate: z.string().optional().describe(
      "Optional ISO 8601 format date (YYYY-MM-DD) to filter for content published on or after this date."
    ),
    endPublishedDate: z.string().optional().describe(
      "Optional ISO 8601 format date (YYYY-MM-DD) to filter for content published on or before this date."
    )
  }).optional().describe(
    "Optional date range filters to limit results when temporal relevance is important."
  )
});