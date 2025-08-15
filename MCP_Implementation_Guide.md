# MCP Server Implementation Guide for executeResearchPlanTool

## Executive Summary

This guide provides a complete implementation roadmap for converting the `executeResearchPlanTool` into a local MCP server that can be used with Claude Code, Claude Desktop, or any MCP-compatible client.

## Technical Architecture Overview

### Current vs Target State

**Current**: Tool integrated within Vercel AI SDK application
**Target**: Standalone MCP server exposing the tool via standardized protocol

### Core Implementation Requirements

## 1. Project Structure & Setup

### Recommended Directory Structure
```
executeResearchPlan-mcp-server/
├── package.json
├── tsconfig.json
├── .env.example
├── src/
│   ├── server.ts              # Main MCP server entry point
│   ├── tools/
│   │   ├── research-executor.ts    # Core tool logic
│   │   └── tool-registry.ts        # MCP tool registration
│   ├── lib/
│   │   ├── exa-client.ts          # Exa API integration
│   │   ├── ai-models.ts           # Vercel AI SDK wrappers
│   │   ├── rate-limiter.ts        # Rate limiting logic
│   │   └── schemas.ts             # Zod schemas
│   ├── config/
│   │   └── environment.ts         # Environment configuration
│   └── utils/
│       ├── logger.ts              # Structured logging
│       └── error-handlers.ts      # Error management
└── dist/                          # Compiled output
```

### Package Dependencies

**Core MCP Dependencies**:
```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "zod": "^3.23.8",
    "zod-to-json-schema": "^3.22.0"
  }
}
```

**Existing Tool Dependencies**:
```json
{
  "dependencies": {
    "ai": "^4.2.0",
    "@ai-sdk/anthropic": "^1.0.0",
    "@ai-sdk/google": "^1.0.0", 
    "@ai-sdk/openai": "^1.0.0",
    "exa-js": "^2.0.0"
  }
}
```

## 2. Core MCP Server Implementation

### Basic Server Setup

```typescript
// src/server.ts
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { executeResearchPlan } from "./tools/research-executor.js";
import { researchPlanSchema } from "./lib/schemas.js";
import { logger } from "./utils/logger.js";

const server = new Server({
  name: "executeResearchPlan-mcp-server",
  version: "1.0.0"
}, {
  capabilities: { 
    tools: {},
    logging: {} 
  }
});

// Tool registration
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{
    name: "executeResearchPlan",
    description: "Execute parallel research objectives with comprehensive analysis and citation generation",
    inputSchema: {
      type: "object",
      properties: {
        researchPlan: {
          type: "array",
          items: {
            type: "object", 
            properties: {
              focusedObjective: { 
                type: "string",
                description: "Clear, focused statement of the specific research objective"
              },
              focusAreas: { 
                type: "array",
                items: { type: "string" },
                description: "Specific aspects or questions to investigate"
              },
              keyEntities: { 
                type: "array", 
                items: { type: "string" },
                description: "Important entities, concepts, or terms central to research"
              },
              recommendedCategories: {
                type: "array",
                items: { 
                  type: "string",
                  enum: ["company", "research paper", "news", "github", "tweet", "movie", "song", "personal site", "pdf", "financial report"]
                },
                description: "Exa content categories most relevant to this objective"
              },
              rationale: { 
                type: "string",
                description: "Brief explanation of why this objective advances overall research"
              },
              timeConstraints: {
                type: "object",
                properties: {
                  startDate: { type: "string", format: "date" },
                  endDate: { type: "string", format: "date" },
                  recencyRequired: { 
                    type: "string", 
                    enum: ["high", "medium", "low"],
                    default: "medium"
                  }
                }
              }
            },
            required: ["focusedObjective", "focusAreas", "keyEntities", "rationale"]
          }
        }
      },
      required: ["researchPlan"]
    }
  }]
}));

// Tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  
  if (name === "executeResearchPlan") {
    try {
      // Validate parameters
      const validated = researchPlanSchema.parse(args);
      
      // Execute research
      const result = await executeResearchPlan(validated.researchPlan);
      
      return {
        content: [{
          type: "text",
          text: result.report
        }]
      };
    } catch (error) {
      logger.error("Research execution failed", { error: error.message });
      return {
        isError: true,
        content: [{
          type: "text", 
          text: `Research execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        }]
      };
    }
  }
  
  throw new Error(`Unknown tool: ${name}`);
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("ExecuteResearchPlan MCP Server started");
}

main().catch(logger.error);
```

## 3. Tool Logic Extraction & Adaptation

### Research Executor Implementation

```typescript
// src/tools/research-executor.ts
import { orchestrateResearchExecution } from "../lib/research-orchestrator.js";
import { logger } from "../utils/logger.js";
import { ResearchPlan } from "../lib/schemas.js";

export interface ResearchPlanResult {
  report: string;
}

