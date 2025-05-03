# Directory Structure for app/api/chat

This document outlines the file and directory structure for the chat API endpoint and its associated agent tools.

```
app/api/chat/
│
├── route.ts                 # Main API route handler (POST endpoint)
│                            # - Initializes primary agent (Claude via Vercel AI SDK)
│                            # - Handles streaming responses
│                            # - Passes tools (Clarification, Answer, DeepSearch, FindSimilar, Think) to the agent
│
├── systemPrompt.ts          # Defines the core instructions and strategy for the primary agent
│                            # - Explains available tools and when/how to use them
│                            # - Mandates clarification check and iterative workflow with thinkTool
│
└── tools/                   # Contains all tool implementations callable by the primary agent
    │
    ├── clarificationTool/     # Tool for analyzing ambiguity and requesting clarification
    │   └── agent.ts           # Tool definition
    │                          # - Calls shared clarificationAgent logic
    │
    ├── exaAnswerTool/         # Primary research tool using Exa /answer (Post-clarification)
    │   ├── agent.ts           # Tool definition (parameters, execute function)
    │   │                      # - Calls answerQueryAgent, exa.answer
    │   └── answerQueryAgent/  # Logic for generating queries optimized for /answer
    │       ├── answerQuery-prompt.ts
    │       └── answerQuery-schema.ts
    │
    ├── exaDeepSearchTool/     # Secondary research tool using Exa searchAndContents (Post-clarification)
    │   ├── agent.ts           # Tool definition
    │   │                      # - Calls searchQueryAgent, performExaSearches, evaluateResultsRelevance
    │   └── searchQueryAgent/  # Logic for generating keyword/neural queries
    │       ├── searchQuery-Prompt.ts
    │       └── searchQuery-Schema.ts
    │
    ├── exaFindSimilarTool/    # Tool for finding similar URLs using Exa /findSimilar
    │   └── agent.ts           # Tool definition
    │                          # - Calls exa.findSimilar
    │
    ├── thinkTool/             # Tool for agent's internal reasoning/logging
    │   └── think-tool.ts      # Tool definition (logs thought, returns acknowledgment)
    │
    └── shared/                # Reusable components shared across tools
        ├── types.ts           # Centralized TypeScript type definitions for all tools/results
        │
        ├── clarificationAgent/  # Logic for checking if clarification is needed (used by clarificationTool)
        │   ├── clarification-prompt.ts
        │   └── clarification-schema.ts
        │
        ├── exaSearch/         # Low-level Exa API interaction for searchAndContents
        │   └── exaSearch.ts     # - Contains performExaSearches, executeSearch, rate limiting
        │
        └── resultRelevanceAgent/ # Logic for filtering search results based on relevance
            ├── evaluateResults.ts     # - Uses multiple LLMs for evaluation
            ├── resultRelevance-prompt.ts
            └── resultRelevance-schema.ts
``` 