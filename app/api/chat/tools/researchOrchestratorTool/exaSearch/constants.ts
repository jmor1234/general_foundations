// app/api/chat/tools/researchOrchestratorTool/exaSearch/constants.ts

export const defaultExaSearchOptions = {
  numResults: 5
};

export const CONCURRENT_EXA_CALLS_LIMIT = 5;
export const DELAY_BETWEEN_CONCURRENT_BATCHES_MS = 0; // Removed - rate limiter already controls global rate 