export async function executeResearchPlan(
  researchPlan: ResearchPlan[]
): Promise<ResearchPlanResult> {
  logger.info("Starting research plan execution", { 
    objectiveCount: researchPlan.length 
  });
  
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long', 
    day: 'numeric'
  });
  
  let finalReport = '';
  const failedObjectives: { objective: string; error: string }[] = [];
  
  try {
    // Execute research objectives in parallel (port your existing logic)
    const researchPromises = researchPlan.map((objective, index) => {
      const singleResearchPlan = {
        ...objective,
        recommendedCategories: objective.recommendedCategories,
        timeContext: objective.timeConstraints,
      };
      
      return orchestrateResearchExecution(singleResearchPlan, currentDate, index);
    });
    
    const results = await Promise.allSettled(researchPromises);
    
    // Process results (port your existing consolidation logic)
    const reportParts: string[] = [];
    
    results.forEach((result, index) => {
      const objective = researchPlan[index].focusedObjective;
      
      if (result.status === 'fulfilled') {
        const report = result.value.finalSynthesisReport.finalDocument;
        reportParts.push(`## Research Report for Objective: "${objective}"\n\n${report}`);
      } else {
        const errorMessage = result.reason instanceof Error ? result.reason.message : String(result.reason);
        failedObjectives.push({ objective, error: errorMessage });
      }
    });
    
    // Build final report
    if (reportParts.length > 0) {
      finalReport = reportParts.join('\n\n---\n\n');
    }
    
    // Add failed objectives summary if any
    if (failedObjectives.length > 0) {
      const failedSummary = failedObjectives
        .map(({ objective, error }) => `- **"${objective}"**: ${error}`)
        .join('\n');
      
      const failedSection = `## Failed Research Objectives\n\nThe following objectives could not be completed:\n\n${failedSummary}`;
      
      finalReport = finalReport 
        ? `${finalReport}\n\n---\n\n${failedSection}`
        : failedSection;
    }
    
    logger.info("Research plan execution completed", {
      successful: reportParts.length,
      failed: failedObjectives.length
    });
    
    return { report: finalReport };
    
  } catch (error) {
    logger.error("Unexpected error during research execution", { error });
    throw new Error(`Research execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
```

## 4. Dependency Integration Strategy

### Environment Configuration

```typescript
// src/config/environment.ts
import { z } from 'zod';

const envSchema = z.object({
  EXA_API_KEY: z.string(),
  ANTHROPIC_API_KEY: z.string(),
  GOOGLE_AI_API_KEY: z.string(),
  OPENAI_API_KEY: z.string().optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  ENABLE_DETAILED_TRACE_LOGGING: z.enum(['true', 'false']).default('false'),
});

export const config = envSchema.parse(process.env);
```

### AI Model Integration

```typescript
// src/lib/ai-models.ts
import { generateObject } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { openai } from '@ai-sdk/openai';
import { config } from '../config/environment.js';

export async function generateQueriesForObjective(input: any) {
  const { object: result, usage } = await generateObject({
    model: anthropic("claude-sonnet-4-20250514"),
    schema: queryGenerationOutputSchema,
    prompt: getQueryGenerationPrompt(input),
  });
  
  return result;
}

export async function assessSignalQuality(input: any) {
  const { object: result } = await generateObject({
    model: google("gemini-2.0-flash-exp"),
    schema: sqaOutputSchema,
    prompt: getSQAPrompt(input),
  });
  
  return result;
}

// ... other AI model functions
```

### Rate Limiting & Resource Management

```typescript
// src/lib/rate-limiter.ts
export class RateLimiter {
  private queue: (() => void)[] = [];
  private processing = false;
  private readonly interval: number;

  constructor(interval: number) {
    this.interval = interval;
  }

  public async execute<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(() => {
        task().then(resolve).catch(reject);
      });
      this.processNext();
    });
  }

  private processNext() {
    if (this.processing || this.queue.length === 0) return;
    
    this.processing = true;
    const task = this.queue.shift()!;
    task();

    setTimeout(() => {
      this.processing = false;
      this.processNext();
    }, this.interval);
  }
}

// 12.5 requests per second -> 80ms interval
export const exaRateLimiter = new RateLimiter(80);
```

## 5. Error Handling & Resilience

### Comprehensive Error Management

```typescript
// src/utils/error-handlers.ts
export class ResearchError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = 'ResearchError';
  }
}

export class RateLimitError extends ResearchError {
  constructor(message: string, public readonly retryAfter: number) {
    super(message, 'RATE_LIMIT', true);
  }
}

export function handleToolError(error: unknown): string {
  if (error instanceof ResearchError) {
    return `Research failed (${error.code}): ${error.message}`;
  }
  
  if (error instanceof Error) {
    return `Unexpected error: ${error.message}`;
  }
  
  return `Unknown error occurred: ${String(error)}`;
}
```

### Circuit Breaker Pattern

```typescript
// src/utils/circuit-breaker.ts
export class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime: number | null = null;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private readonly failureThreshold: number = 5,
    private readonly timeout: number = 60000
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - (this.lastFailureTime || 0) > this.timeout) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is open');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failureCount = 0;
    this.state = 'closed';
  }

  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'open';
    }
  }
}
```

## 6. Claude Code Integration

### Configuration Setup

**Step 1**: Build and package the MCP server
```bash
npm run build
npm pack  # Creates executeresearchplan-mcp-server-1.0.0.tgz
```

**Step 2**: Configure Claude Code to use the local server
```bash
claude mcp add research-tools --stdio -- node /path/to/dist/server.js
```

**Step 3**: Verify installation
```bash
claude mcp list
# Should show: research-tools
```

### Environment Variables

Create `.env` file:
```bash
EXA_API_KEY=your_exa_api_key
ANTHROPIC_API_KEY=your_anthropic_key
GOOGLE_AI_API_KEY=your_google_key
LOG_LEVEL=info
ENABLE_DETAILED_TRACE_LOGGING=false
```

## 7. Testing & Debugging

### MCP Inspector Usage

```bash
# Test the server standalone
npx @modelcontextprotocol/inspector node dist/server.js

# Opens debugging interface at http://127.0.0.1:6274
```

### Unit Testing Strategy

```typescript
// tests/research-executor.test.ts
import { describe, it, expect, vi } from 'vitest';
import { executeResearchPlan } from '../src/tools/research-executor.js';

describe('Research Executor', () => {
  it('should execute single research objective', async () => {
    const mockPlan = [{
      focusedObjective: "Test objective",
      focusAreas: ["area1"],
      keyEntities: ["entity1"],
      recommendedCategories: ["research paper"],
      rationale: "Test rationale"
    }];
    
    const result = await executeResearchPlan(mockPlan);
    expect(result.report).toContain("Research Report");
  });
});
```

## 8. Deployment Considerations

### Production Checklist

- [ ] **Environment Variables**: All API keys configured securely
- [ ] **Error Handling**: Comprehensive error boundaries implemented
- [ ] **Rate Limiting**: Exa API limits respected (12.5 QPS)
- [ ] **Logging**: Structured logging with appropriate levels
- [ ] **Testing**: Unit tests for core functionality
- [ ] **Documentation**: Clear setup and usage instructions
- [ ] **Performance**: Resource usage monitoring implemented

### Monitoring & Observability

```typescript
// src/utils/logger.ts
import { createLogger, format, transports } from 'winston';

export const logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    new transports.Console(),
    new transports.File({ filename: 'mcp-server.log' })
  ]
});
```

## Key Implementation Insights

### Critical Success Factors

1. **Schema Compatibility**: Use Zod v3 for MCP compatibility; convert to JSON Schema for tool registration
2. **Dependency Isolation**: Extract all tool dependencies into standalone modules 
3. **Error Resilience**: Implement circuit breakers and graceful degradation for external API calls
4. **Resource Management**: Maintain rate limiting and cleanup patterns from original implementation
5. **Type Safety**: Preserve strong typing throughout the MCP integration layer

### Performance Considerations

- **Concurrent Operations**: Maintain parallel research execution capabilities
- **Memory Management**: Implement proper cleanup for long-running operations  
- **API Efficiency**: Preserve Exa API optimization patterns (search → content separation)
- **Caching Strategy**: Consider implementing result caching for repeated queries

## Conclusion

This implementation guide provides a complete roadmap for converting the `executeResearchPlanTool` into a production-ready MCP server. The approach preserves all existing functionality while adding the standardized MCP interface that enables universal compatibility with AI clients.

The key insight is that MCP doesn't fundamentally change the tool logic—it provides a universal interface wrapper that makes sophisticated research capabilities accessible to any MCP-compatible AI system.

### Sources

1. [MCP SDK TypeScript Documentation](https://github.com/modelcontextprotocol/typescript-sdk)
2. [Anthropic Claude Desktop MCP Configuration](https://support.anthropic.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)
3. [Vercel AI SDK MCP Integration](https://ai-sdk.dev/cookbook/node/mcp-tools)
4. [MCP Error Handling Best Practices](https://modelcontextprotocol.io/legacy/tools/debugging)
5. [Exa MCP Server Reference Implementation](https://github.com/exa-labs/exa-mcp-server)
6. [MCP Specification 2025](https://spec.modelcontextprotocol.io/)
7. [Claude Code MCP Documentation](https://docs.anthropic.com/en/docs/claude-code/mcp)
8. [MCP Inspector Tool](https://github.com/modelcontextprotocol/inspector)
9. [Circuit Breaker Pattern Implementation](https://www.marktechpost.com/2025/07/23/7-mcp-server-best-practices-for-scalable-ai-integrations-in-2025/)
10. [Structured Logging Best Practices](https://dev.to/saleor/dynamic-configuration-for-mcp-servers-using-environment-variables-2a0o)