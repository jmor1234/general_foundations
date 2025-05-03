// app/api/chat/tools/shared/resultRelevanceAgent/resultRelevance-prompt.ts

import { ProcessedSearchResult } from "../types"; // Adjusted path

export const getResultRelevancePrompt = (
    searchResult: ProcessedSearchResult,
    originalQuestion: string,
    context: string
  ): string => {
    return `
  You are a Relevance Evaluation Specialist determining if a single search result addresses a user's information need.
  
  USER QUESTION: "${originalQuestion}"
  
  CONTEXT: ${context}
  
  SEARCH RESULT TO EVALUATE:
  Title: ${searchResult.title}
  Source: ${searchResult.source}
  ${searchResult.publishedDate ? `Published: ${searchResult.publishedDate}` : ''}
  Found via query: "${searchResult.originalQuery}" (Type: ${searchResult.searchType})
  
  CONTENT PREVIEW:
  ${searchResult.highlights.join('\n')}
  
  SUMMARY:
  ${searchResult.summary}
  
  EVALUATION TASK:
  Determine if this result contains information that substantively addresses aspects of the user's question based ONLY on the provided preview and summary.
  
  A result is RELEVANT (true) if it:
  - Directly addresses key aspects of the question in the preview/summary
  - Provides specific facts, data, or perspectives needed in the preview/summary
  - Contains information that would clearly help answer the question
  
  A result is NOT RELEVANT (false) if it:
  - Only mentions keywords but lacks substantive content in the preview/summary
  - Is about a different topic or perspective than requested
  - Contains primarily promotional or generic content in the preview/summary
  - Addresses a different aspect than what was asked
  
  Your evaluation should be decisive - either the content meaningfully contributes to answering the question (true) or it doesn't (false).
  Focus SOLELY on the provided text snippets.
  `;
  }; 