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
        │                            # - Orchestrates the progression through different research stages
        │                            # - Current: Handles query generation phase for all sub-agents
        │                            # - Future: Will coordinate search, signal assessment, and other phases
        │
        ├── constants.ts             # Defines shared constants for the research orchestrator tool (e.g., EXA_CATEGORIES)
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


    