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
        ├── researchOrchestrator.ts  # Coordinates research execution phases: query generation, initial Exa search, signal quality assessment, URL consolidation, comprehensive content retrieval, content analysis, and an initial call to the iterative refinement agent for evaluation.
        │                            # - Orchestrates query generation, initial Exa search, signal quality assessment, URL consolidation, and comprehensive content retrieval.
        │                            # - Future: Will coordinate further research stages like content analysis and synthesis.
        │
        ├── researchOrchestratorTool.ts  # Tool interface for complete research execution
        │                                 # - Wraps the entire research pipeline for Primary Agent use
        │                                 # - Combines strategy generation and orchestration
        │                                 # - Returns final synthesis report to user
        │
        ├── constants.ts             # Defines shared constants for the research orchestrator tool (e.g., EXA_CATEGORIES)
        │ 
        ├── exaSearch/               # Module for Exa API interaction (initial search phase and content retrieval)
        │   ├── executor.ts          # Orchestrates initial Exa search calls for highlights/summaries.
        │   ├── exaClient.ts         # Wrapper for Exa SDK (exa-js) client. Includes functions for searchAndContents and getContents (full text).
        │   ├── types.ts             # TypeScript types for Exa search config, hits, and outcomes.
        │   └── constants.ts         # Constants for Exa search (e.g., default options, delay).
        │
        ├── contentRetrieval/        # Module for retrieving full textual content of high-signal URLs
        │   ├── executor.ts          # Orchestrates batch retrieval of full text from Exa for a list of URLs.
        │   ├── types.ts             # TypeScript types for content retrieval inputs (e.g., list of consolidated URLs) and outputs (e.g., URL with its full text and original SQA context).
        │   └── constants.ts         # Constants for content retrieval (e.g., Exa call concurrency limits for getContents, delays).
        │
        ├── researchStrategy/        # Research planning component
        │   ├── prompt.ts            # Prompt for generating strategic research plans
        │   ├── schema.ts            # Schema defining research plan structure
        │   └── agent.ts             # Contains both the researchStrategyTool (for external calls) 
        │                            # and generateResearchStrategy function (for internal use)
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
        │
        └── contentAnalysis/         # Module for analyzing full text content against research objectives
            ├── agent.ts             # Logic for the Content Analysis Agent (analyzes full text against objectives).
            ├── constants.ts         # Constants for content analysis (e.g., concurrency limits, delays).
            ├── types.ts             # TypeScript types for content analysis input and output.
            ├── schema.ts            # Zod schema for the content analysis agent's structured output.
            └── prompt.ts            # Prompt for the content analysis AI model (outline structure).
        │
        └── iterativeRefinement/     # Module for evaluating research completeness and deciding on further iterations.
            ├── agent.ts             # Logic for the Iterative Refinement Evaluation Agent; assesses consolidated findings against the research plan, identifies gaps, and determines if further research iterations are needed or if research should conclude based on sufficiency or diminishing returns.
            ├── prompt.ts            # Prompt for the Iterative Refinement AI model.
            ├── schema.ts            # Zod schema for the Iterative Refinement agent's input and output.
            └── types.ts             # TypeScript types for Iterative Refinement input and output.
        │
        └── refinedResearchStrategy/ # Module for generating a new, targeted research plan based on feedback from iterative refinement.
            ├── agent.ts             # Logic for the Refined Research Strategy Agent; consumes evaluation feedback to create a new ResearchPlan.
            ├── prompt.ts            # Prompt for the Refined Research Strategy AI model.
            ├── schema.ts            # Re-exports the researchPlannerSchema to ensure output consistency with the initial ResearchPlan.
            └── types.ts             # TypeScript types for the input to the refined research strategy agent.
        │
        └── finalSynthesis/          # Module for synthesizing all research findings into a final, coherent report.
            ├── agent.ts             # Logic for the Final Synthesis Agent; consumes all analyzed documents and evaluation context to produce a Markdown report.
            ├── prompt.ts            # Prompt for the Final Synthesis AI model.
            ├── schema.ts            # Zod schema for the (optional) structured output of the synthesis, e.g., { reportMarkdown: string }.
            └── types.ts             # TypeScript types for the input to the final synthesis agent.


    