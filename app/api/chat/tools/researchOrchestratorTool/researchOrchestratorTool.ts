// app/api/chat/tools/researchOrchestratorTool/researchOrchestratorTool.ts

import { tool } from "ai";
import { z } from "zod";
import { orchestrateResearchExecution } from "./researchOrchestrator";
import { getLogger } from '../../lib/traceLogger';
import { EXA_CATEGORIES } from './constants';
import type { ResearchPlan } from './researchStrategy/schema';

const TOOL_NAME = 'researchOrchestratorTool';

export const researchOrchestratorTool = tool({
  description: 'Executes focused research pipeline with targeted queries. Returns a markdown report with inline citations.',
  
  parameters: z.object({
    focusedObjective: z.string()
      .describe("Clear, focused statement of the specific research objective for this iteration"),
    
    focusAreas: z.array(z.string())
      .describe("Specific aspects or questions to investigate for this focused objective"),
      
    keyEntities: z.array(z.string())
      .describe("Important entities, concepts, or terms central to this research objective"),
      
    recommendedCategories: z.array(z.string())
      .describe("Exa content categories most relevant to this research objective"),
      
    rationale: z.string()
      .describe("Brief explanation of why this specific objective will advance the overall research"),
      
    timeConstraints: z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      recencyRequired: z.enum(['high', 'medium', 'low']).default('medium')
    }).optional()
      .describe("Temporal constraints for the research if applicable")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    const { focusedObjective, focusAreas, keyEntities, recommendedCategories, rationale, timeConstraints } = args;
    console.log(`
### Executing ${TOOL_NAME} ###
Focused Objective: ${focusedObjective}
Focus Areas: ${focusAreas.length} areas defined
Key Entities: ${keyEntities.join(', ')}
Categories: ${recommendedCategories.join(', ')}
Rationale: ${rationale}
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
      // Create a simplified research plan structure directly from the args
      // Cast recommendedCategories to the proper enum type
      const researchPlan: ResearchPlan = {
        focusedObjective: focusedObjective,
        focusAreas: focusAreas,
        keyEntities: keyEntities,
        recommendedCategories: recommendedCategories as (typeof EXA_CATEGORIES)[number][],
        rationale: rationale,
        timeContext: timeConstraints
      };
      
      logger?.logToolInternalStep(TOOL_NAME, 'RESEARCH_PLAN_CREATED', {
        focusedObjective: researchPlan.focusedObjective,
        focusAreasCount: researchPlan.focusAreas.length,
        keyEntitiesCount: researchPlan.keyEntities.length,
        categoriesCount: researchPlan.recommendedCategories.length
      });
      
      console.log(`[${TOOL_NAME}] Starting focused research execution...`);
      
      // Execute research orchestration with the simplified plan
      const executionResult = await orchestrateResearchExecution(
        researchPlan,
        formattedDate
      );
      
      logger?.logToolInternalStep(TOOL_NAME, 'ORCHESTRATION_COMPLETE', {
        hasFinalSynthesis: !!executionResult.finalSynthesisReport,
        reportLength: executionResult.finalSynthesisReport.finalDocument.length
      });
      
      console.log(`[${TOOL_NAME}] Research orchestration completed`);
      console.log(`   - Final synthesis: Generated`);
      console.log(`   - Report length: ${executionResult.finalSynthesisReport.finalDocument.length} characters`);
      
      // Prepare and validate result
      if (!executionResult.finalSynthesisReport) {
        throw new Error('Research completed but no final synthesis was generated');
      }
      
      result = executionResult.finalSynthesisReport.finalDocument;
      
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