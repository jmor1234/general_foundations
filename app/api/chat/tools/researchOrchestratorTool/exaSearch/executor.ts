// app/api/chat/tools/researchOrchestratorTool/exaSearch/executor.ts

import { getLogger } from '../../../lib/traceLogger';
import { ResearchPlan } from '../researchStrategy/schema';
import { SubAgentGeneratedQueries } from '../researchOrchestrator';
import {
  defaultExaSearchOptions,
  CONCURRENT_EXA_CALLS_LIMIT,
  DELAY_BETWEEN_CONCURRENT_BATCHES_MS
} from './constants';
import { searchExa } from './exaClient';
import {
  ExaSearchConfig,
  SingleExaQueryOutcome,
  OrchestrateInitialExaSearchInput,
  ExaSearchHit,
  ExaCategory
} from './types';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface ExaExecutionTask {
  subAgentId: string;
  subAgentObjective: string;
  originalQuery: string;
  queryType: 'keyword' | 'neural';
  recommendedCategory?: ExaCategory;
  timeContext?: ResearchPlan['timeContext'];
}

export async function orchestrateInitialExaSearch(
  { generatedQueriesPerSubAgent, researchPlan }: OrchestrateInitialExaSearchInput
): Promise<SingleExaQueryOutcome[]> {
  const logger = getLogger();
  const allQueryOutcomes: SingleExaQueryOutcome[] = [];
  const phaseName = 'ExaInitialSearchPhase';

  logger?.logToolInternalStep('ResearchOrchestrator', `START_${phaseName.toUpperCase()}`, {
    totalSubAgentsToProcess: generatedQueriesPerSubAgent.length,
    researchMainObjective: researchPlan.mainObjective,
    concurrencyLimit: CONCURRENT_EXA_CALLS_LIMIT,
  });
  console.log(`\n🔄 [ResearchOrchestrator] Starting ${phaseName} for ${generatedQueriesPerSubAgent.length} sub-agents. Concurrency: ${CONCURRENT_EXA_CALLS_LIMIT} calls per batch.`);

  // 1. Flatten all queries into a single list of tasks
  const allTasksToExecute: ExaExecutionTask[] = [];
  for (const subAgentData of generatedQueriesPerSubAgent) {
    const correspondingPlanSubAgent = researchPlan.subAgents.find(sa => sa.id === subAgentData.subAgentId);
    const taskBase = {
      subAgentId: subAgentData.subAgentId,
      subAgentObjective: subAgentData.objective,
      recommendedCategory: correspondingPlanSubAgent?.recommendedCategories?.[0],
      timeContext: researchPlan.timeContext,
    };
    subAgentData.keywordQueries.forEach(q => 
      allTasksToExecute.push({ ...taskBase, originalQuery: q, queryType: 'keyword' })
    );
    subAgentData.neuralQueries.forEach(q => 
      allTasksToExecute.push({ ...taskBase, originalQuery: q, queryType: 'neural' })
    );
  }
  
  console.log(`  ➡️ Total queries to execute across all sub-agents: ${allTasksToExecute.length}`);

  // 2. Process tasks in chunks with concurrency
  for (let i = 0; i < allTasksToExecute.length; i += CONCURRENT_EXA_CALLS_LIMIT) {
    const chunk = allTasksToExecute.slice(i, i + CONCURRENT_EXA_CALLS_LIMIT);
    console.log(`    🌀 [${phaseName}] Processing chunk ${Math.floor(i / CONCURRENT_EXA_CALLS_LIMIT) + 1} of ${Math.ceil(allTasksToExecute.length / CONCURRENT_EXA_CALLS_LIMIT)}. Chunk size: ${chunk.length}`);

    const promisesInChunk = chunk.map(async (task) => {
      const currentExaConfig: ExaSearchConfig = {
        query: task.originalQuery,
        type: task.queryType,
        numResults: defaultExaSearchOptions.numResults,
        contents: {
          highlights: defaultExaSearchOptions.contents.highlights,
          summary: defaultExaSearchOptions.contents.summary,
          livecrawl: defaultExaSearchOptions.contents.livecrawl,
        },
        category: task.recommendedCategory,
        startPublishedDate: task.timeContext?.startDate,
        endPublishedDate: task.timeContext?.endDate,
      };

      logger?.logToolInternalStep('ResearchOrchestrator', 'PREPARE_EXA_CALL', {
        subAgentId: task.subAgentId,
        query: task.originalQuery,
        queryType: task.queryType,
        config: {
          ...currentExaConfig,
          contents: {
            highlights: !!currentExaConfig.contents.highlights,
            summary: !!currentExaConfig.contents.summary,
            livecrawl: currentExaConfig.contents.livecrawl,
          }
        }
      });
      console.log(`      🚀 [${phaseName}] Preparing ${task.queryType} query for ${task.subAgentId}: "${task.originalQuery.substring(0, 50)}..."`);

      try {
        const useAutopromptFlag = task.queryType === 'neural';
        const results: ExaSearchHit[] = await searchExa(currentExaConfig, useAutopromptFlag);
        
        logger?.logToolInternalStep('ResearchOrchestrator', 'EXA_API_CALL_SUCCESS', {
          subAgentId: task.subAgentId,
          query: task.originalQuery,
          queryType: task.queryType,
          resultsCount: results.length,
          retrievedResults: results
        });
        console.log(`      ✅ [${phaseName}] SUCCESS for ${task.queryType} query "${task.originalQuery.substring(0,30)}...". Got ${results.length} results.`);
        
        return {
          subAgentId: task.subAgentId,
          originalQuery: task.originalQuery,
          queryType: task.queryType,
          configUsed: currentExaConfig,
          success: true,
          results,
        };
      } catch (error: any) {
        logger?.logToolInternalStep('ResearchOrchestrator', 'EXA_API_CALL_ERROR', {
          subAgentId: task.subAgentId,
          query: task.originalQuery,
          queryType: task.queryType,
          error: { message: error.message, name: error.name, stack: error.stack?.substring(0, 200) },
        });
        console.error(`      ❌ [${phaseName}] ERROR for ${task.queryType} query "${task.originalQuery.substring(0,30)}...":`, error.message);
        
        return {
          subAgentId: task.subAgentId,
          originalQuery: task.originalQuery,
          queryType: task.queryType,
          configUsed: currentExaConfig,
          success: false,
          error: { message: error.message, name: error.name, details: error },
        };
      }
    });

    const chunkOutcomes = await Promise.all(promisesInChunk);
    allQueryOutcomes.push(...chunkOutcomes);

    if (i + CONCURRENT_EXA_CALLS_LIMIT < allTasksToExecute.length) {
      console.log(`    ⏱️ [${phaseName}] Batch of ${chunk.length} calls processed. Waiting ${DELAY_BETWEEN_CONCURRENT_BATCHES_MS}ms before next batch...`);
      await delay(DELAY_BETWEEN_CONCURRENT_BATCHES_MS);
    }
  }

  logger?.logToolInternalStep('ResearchOrchestrator', `END_${phaseName.toUpperCase()}`, { 
    totalQueriesAttempted: allQueryOutcomes.length,
    successfulQueries: allQueryOutcomes.filter(o => o.success).length,
    totalBatches: Math.ceil(allTasksToExecute.length / CONCURRENT_EXA_CALLS_LIMIT)
  });
  console.log(`🏁 [ResearchOrchestrator] ${phaseName} completed. Processed ${allQueryOutcomes.length} queries in ${Math.ceil(allTasksToExecute.length / CONCURRENT_EXA_CALLS_LIMIT)} batches.`);
  return allQueryOutcomes;
} 