// app/api/chat/directory-structure.md

# Directory Structure for app/api/chat

This document outlines the file and directory structure for the chat API endpoint and its associated agent tools.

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
    └── researchPlannerTool/   # Tool for generating strategic research plans
        ├── prompt.ts          # Prompt template function (structure defined, content pending)
        ├── schema.ts          # Output schema definition using Zod
        └── agent.ts           # Tool definition (pending implementation)



``` 