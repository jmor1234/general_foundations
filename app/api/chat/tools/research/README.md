

# Research Agent Architecture

This directory contains a comprehensive research agent capable of executing multi-stage web research with clarification interactions, thorough evaluation, and summarization.

## Architecture Overview

The research agent follows a modular, phase-based design pattern, dividing the research process into discrete stages that operate on a shared state object. This architecture enables:

- **Clear Separation of Concerns**: Each component has a single responsibility
- **Maintainable Code**: Changes to one phase won't impact others
- **Extensibility**: New capabilities can be added without redesigning the system
- **Testability**: Components can be tested in isolation

```
research/
  ├── index.ts                  # Main export and orchestration
  │
  ├── clarification/            # Clarification phase
  │   ├── phase.ts              # Clarification logic
  │   └── prompts.ts            # Prompts for clarification
  │
  ├── search/                   # Search phase
  │   ├── phase.ts              # Search logic
  │   ├── prompts.ts            # Prompts for search
  │   ├── service.ts            # Search service abstraction
  │   └── evaluators/           # Modularized result evaluation
  │       ├── index.ts          # Re-exports all evaluator functions
  │       ├── prompts.ts        # Prompt templates for evaluations
  │       ├── filter.ts         # Result filtering functionality
  │       └── assessment.ts     # Result assessment functionality
  │
  ├── summary/                  # Summary phase
  │   ├── phase.ts              # Summary generation
  │   └── prompts.ts            # Prompts for summarization
  │
  └── shared/                   # Shared components
      ├── types.ts              # Type definitions
      ├── utils.ts              # Utility functions
      └── logging.ts            # Structured logging system
```

## Process Flow

### 1. Initialization
The research agent creates or restores a `ResearchContext` object that will track the entire research process.

### 2. Clarification Phase
- Assesses if clarification is needed to refine the query
- Generates contextually appropriate clarification questions
- Processes user responses to these questions
- Continues until sufficient clarity is achieved for effective searching
- May be skipped for unambiguous queries

### 3. Search Phase
- **Depth Analysis**: Determines search depth based on question complexity (2-4 searches)
- **Query Generation**: Creates diverse search queries with appropriate search types
- **Execution**: Runs searches via the service abstraction layer
- **Filtering**: Evaluates each result for relevance using smaller models
- **Content Synthesis**: Extracts and summarizes key information from results
- **Assessment**: Evaluates if additional searches are needed based on information gaps
- **Iteration**: Can conduct up to 5 search rounds with increasing specificity
- **Optimization**: Implements diminishing returns detection to avoid unnecessary searches

### 4. Summary Phase
- Creates a structured knowledge representation from all findings
- Generates a comprehensive research summary with citations
- Returns the complete research package with sources

## State Management

The `ResearchContext` object serves as the central state container that:

- **Persists Throughout the Process**: Maintains continuity across all phases
- **Stores Interim Results**: Keeps track of all search queries, results, and assessments
- **Enables Serialization**: Can be converted to JSON and restored between API calls
- **Tracks Phase Transitions**: Contains the current phase and related state
- **Preserves History**: Maintains a record of all clarification exchanges and search rounds

## Key Components

### Core Components
- **ResearchContext**: Central state object that tracks the entire research process
- **Phase Modules**: Each phase handles a specific part of the research workflow
- **Service Abstraction**: Decouples search implementation from the research logic

### Evaluator Components
- **Filter Module**: Evaluates and filters search results for relevance
- **Assessment Module**: Determines if additional searches are needed
- **Prompt Templates**: Structured instructions for evaluation LLM calls

### Utility Components
- **Shared Types**: Common type definitions used across the system
- **Utility Functions**: Helpers for date formatting, promise management, etc.
- **Staggered Execution**: Utilities for managing API rate limits
- **Structured Logging**: Comprehensive logging system with levels, timing metrics, and visualization helpers

## Logging System

The research agent includes a robust logging system that provides:

- **Log Levels**: (DEBUG, INFO, WARN, ERROR) for controlling verbosity
- **Visual Structure**: Clear phase headers and sub-phase indicators for improved readability
- **Timing Information**: Performance metrics for key operations
- **Knowledge State Visualization**: Clear display of what's known and what's missing
- **Search Strategy Logging**: Visualization of query generation and reasoning
- **Error Context**: Detailed error logs with context for debugging
- **Progress Tracking**: Status updates throughout the research process

## Error Handling

The system implements robust error handling at multiple levels:

- **Graceful Degradation**: When major components fail, the system falls back to simpler alternatives
- **Error Isolation**: Failures in one component won't crash the entire system
- **Safe Defaults**: If evaluations fail, the system "fails open" to avoid losing information
- **Comprehensive Logging**: All errors are logged with context and stack traces for debugging
- **Maximum Search Limit**: Prevents infinite loops in the search phase
- **Timed Operations**: Tracks operation duration and reports failures with timing information

## Basic Usage

```typescript
const result = await researchAgent({
  conversationContext: "Brief summary of conversation context",
  currentIntent: "User's specific question or intent"
});
```

## Advanced Usage

### Multi-Round Clarification

```typescript
// First round
const initialResult = await researchAgent({
  conversationContext: "Discussion about renewable energy",
  currentIntent: "What are the latest developments in solar technology?"
});

// If clarification is needed
if (initialResult.status === 'needs_clarification') {
  // Present questions to user and collect responses
  const userResponses = ["Focusing on residential applications", "Within the last 2 years"];
  
  // Continue with clarification responses
  const followupResult = await researchAgent({
    conversationContext: "Discussion about renewable energy",
    currentIntent: "What are the latest developments in solar technology?",
    clarificationResponses: userResponses,
    previousResearchState: initialResult.researchState
  });
}
```

### Handling Results

The agent will return one of three result types:

```typescript
// Clarification needed
{
  status: 'needs_clarification',
  questions: string[],           // Questions to ask the user
  clarificationRound: number,    // Current round number
  totalRounds: number,           // Total rounds so far
  researchState: string          // Serialized state to restore context
}

// Research complete
{
  status: 'complete',
  searchRounds: Array<{...}>,    // Details about each search round
  searchResults: Array<{...}>,   // Raw search results
  researchSummary: string,       // Final comprehensive summary
  clarificationExchange: {...}   // Record of clarification interactions
}

// Error occurred
{
  status: 'error',
  error: string                  // Error message
}
``` 