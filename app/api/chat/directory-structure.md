# app/api/chat/directory-structure.md

app/api/chat/
│
├── route.ts                   # Main API route handler (POST endpoint)
│                              # - Handles streaming responses
│                              # - Initializes primary Claude agent  
│                              # - Contains logic for detailed trace logging
│
├── systemPrompt.ts            # Defines core instructions for the primary agent, the orchestrator, delegator and communicator back to the user
                               # Current capabilites (so far, will grow)
│                              # - Handles clarification decisions
│                              # - Decided when to call upon and passes relevant input context to the researchStrategyTool
│
├── lib/                       # Utility functions and classes
│   └── traceLogger.ts         # Class for handling detailed trace logging
│
└── tools/                     # Contains tool implementations callable by the primary agent
    │
    └── researchOrchestratorTool/    # Top-level research orchestration tool
        ├── researchOrchestrator.ts  # Coordinates research execution phases
        │                            # - Orchestrates query generation, initial Exa search, and signal quality assessment.
        │                            # - Performs URL consolidation and deduplication of SQA results.
        │                            # - Future: Will coordinate further research stages like full content retrieval and analysis.
        │
        ├── constants.ts             # Defines shared constants for the research orchestrator tool (e.g., EXA_CATEGORIES)
        │ 
        ├── exaSearch/               # Module for Exa API interaction (initial search phase)
        │   ├── executor.ts          # Orchestrates initial Exa search calls for highlights/summaries.
        │   ├── exaClient.ts         # Wrapper for Exa SDK (exa-js) client.
        │   ├── types.ts             # TypeScript types for Exa search config, hits, and outcomes.
        │   └── constants.ts         # Constants for Exa search (e.g., default options, delay).
        │
        ├── researchStrategy/        # Research planning component
        │   ├── prompt.ts            # Prompt for generating strategic research plans
        │   ├── schema.ts            # Schema defining research plan structure
        │   └── agent.ts             # Logic for research plan generation
        │
        └── queryGeneration/         # Query optimization component
            ├── prompt.ts            # Instructions for generating Exa-optimized queries based on the sub research objective pathway
            ├── schema.ts            # Schema for keyword and neural query arrays
            ├── agent.ts             # Logic for processing research objectives into optimized queries
            └── types.ts             # Types for query generation input/output
        └── signalQualityAssessment/ # Module for assessing relevance of initial Exa results
            ├── agent.ts             # Logic for the SQA agent (evaluates highlights/summaries).
            ├── prompt.ts            # Prompt for the SQA AI model.
            ├── schema.ts            # Zod schema for the SQA agent's structured output.
            └── types.ts             # TypeScript types for SQA input and output.


    