# app/api/chat/directory-structure.md

app/api/chat/
│
├── route.ts                   # Main API route handler (POST endpoint)
│                              # - Handles streaming responses
│                              # - Initializes primary Claude agent  
│                              # - Contains logic for detailed trace logging
│
├── systemPrompt.ts            # Defines core instructions for the primary agent
│                              # - Orchestrates iterative, focused research through layers
│                              # - Emphasizes dynamic decision-making based on findings
│                              # - Guides transformation of research into user-focused responses
│
├── lib/                       # Utility functions and classes
│   └── traceLogger.ts         # Class for handling detailed trace logging
│
└── tools/                     # Contains tool implementations callable by the primary agent
    │
    ├── executeResearchPlanTool/     # Tool for executing parallel/sequential research plans
    │   └── executeResearchPlanTool.ts # Accepts an array of research objectives
    │                                # - Manages parallel execution for multiple objectives
    │                                # - Calls the researchOrchestrator for each objective
    │                                # - Consolidates reports into a single output
    │
    ├── thinkTool/               # Tool for agent reasoning/thinking
    │   └── think-tool.ts        # Critical for analyzing findings and planning research strategy
    │
    ├── researchMemoryTool/          # Tool for persistent research memory
    │   └── researchMemoryTool.ts   # Tracks findings and research evolution across iterations
    │
    ├── codeInterpreterTool/         # Tool for secure Python code execution
    │   ├── codeInterpreterTool.ts  # Main tool interface for executing Python code in E2B sandbox
    │   │                           # - Accepts Python code as input
    │   │                           # - Creates secure isolated sandbox environment  
    │   │                           # - Returns execution results with output, errors, and timing
    │   └── types.ts                # TypeScript interfaces for execution results
    │
    ├── targetedExtractionTool/      # Tool for extracting specific information from URLs
    │   ├── targetedExtractionTool.ts # Main tool interface for targeted extraction
    │   │                            # - Accepts URLs from research citations
    │   │                            # - Supports live crawling and subpage exploration
    │   │                            # - Returns focused insights based on extraction objective
    │   ├── types.ts                 # Type definitions for extraction requests/responses
    │   ├── constants.ts             # Tool-specific constants
    │   ├── retrieval/               # Module for fetching URL content
    │   │   └── executor.ts          # Orchestrates content retrieval with optional crawling
    │   └── extraction/              # Module for analyzing retrieved content
    │       ├── agent.ts             # LLM agent for targeted content extraction
    │       ├── prompt.ts            # Extraction prompt template
    │       ├── schema.ts            # Zod schema for structured extraction output
    │       └── types.ts             # Extraction-specific type definitions
    │
    └── researchOrchestratorTool/    # Module containing the core research pipeline logic
        ├── researchOrchestratorTool.ts # Main tool interface that wraps the orchestrator for the primary agent
        │                            # - Validates inputs and calls orchestrateResearchExecution
        │                            # - Returns structured research results
        │
        ├── researchOrchestrator.ts  # Implements the end-to-end research pipeline for a *single* objective
        │                            # - Called by executeResearchPlanTool for each objective in a plan
        │                            # - New pipeline: Query gen → URL-only search → Deduplication → Full text retrieval → SQA on full text → Analysis → Synthesis
        │                            # - Removed redundant URL consolidation and content retrieval phases
        │
        ├── constants.ts             # Defines shared constants for the research orchestrator tool (e.g., EXA_CATEGORIES)
        │ 
        ├── exaSearch/               # Module for Exa API interaction (search and content retrieval)
        │   ├── executor.ts          # Orchestrates Exa search calls for single research objective (now returns 5 results per query)
        │   ├── exaClient.ts         # Wrapper for Exa SDK - search() for URLs only, getContents() for full text
        │   ├── types.ts             # TypeScript types for Exa search config, hits, and outcomes
        │   └── constants.ts         # Constants for Exa search (numResults: 5, removed highlights/summary options)
        │
        ├── researchStrategy/        # Research plan type definition
        │   └── schema.ts            # Schema defining ResearchPlan structure used throughout system
        │
        ├── queryGeneration/         # Query optimization component
        │   ├── prompt.ts            # Instructions for generating Exa-optimized queries based on focused research objective
        │   ├── schema.ts            # Schema for keyword and neural query arrays
        │   ├── agent.ts             # Logic for processing research objectives into optimized queries
        │   └── types.ts             # Types for query generation input/output
        │
        ├── signalQualityAssessment/ # Module for assessing relevance using FULL TEXT content
        │   ├── agent.ts             # Logic for SQA agent (now evaluates full document text for relevance)
        │   ├── prompt.ts            # Prompt for SQA (simplified - only determines relevance + rationale)
        │   ├── schema.ts            # Simplified schema - just isHighSignal + rationale
        │   └── types.ts             # Simplified types - SQAInput (with fullText) and SQAOutput (passes through fullText)
        │
        ├── contentAnalysis/         # Module for analyzing full text content against research objectives
        │   ├── agent.ts             # Logic for the Content Analysis Agent (analyzes against single research objective)
        │   ├── constants.ts         # Constants for content analysis (e.g., concurrency limits, delays)
        │   ├── types.ts             # TypeScript types for content analysis (direct from SQA output)
        │   ├── schema.ts            # Zod schema for the content analysis agent's structured output
        │   └── prompt.ts            # Prompt for the content analysis AI model (updated for single objective)
        │
        ├── researchConsolidation/   # Module for distilling analyzed documents to essential contributions
        │   ├── agent.ts             # Logic for the Research Consolidation Agent
        │   ├── prompt.ts            # Prompt for the consolidation AI model
        │   ├── schema.ts            # Zod schema for consolidated document structure
        │   └── types.ts             # TypeScript types for consolidation input and output
        │
        └── finalSynthesis/          # Module for synthesizing all research findings into a final, coherent report
            ├── agent.ts             # Logic for the Final Synthesis Agent; consumes consolidated documents to produce a Markdown report
            ├── prompt.ts            # Prompt for the Final Synthesis AI model (no longer uses evaluation context)
            ├── schema.ts            # Zod schema for structured output with reportOutline and reportMarkdown
            └── types.ts             # TypeScript types for the synthesis input (consolidated docs + research plan)