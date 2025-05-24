// app/api/chat/tools/researchOrchestratorTool/refinedResearchStrategy/agent.ts

import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { getLogger } from '../../../lib/traceLogger';
import { GenerateRefinedResearchPlanInput } from './types';
import { researchPlannerSchema, ResearchPlan } from './schema'; // Correctly imports the re-exported schema and type
import { getRefinedResearchStrategyPrompt } from './prompt';

const TOOL_NAME = 'refinedResearchStrategyAgent';
const LLM_MODEL_NAME = "gemini-2.5-pro-preview-05-06";

/**
 * Generates a refined research plan based on feedback from a previous iteration.
 * @param input - The input data containing the main objective, previous plan, and evaluation feedback.
 * @returns A promise resolving to a new, targeted ResearchPlan.
 */
export async function generateRefinedResearchPlan(
    input: GenerateRefinedResearchPlanInput
): Promise<ResearchPlan> {
    const logger = getLogger();
    let newResearchPlan: ResearchPlan | null = null;
    let executionError: unknown = null;

    console.log(`\n### Executing ${TOOL_NAME} ###\nRefining research plan for objective: "${input.mainObjective.substring(0, 70)}..."`);

    try {
        logger?.logToolCallStart(TOOL_NAME, {
            originalMainObjective: input.mainObjective,
            previousPlanSubAgentCount: input.previousPlan.subAgents.length,
            hasEvaluationRationale: !!input.evaluationRationale,
            hasMissingInformationSummary: !!input.missingInformationSummary,
            refinedPromptsCount: input.refinedResearchPrompts.length
        });

        const prompt = getRefinedResearchStrategyPrompt(input);
        logger?.logToolInternalStep(TOOL_NAME, 'REFINED_PROMPT_GENERATED', { 
            mainObjective: input.mainObjective // Log main objective for context
        });

        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_START', { 
            modelName: LLM_MODEL_NAME 
        });
        console.log(`   [${TOOL_NAME}] Calling LLM (${LLM_MODEL_NAME}) to generate refined research plan...`);

        const { object: generatedPlanObject, usage } = await generateObject({
            model: google(LLM_MODEL_NAME),
            schema: researchPlannerSchema, // Use the imported schema
            prompt: prompt,
        });

        newResearchPlan = generatedPlanObject as ResearchPlan;

        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', {
            usage,
            newPlanMainObjective: newResearchPlan.mainObjective,
            newPlanResearchType: newResearchPlan.researchType,
            newPlanSubAgentCount: newResearchPlan.subAgents.length,
            newPlanRationaleLength: newResearchPlan.rationale.length
        });
        console.log(`   [${TOOL_NAME}] Successfully generated refined research plan. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total. New sub-agents: ${newResearchPlan.subAgents.length}`);
        if (newResearchPlan.rationale) {
            console.log(`     New Plan Rationale (snippet): ${newResearchPlan.rationale.substring(0,100)}...`);
        }

    } catch (e) {
        executionError = e;
        const errorDetails = e instanceof Error ? { message: e.message, name: e.name, stack: e.stack?.substring(0, 300) } : String(e);
        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', { 
            errorDetails 
        });
        console.error(`[${TOOL_NAME}] Error during refined plan generation: `, errorDetails);
        throw new Error(`[${TOOL_NAME}] Refined research plan generation failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
        logger?.logToolCallEnd(TOOL_NAME, newResearchPlan, executionError);
    }

    console.log(`### ${TOOL_NAME} Execution Finished ###\n`);
    
    // If newResearchPlan is null here, an error was thrown in the catch block, so this line won't be reached.
    // If it somehow was null and error wasn't thrown (should not happen with current logic), 
    // the Promise<ResearchPlan> contract would be broken. The rethrow handles this.
    return newResearchPlan as ResearchPlan;
}