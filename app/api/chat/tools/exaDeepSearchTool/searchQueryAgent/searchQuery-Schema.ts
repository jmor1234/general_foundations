// app/api/chat/tools/exaDeepSearchTool/searchQueryAgent/searchQuery-Schema.ts

import { z } from 'zod';

// Schema for the Search Query Generation Agent's output (for DeepSearch tool)
export const searchQuerySchema = z.object({
  reasoning: z.string().describe(
    "Your analysis of the research task and the rationale behind choosing these keyword/neural queries for deep search."
  ),
  
  keywordQueries: z.array(z.string()).min(2).max(4).describe(
    "Keyword search queries optimized for finding exact matches and factual information. Each query should target a different aspect of the information need."
  ),
  
  neuralQueries: z.array(z.string()).min(2).max(4).describe(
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

// Export the inferred type for convenience
export type SearchQueryOutput = z.infer<typeof searchQuerySchema>; 