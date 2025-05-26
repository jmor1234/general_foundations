// app/api/chat/tools/researchOrchestratorTool/researchOrchestratorTool.ts

import { tool } from "ai";
import { z } from "zod";
import { generateResearchStrategy } from "./researchStrategy/agent";
import { orchestrateResearchExecution } from "./researchOrchestrator";
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'researchOrchestratorTool';

export const researchOrchestratorTool = tool({
  description: 'Executes comprehensive multi-phase research pipeline for complex, nuanced topics. Returns a detailed markdown report with inline citations.',
  
  parameters: z.object({
    query: z.string()
      .describe("The user's primary research request or question"),
    context: z.string()
      .describe("Additional information, constraints, or clarifications"),
    conversationHistory: z.array(z.object({
      role: z.string(),
      content: z.string()
    }))
      .optional()
      .describe("Prior messages for additional context")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    const { query, context, conversationHistory } = args;
    console.log(`
### Executing ${TOOL_NAME} ###
Query: ${query}
Context: ${context}
Conversation History: ${conversationHistory ? 'Provided' : 'None'}
`);

    // Generate consistent timestamp for all operations
    const currentDate = new Date();
    const formattedDate = currentDate.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    
    let error: unknown = null;
    let result: string | null = null;
    
    try {
      // Step 1: Generate research strategy
      console.log(`[${TOOL_NAME}] Step 1: Generating research strategy...`);
      logger?.logToolInternalStep(TOOL_NAME, 'GENERATING_STRATEGY', { 
        query: args.query,
        currentDate: formattedDate
      });
      
      const researchPlan = await generateResearchStrategy(args, formattedDate);
      
      logger?.logToolInternalStep(TOOL_NAME, 'STRATEGY_GENERATED', {
        mainObjective: researchPlan.mainObjective,
        researchType: researchPlan.researchType,
        subAgentCount: researchPlan.subAgents.length,
        subAgents: researchPlan.subAgents.map(agent => ({
          id: agent.id,
          objective: agent.objective
        }))
      });
      
      console.log(`[${TOOL_NAME}] Research strategy generated successfully`);
      console.log(`   - Type: ${researchPlan.researchType}`);
      console.log(`   - Main Objective: ${researchPlan.mainObjective}`);
      console.log(`   - Sub-agents: ${researchPlan.subAgents.length}`);
      
      // Step 2: Execute research orchestration
      console.log(`[${TOOL_NAME}] Step 2: Starting research orchestration...`);
      logger?.logToolInternalStep(TOOL_NAME, 'STARTING_ORCHESTRATION', {
        researchType: researchPlan.researchType,
        mainObjective: researchPlan.mainObjective
      });
      
      const executionResult = await orchestrateResearchExecution(
        researchPlan,
        formattedDate
      );
      
      logger?.logToolInternalStep(TOOL_NAME, 'ORCHESTRATION_COMPLETE', {
        iterationsUsed: executionResult.iterationCount || 1,
        hasFinalSynthesis: !!executionResult.finalSynthesisReport,
        analyzedDocumentCount: executionResult.analyzedDocuments.length,
        highSignalUrlCount: executionResult.highSignalSqaItems.length
      });
      
      console.log(`[${TOOL_NAME}] Research orchestration completed`);
      console.log(`   - Iterations used: ${executionResult.iterationCount || 1}`);
      console.log(`   - Documents analyzed: ${executionResult.analyzedDocuments.length}`);
      console.log(`   - Final synthesis: ${executionResult.finalSynthesisReport ? 'Generated' : 'Not generated'}`);
      
      // Step 3: Prepare and validate result
      if (!executionResult.finalSynthesisReport) {
        throw new Error('Research completed but no final synthesis was generated');
      }
      
      result = executionResult.finalSynthesisReport.reportMarkdown;
      
      console.log(`[${TOOL_NAME}] Successfully generated final research report`);
      
    } catch (e) {
      error = e;
      console.error(`[${TOOL_NAME}] Error during execution:`, e);
      throw new Error(`Research orchestration failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      logger?.logToolCallEnd(TOOL_NAME, result, error);
    }
    
    console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
    return result;
  }
});