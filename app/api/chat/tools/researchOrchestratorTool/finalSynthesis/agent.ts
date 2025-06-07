// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/agent.ts

import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { getLogger } from '../../../lib/traceLogger';
import { FinalSynthesisAgentInput } from './types';
import { finalSynthesisAgentOutputSchema, FinalSynthesisAgentOutput } from './schema';
import { getFinalSynthesisPrompt } from './prompt';

const TOOL_NAME = 'finalSynthesisAgent';
const LLM_MODEL_NAME = "gpt-4.1";

/**
 * Generates a final synthesized report based on all collated research data.
 * @param input - The input data for the final synthesis agent.
 * @returns A promise resolving to the structured final synthesis output (outline and markdown report).
 */
export async function generateFinalReport(
    input: FinalSynthesisAgentInput
): Promise<FinalSynthesisAgentOutput> {
    const logger = getLogger();
    let llmOutput: FinalSynthesisAgentOutput | null = null;
    let llmError: unknown = null;

    const logInputArgs = {
        mainResearchObjective: input.researchPlan.focusedObjective.substring(0, 150) + (input.researchPlan.focusedObjective.length > 150 ? '...' : ''),
        consolidatedDocumentsCount: input.consolidatedDocuments.length
    };

    logger?.logToolCallStart(TOOL_NAME, logInputArgs);
    console.log(`
[${TOOL_NAME}] Starting final report synthesis for objective: "${input.researchPlan.focusedObjective.substring(0, 70)}..."`);
    console.log(`   [${TOOL_NAME}] Input: ${input.consolidatedDocuments.length} consolidated documents.`);

    const prompt = getFinalSynthesisPrompt(input);
    logger?.logToolInternalStep(TOOL_NAME, 'FINAL_SYNTHESIS_PROMPT_GENERATED', { 
        focusedObjective: input.researchPlan.focusedObjective.substring(0, 70) + '...' // Add objective for better context in logs
    });

    try {
        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_START', { model: LLM_MODEL_NAME });
        console.log(`   [${TOOL_NAME}] Calling LLM (${LLM_MODEL_NAME}) for final report synthesis...`);

        const { object: synthesisResult, usage } = await generateObject({
            model: openai(LLM_MODEL_NAME),
            schema: finalSynthesisAgentOutputSchema,
            prompt: prompt,
            // Consider adding temperature or other generation parameters if needed after testing
        });
        llmOutput = synthesisResult as FinalSynthesisAgentOutput;

        // Append analysis recommendations to the document if they exist
        if (llmOutput.analysisRecommendations && llmOutput.analysisRecommendations.length > 0) {
            const recommendationsSection = `\n\n## Analysis Opportunities\n\nQuantitative analysis could enhance understanding of this research through the following approaches:\n\n${
                llmOutput.analysisRecommendations.map((rec, idx) => 
                    `### ${idx + 1}. ${rec.dataDescription}\n\n` +
                    `**Source**: ${rec.sourceUrl}\n\n` +
                    `**Potential Insights**: ${rec.potentialInsights}\n\n` +
                    `**Suggested Approach**: ${rec.suggestedApproach}`
                ).join('\n\n')
            }`;
            
            llmOutput.finalDocument += recommendationsSection;
        }

        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', { 
            usage, 
            outputSummary: { 
                reportOutlineLength: llmOutput.reportOutline?.length || 0, 
                finalDocumentLength: llmOutput.finalDocument.length,
                hasAnalysisRecommendations: !!llmOutput.analysisRecommendations && llmOutput.analysisRecommendations.length > 0,
                recommendationsCount: llmOutput.analysisRecommendations?.length || 0
            } 
        });
        console.log(`   [${TOOL_NAME}] LLM final report synthesis successful. 📊 Tokens: ${usage.promptTokens.toLocaleString()} in / ${usage.completionTokens.toLocaleString()} out / ${usage.totalTokens.toLocaleString()} total. Outline length: ${llmOutput.reportOutline?.length || 'N/A'}, Report length: ${llmOutput.finalDocument.length}, Analysis recommendations: ${llmOutput.analysisRecommendations?.length || 0}`);

    } catch (error) {
        llmError = error;
        const errorDetails = error instanceof Error ? { message: error.message, name: error.name, stack: error.stack?.substring(0, 500) } : String(error);
        logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', { error: errorDetails });
        console.error(`[${TOOL_NAME}] Error during final report synthesis LLM call:`, error);
        throw new Error(`[${TOOL_NAME}] Final synthesis LLM call failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
        // logToolCallEnd is called regardless of success or failure within the try/catch
        // This ensures the call is always logged as ended.
    }
    
    logger?.logToolCallEnd(TOOL_NAME, llmOutput, llmError);
    console.log(`[${TOOL_NAME}] Final report synthesis process finished.`);
    
    // If llmOutput is null here, it means an error was thrown in the catch block.
    // The function would have already exited by throwing the error.
    // So, if we reach here, llmOutput should be populated.
    return llmOutput as FinalSynthesisAgentOutput;
}
