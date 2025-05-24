// app/api/chat/tools/researchOrchestratorTool/iterativeRefinement/agent.ts

import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';
import { getLogger } from '../../../lib/traceLogger';
import { IterativeRefinementAgentInput } from './types';
import { iterativeRefinementAgentOutputSchema, IterativeRefinementAgentOutput } from './schema';
import { getIterativeRefinementPrompt } from './prompt';

const TOOL_NAME = 'iterativeRefinementAgent';
// Using a more capable model for evaluation, similar to researchStrategy and queryGeneration.
const LLM_MODEL_NAME = "gemini-2.5-flash-preview-05-20"; 

/**
 * Evaluates the current research iteration's findings against the research plan
 * to determine sufficiency, identify gaps, and propose next steps.
 * @param input - The input data for the iterative refinement agent.
 * @returns A promise resolving to the structured evaluation output.
 */
export async function evaluateResearchIteration(
    input: IterativeRefinementAgentInput
): Promise<IterativeRefinementAgentOutput> {
    const logger = getLogger();

    const initialLogContext = {
        toolName: TOOL_NAME,
        iterationCount: input.iterationCount,
        mainObjective: input.researchPlan.mainObjective,
        consolidatedDocumentsCount: input.consolidatedDocuments.length,
        hasPreviousMissingInfo: !!input.previousMissingInformationSummary,
    };
    logger?.logToolCallStart(TOOL_NAME, initialLogContext);
    console.log(`[${TOOL_NAME}] Starting evaluation for iteration: ${input.iterationCount} with ${input.consolidatedDocuments.length} consolidated documents. Main Objective: "${input.researchPlan.mainObjective.substring(0, 70)}..."`);

    const prompt = getIterativeRefinementPrompt(input);
    logger?.logToolInternalStep(TOOL_NAME, 'PROMPT_GENERATED', {
        iterationCount: input.iterationCount,
        consolidatedDocCount: input.consolidatedDocuments.length,
    });
    // console.log(`[${TOOL_NAME}] Iteration ${input.iterationCount}: Prompt generated.`);

    let llmOutput: IterativeRefinementAgentOutput | null = null;
    let llmError: unknown = null;

    try {
        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_START', {
            modelName: LLM_MODEL_NAME,
            iterationCount: input.iterationCount,
        });
        console.log(`[${TOOL_NAME}] Iteration ${input.iterationCount}: Calling LLM (${LLM_MODEL_NAME}) for evaluation...`);

        const { object: evaluationResult, usage } = await generateObject({
            model: google(LLM_MODEL_NAME),
            schema: iterativeRefinementAgentOutputSchema,
            prompt: prompt,
        });
        llmOutput = evaluationResult as IterativeRefinementAgentOutput;

        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', {
            usage,
            evaluation: llmOutput, // Logging the full structured output
            iterationCount: input.iterationCount,
        });
        console.log(`[${TOOL_NAME}] Iteration ${input.iterationCount}: LLM evaluation successful. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total. Sufficient: ${llmOutput.isSufficient}. Stopped due to diminishing returns: ${llmOutput.stoppedDueToDiminishingReturns}.`);
        if (!llmOutput.isSufficient && llmOutput.refinedResearchPrompts && llmOutput.refinedResearchPrompts.length > 0) {
            console.log(`   [${TOOL_NAME}] Refined prompts suggested: ${llmOutput.refinedResearchPrompts.length}`);
        } else if (!llmOutput.isSufficient) {
            console.log(`   [${TOOL_NAME}] Research insufficient, but no refined prompts generated. Missing info summary: "${llmOutput.missingInformationSummary?.substring(0,100)}..."`);
        }


    } catch (error) {
        llmError = error;
        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', {
            error: error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0, 300) } : String(error),
            iterationCount: input.iterationCount,
        });
        console.error(`[${TOOL_NAME}] Iteration ${input.iterationCount}: LLM call failed:`, error);
        throw new Error(`[${TOOL_NAME}] Iterative refinement evaluation failed for iteration ${input.iterationCount}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
        // LogToolCallEnd should capture the final state (llmOutput or llmError)
        // The 'output' argument in logToolCallEnd is the primary result if successful.
        logger?.logToolCallEnd(TOOL_NAME, llmOutput, llmError);
    }
    
    console.log(`[${TOOL_NAME}] Evaluation complete for iteration: ${input.iterationCount}.`);
    // If an error was thrown in the catch block, this line will not be reached.
    // If llmOutput is null due to an unexpected issue not caught by the catch block (highly unlikely),
    // this would throw a runtime error, which is acceptable as it indicates a critical failure.
    return llmOutput as IterativeRefinementAgentOutput; 
}