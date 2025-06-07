import { tool } from 'ai';
import { z } from 'zod';
import { orchestrateResearchExecution } from '../researchOrchestratorTool/researchOrchestrator';
import { getLogger } from '../../lib/traceLogger';
import { EXA_CATEGORIES } from '../researchOrchestratorTool/constants';
import type { ResearchPlan } from '../researchOrchestratorTool/researchStrategy/schema';

// Define the structure for analysis recommendations
interface AnalysisRecommendation {
  dataDescription: string;
  sourceUrl: string;
  data: string | Record<string, unknown> | unknown[];
  potentialInsights: string;
  suggestedApproach: string;
}

// Define the structured return type
interface ResearchPlanResult {
  report: string;
  analysisRecommendations?: AnalysisRecommendation[];
}

const TOOL_NAME = 'executeResearchPlanTool';

// This is the schema for a single research objective, consistent with the previous tool.
const researchObjectiveSchema = z.object({
  focusedObjective: z.string().describe('Clear, focused statement of the specific research objective for this iteration'),
  focusAreas: z.array(z.string()).describe('Specific aspects or questions to investigate for this focused objective'),
  keyEntities: z.array(z.string()).describe('Important entities, concepts, or terms central to this research objective'),
  recommendedCategories: z.array(z.string()).describe('Exa content categories most relevant to this research objective'),
  rationale: z.string().describe('Brief explanation of why this specific objective will advance the overall research'),
  timeConstraints: z
    .object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      recencyRequired: z.enum(['high', 'medium', 'low']).default('medium'),
    })
    .optional()
    .describe('Temporal constraints for the research if applicable'),
});

export const executeResearchPlanTool = tool({
  description: 'Executes a research plan consisting of one or more focused objectives. Executes objectives in parallel when multiple are provided.',
  parameters: z.object({
    researchPlan: z
      .array(researchObjectiveSchema)
      .describe(
        'An array of one or more research objectives. If multiple objectives are provided, they will be executed in parallel to improve efficiency. For sequential tasks, provide an array with a single objective.'
      ),
  }),
  execute: async ({ researchPlan }) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, { planSize: researchPlan.length });

    const currentDate = new Date();
    const formattedDate = currentDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    console.log(`\n### Executing ${TOOL_NAME} with ${researchPlan.length} objective(s) ###`);
    if (researchPlan.length > 1) {
      console.log(`   -> Objectives will be executed in parallel.`);
    }

    let finalReport = '';
    const allAnalysisRecommendations: AnalysisRecommendation[] = [];
    let error: unknown = null;

    try {
      const researchPromises = researchPlan.map((objective, index) => {
        // Cast recommendedCategories to the proper enum type
        const singleResearchPlan: ResearchPlan = {
          ...objective,
          recommendedCategories: objective.recommendedCategories as (typeof EXA_CATEGORIES)[number][],
          timeContext: objective.timeConstraints,
        };

        console.log(`  [Objective ${index + 1}/${researchPlan.length}] Starting: "${objective.focusedObjective.substring(0, 100)}..."`);
        logger?.logToolInternalStep(TOOL_NAME, `START_PARALLEL_OBJECTIVE_${index}`, { objective: objective.focusedObjective });
        
        return orchestrateResearchExecution(singleResearchPlan, formattedDate, index);
      });

      const results = await Promise.all(researchPromises);

      console.log(`\n### ${TOOL_NAME} - All objectives completed. Consolidating reports. ###`);

      // Collect reports and analysis recommendations
      const reportParts: string[] = [];
      
      results.forEach((result, index) => {
        const objective = researchPlan[index].focusedObjective;
        const report = result.finalSynthesisReport.finalDocument;
        
        // Add report to parts
        reportParts.push(`## Research Report for Objective: "${objective}"\n\n${report}`);
        
        // Collect analysis recommendations if present
        if (result.finalSynthesisReport.analysisRecommendations) {
          allAnalysisRecommendations.push(...result.finalSynthesisReport.analysisRecommendations);
        }
        
        console.log(`  -> Report for objective "${objective.substring(0, 50)}..." is ${report.length} chars.`);
        logger?.logToolInternalStep(TOOL_NAME, `CONSOLIDATE_REPORT_${index}`, {
          objective: objective,
          reportLength: report.length,
          hasRecommendations: !!result.finalSynthesisReport.analysisRecommendations
        });
      });
      
      finalReport = reportParts.join('\n\n---\n\n');

      console.log(`[${TOOL_NAME}] Successfully consolidated all research reports. Total analysis recommendations: ${allAnalysisRecommendations.length}`);
    } catch (e) {
      error = e;
      console.error(`[${TOOL_NAME}] Error during parallel execution:`, e);
      finalReport = `An error occurred during research plan execution: ${e instanceof Error ? e.message : String(e)}`;
      // Re-throw to ensure the tool call is marked as failed
      throw new Error(finalReport);
    } finally {
      logger?.logToolCallEnd(TOOL_NAME, { 
        finalReportLength: finalReport.length,
        recommendationsCount: allAnalysisRecommendations.length 
      }, error);
    }

    console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
    
    // Return structured result
    const result: ResearchPlanResult = {
      report: finalReport,
      analysisRecommendations: allAnalysisRecommendations.length > 0 ? allAnalysisRecommendations : undefined
    };
    
    return result;
  },
}); 