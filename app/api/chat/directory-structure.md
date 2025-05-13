# app/api/chat/directory-structure.md

app/api/chat/
│
├── route.ts                   # Main API route handler (POST endpoint)
│                              # - Handles streaming responses
│                              # - Initializes primary Claude agent  
│                              # - Contains logic for detailed trace logging
│
├── systemPrompt.ts            # Defines core instructions for the primary agent
│                              # - Handles clarification decisions
│                              # - Provides guidance on research approach
│
├── lib/                       # Utility functions and classes
│   └── traceLogger.ts         # Class for handling detailed trace logging
│
└── tools/                     # Contains tool implementations callable by the primary agent
    │
    └── researchOrchestratorTool/    # Top-level research orchestration tool
        └── researchStrategy/        # Research planning component
            ├── prompt.ts            # Prompt for generating strategic research plans
            ├── schema.ts            # Schema defining research plan structure
            └── agent.ts             # Logic for research plan generation