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
    const failedObjectives: { objective: string; error: string }[] = [];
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

      const results = await Promise.allSettled(researchPromises);

      console.log(`\n### ${TOOL_NAME} - All objectives completed. Consolidating reports. ###`);

      // Collect reports and analysis recommendations
      const reportParts: string[] = [];
      
      results.forEach((result, index) => {
        const objective = researchPlan[index].focusedObjective;
        
        if (result.status === 'fulfilled') {
          const report = result.value.finalSynthesisReport.finalDocument;
          
          // Add report to parts
          reportParts.push(`## Research Report for Objective: "${objective}"\n\n${report}`);
          
          // Collect analysis recommendations if present
          if (result.value.finalSynthesisReport.analysisRecommendations) {
            allAnalysisRecommendations.push(...result.value.finalSynthesisReport.analysisRecommendations);
          }
          
          console.log(`  ✅ Report for objective "${objective.substring(0, 50)}..." is ${report.length} chars.`);
          logger?.logToolInternalStep(TOOL_NAME, `CONSOLIDATE_REPORT_${index}`, {
            objective: objective,
            reportLength: report.length,
            hasRecommendations: !!result.value.finalSynthesisReport.analysisRecommendations,
            status: 'success'
          });
        } else {
          // Handle failed objectives
          const errorMessage = result.reason instanceof Error ? result.reason.message : String(result.reason);
          failedObjectives.push({ objective, error: errorMessage });
          
          console.log(`  ❌ Failed objective "${objective.substring(0, 50)}...": ${errorMessage}`);
          logger?.logToolInternalStep(TOOL_NAME, `CONSOLIDATE_REPORT_${index}`, {
            objective: objective,
            error: errorMessage,
            status: 'failed'
          });
        }
      });
      
      // Build final report with both successful and failed objectives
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
      
      // If all objectives failed, provide a meaningful message
      if (reportParts.length === 0 && failedObjectives.length > 0) {
        finalReport = `## Research Plan Execution Summary\n\nAll research objectives failed. Please review the errors above and consider refining your search criteria.\n\n${finalReport}`;
      }

      console.log(`[${TOOL_NAME}] Consolidation complete. Successful: ${reportParts.length}, Failed: ${failedObjectives.length}, Recommendations: ${allAnalysisRecommendations.length}`);
    } catch (e) {
      error = e;
      console.error(`[${TOOL_NAME}] Unexpected error during execution:`, e);
      // Don't re-throw - return an error report instead
      finalReport = `## Unexpected Error During Research Plan Execution\n\nAn unexpected error occurred: ${e instanceof Error ? e.message : String(e)}\n\nThis typically indicates a system issue rather than a problem with your research objectives.`;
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