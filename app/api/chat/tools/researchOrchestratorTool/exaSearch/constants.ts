// app/api/chat/tools/researchOrchestratorTool/exaSearch/constants.ts

export const defaultExaSearchOptions = {
  numResults: 3,
  contents: {
    highlights: { numSentences: 3, highlightsPerUrl: 3 },
    summary: {}, // Enable default summary by passing an empty object
    livecrawl: 'auto' as const, // Add livecrawl default
    // livecrawl: 'auto' as const; // Note: livecrawl is in our ExaSearchConfig type but not in the provided searchAndContents SDK spec.
  }
};

export const CONCURRENT_EXA_CALLS_LIMIT = 5;
export const DELAY_BETWEEN_CONCURRENT_BATCHES_MS = 0; // Removed - rate limiter already controls global rate 