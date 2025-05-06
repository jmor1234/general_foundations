# Directory Structure for app/api/chat

This document outlines the file and directory structure for the chat API endpoint and its associated agent tools.

```
app/api/chat/
│
├── route.ts                 # Main API route handler (POST endpoint)
│                            # - Initializes primary agent (Claude via Vercel AI SDK)
│                            # - Handles streaming responses
│                            # - Passes tools (exaAnswerTool, thinkTool) to the agent
│                            # - Contains logic for detailed trace logging (conditionally enabled)
│
├── systemPrompt.ts          # Defines the core instructions and strategy for the primary agent
│                            # - Explains available tools (exaAnswerTool, thinkTool) and workflow
│                            # - Mandates initial ambiguity assessment & planning via thinkTool
│                            # - Mandates result evaluation & planning via thinkTool after exaAnswerTool
│
├── lib/                     # Utility functions and classes
│   └── traceLogger.ts       # Class for handling detailed trace logging
│
└── tools/                   # Contains tool implementations callable by the primary agent
    │
    ├── exaAnswerTool/         # Primary research tool using Exa /answer
    │   ├── agent.ts           # Tool definition (parameters, execute function)
    │   │                      # - Calls answerQueryAgent, exa.answer
    │   │                      # - Injects trace logging calls
    │   └── answerQueryAgent/  # Logic for generating queries optimized for /answer
    │       ├── answerQuery-prompt.ts
    │       └── answerQuery-schema.ts
    │
    ├── thinkTool/             # Tool for agent's internal reasoning/logging
    │   └── think-tool.ts      # Tool definition 
    │                          # - Injects trace logging calls
    │
    └── shared/                # Reusable components shared across tools
        └── types.ts           # Centralized TypeScript type definitions for remaining tools/results
``` 