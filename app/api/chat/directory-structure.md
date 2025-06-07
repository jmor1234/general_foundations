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
        ├── researchOrchestrator.ts  # Implements the end-to-end research pipeline for a *single* objective
        │                            # - Called by executeResearchPlanTool for each objective in a plan
        │                            # - Orchestrates query generation, Exa search, SQA, content retrieval, analysis, consolidation, and synthesis
        │
        ├── constants.ts             # Defines shared constants for the research orchestrator tool (e.g., EXA_CATEGORIES)
        │ 
        ├── exaSearch/               # Module for Exa API interaction (initial search phase and content retrieval)
        │   ├── executor.ts          # Orchestrates Exa search calls for single research objective
        │   ├── exaClient.ts         # Wrapper for Exa SDK (exa-js) client. Includes functions for searchAndContents and getContents (full text)
        │   ├── types.ts             # TypeScript types for Exa search config, hits, and outcomes (updated for single objective)
        │   └── constants.ts         # Constants for Exa search (e.g., default options, delay)
        │
        ├── contentRetrieval/        # Module for retrieving full textual content of high-signal URLs
        │   ├── executor.ts          # Orchestrates batch retrieval of full text from Exa for a list of URLs.
        │   ├── types.ts             # TypeScript types for content retrieval inputs (e.g., list of consolidated URLs) and outputs (e.g., URL with its full text and original SQA context).
        │   └── constants.ts         # Constants for content retrieval (e.g., Exa call concurrency limits for getContents, delays).
        │
        ├── researchStrategy/        # Research plan type definition
        │   └── schema.ts            # Schema defining ResearchPlan structure used throughout system
        │
        └── queryGeneration/         # Query optimization component
            ├── prompt.ts            # Instructions for generating Exa-optimized queries based on focused research objective
            ├── schema.ts            # Schema for keyword and neural query arrays
            ├── agent.ts             # Logic for processing research objectives into optimized queries
            └── types.ts             # Types for query generation input/output
        └── signalQualityAssessment/ # Module for assessing relevance of initial Exa results
            ├── agent.ts             # Logic for the SQA agent (evaluates highlights/summaries against research objective)
            ├── prompt.ts            # Prompt for the SQA AI model (updated for single objective)
            ├── schema.ts            # Zod schema for the SQA agent's structured output
            └── types.ts             # TypeScript types for SQA input and output (uses researchObjective)
        │
        └── contentAnalysis/         # Module for analyzing full text content against research objectives
            ├── agent.ts             # Logic for the Content Analysis Agent (analyzes against single research objective)
            ├── constants.ts         # Constants for content analysis (e.g., concurrency limits, delays)
            ├── types.ts             # TypeScript types for content analysis (uses single researchObjective)
            ├── schema.ts            # Zod schema for the content analysis agent's structured output
            └── prompt.ts            # Prompt for the content analysis AI model (updated for single objective)
        │
        └── researchConsolidation/   # Module for distilling analyzed documents to essential contributions
            ├── agent.ts             # Logic for the Research Consolidation Agent
            ├── prompt.ts            # Prompt for the consolidation AI model
            ├── schema.ts            # Zod schema for consolidated document structure
            └── types.ts             # TypeScript types for consolidation input and output
        │
        └── finalSynthesis/          # Module for synthesizing all research findings into a final, coherent report.
            ├── agent.ts             # Logic for the Final Synthesis Agent; consumes consolidated documents to produce a Markdown report.
            ├── prompt.ts            # Prompt for the Final Synthesis AI model (no longer uses evaluation context).
            ├── schema.ts            # Zod schema for structured output with reportOutline and reportMarkdown.
            └── types.ts             # TypeScript types for the synthesis input (consolidated docs + research plan).


    