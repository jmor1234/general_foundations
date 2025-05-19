// app/api/chat/route.ts

import { convertToCoreMessages, streamText, CoreMessage } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { google } from '@ai-sdk/google';

// Import the logger and related utilities
import { TraceLogger, asyncLocalStorage, getLogger } from './lib/traceLogger';

// Import the researchPlannerTool and its schema
import { researchStrategyTool } from './tools/researchOrchestratorTool/researchStrategy/agent';
import { ResearchPlan } from './tools/researchOrchestratorTool/researchStrategy/schema';

// Import the orchestrator function and SQA types
import { orchestrateResearchExecution, ConsolidatedUrlInfo } from './tools/researchOrchestratorTool/researchOrchestrator';
// import { SQAOutputItem } from './tools/researchOrchestratorTool/signalQualityAssessment/types'; // No longer directly used here

// Removed imports for generateQueriesForSubAgent and QueryGenerationPromptInput as they are now handled by the orchestrator

export async function POST(req: Request) {
  console.log('\n🤖 --- New Chat Request ---\n');
  const { messages: rawMessages } = await req.json();

  const enableLogging = process.env.ENABLE_DETAILED_TRACE_LOGGING === 'true';
  const logger = new TraceLogger(); // Instantiated once per request
  logger.setEnabled(enableLogging);
  logger.logInitialMessages(rawMessages);
  // Start the main flow section immediately after logger is ready
  // logger.startLogSection('primary_agent_flow'); // No longer needed, primary_agent_flow is now default

  return asyncLocalStorage.run(logger, async () => {
    try {
        const lastMessage = rawMessages[rawMessages.length - 1];
        console.log('📝 Last User Message:', {
            role: lastMessage?.role,
            content: lastMessage?.content?.substring(0, 200) + (lastMessage?.content?.length > 200 ? '...' : '') // Log snippet
        });

        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        const dynamicSystemPrompt = `Current date: ${formattedDate}\n\n${SYSTEM_PROMPT}`;
        
        if (logger.isLoggerEnabled) {
            console.log(`[TraceLogger] Logging enabled for request: ${logger.requestId}`); 
        }
        console.log(`\n🗓️ Current Date for Agent: ${formattedDate}`);
        console.log('\n🧠 Initializing primary agent stream...');
        
        const tools = {
            researchStrategyTool
        };
        
        const coreMessages: CoreMessage[] = convertToCoreMessages(rawMessages);

        const result = await streamText({
            model: google("gemini-2.5-pro-preview-05-06"),
            providerOptions: {
              google: {
                thinking: {
                  type: "enabled", 
                  budgetTokens: 30000,
                },
              },
            },
            system: dynamicSystemPrompt,
            messages: coreMessages,
            maxSteps: 50,
            toolChoice: 'auto',
            onStepFinish: async ({ usage, toolCalls, toolResults }) => {
                const currentLogger = getLogger();
                if (currentLogger?.isLoggerEnabled) { 
                    currentLogger.logToolInternalStep('PrimaryAgent', 'ON_STEP_FINISH_CALLBACK', { 
                        stepUsage: usage, 
                        toolCallCount: toolCalls?.length || 0,
                        toolResultCount: toolResults?.length || 0
                    });
                }
                console.log(`Primary agent step finished. Usage:`, usage);
                if (toolCalls?.length > 0) {
                    toolCalls.forEach(call => {
                        console.log(`🛠️ Primary agent used tool: ${call.toolName}`);
                    });
                }

                if (toolResults) {
                    for (const toolResult of toolResults) {
                        if (toolResult.toolName === 'researchStrategyTool') {
                            const researchPlan = toolResult.result as ResearchPlan;

                            if (currentLogger?.isLoggerEnabled) {
                                currentLogger.logToolInternalStep('PrimaryAgent', 'RESEARCH_STRATEGY_RECEIVED', { 
                                    planObjective: researchPlan.mainObjective,
                                    subAgentCount: researchPlan.subAgents.length 
                                });
                            }
                            
                            try {
                                console.log('\n🚀 [API Route] Handing off to ResearchOrchestrator for full execution pipeline...');
                                
                                const researchExecutionOutcome = await orchestrateResearchExecution(
                                    researchPlan,
                                    formattedDate 
                                );
                                
                                // Access the consolidated leads from the result object
                                const actualConsolidatedLeads = researchExecutionOutcome.consolidatedResearchLeads;

                                console.log(`\n✅ [API Route] Research execution pipeline completed. Found ${actualConsolidatedLeads.length} unique high-signal URLs after consolidation.`);
                                if (actualConsolidatedLeads.length > 0) {
                                    const consolidatedSummaryForRoute = actualConsolidatedLeads.map(item => ({ 
                                        url: item.url, 
                                        relevantObjectiveCount: item.allUniqueSubAgentObjectives.length,
                                        totalAssessments: item.assessments.length
                                    })).slice(0, 3); 
                                    console.log('   Sample Consolidated High-Signal URLs (URL & Objective Count):', JSON.stringify(consolidatedSummaryForRoute, null, 2));
                                }

                                if (currentLogger?.isLoggerEnabled) {
                                    currentLogger.logToolInternalStep('PrimaryAgent', 'ORCHESTRATION_PIPELINE_COMPLETED', { 
                                        consolidatedUrlCount: actualConsolidatedLeads.length,
                                        sampleConsolidatedUrls: actualConsolidatedLeads.slice(0, 3).map(item => ({url: item.url, objectives: item.allUniqueSubAgentObjectives.length})) 
                                    });
                                }
                                
                                // CURRENT BEHAVIOR:
                                // The primary agent is still prompted to synthesize its response based on the original plan.
                                // The consolidatedResearchLeads are now available here, but the current primary agent's prompt
                                // (from systemPrompt.ts) doesn't instruct it to use them in this immediate turn.
                                // This is fine for now, as the consolidatedResearchLeads will be used by subsequent architectural phases.

                            } catch (orchestrationError) {
                                console.error("[API Route] Error during research orchestration pipeline (including SQA and Consolidation):", orchestrationError);
                                if (currentLogger?.isLoggerEnabled) {
                                    currentLogger.logToolInternalStep('PrimaryAgent', 'ORCHESTRATION_PIPELINE_ERROR', { 
                                        error: orchestrationError instanceof Error ? { message: orchestrationError.message, name: orchestrationError.name } : String(orchestrationError) 
                                    });
                                }
                            }
                        }
                    }
                }
            },
            tools
        });

        console.log('\n📤 Starting response stream to client...\n');
        console.log('------------------------\n');

        if (logger.isLoggerEnabled) {
            const [logStream] = result.textStream.tee(); 
            (async () => {
                const reader = logStream.getReader(); 
                let finalResponseText = '';
                try {
                    while (true) {
                        const { done, value } = await reader.read(); 
                        if (done) {
                            const finalUsage = await result.usage;
                            const finishReason = await result.finishReason;
                            const currentLogger = getLogger();
                            currentLogger?.logAgentSynthesisStart();
                            currentLogger?.logFinalResponse({ text: finalResponseText, usage: finalUsage, finishReason: finishReason as string });
                            await currentLogger?.finalizeAndWriteLog().catch(console.error); 
                            console.log('\n🏁 Log stream finished processing. Log finalization triggered.\n');
                            break;
                        }
                        finalResponseText += value;
                    }
                } catch (streamError) {
                    console.error("[API Route Error] Error reading log stream:", streamError);
                    await getLogger()?.finalizeAndWriteLog(streamError).catch(console.error); 
                }
            })(); 

            return result.toDataStreamResponse({
                sendReasoning: true,
                getErrorMessage: () => 'An error occurred while generating the response. Please try again.'
            });
        } else {
            return result.toDataStreamResponse({
                sendReasoning: true,
                getErrorMessage: () => 'An error occurred while generating the response. Please try again.'
            });
        }

    } catch (error) {
        console.error("[API Route Error] Top-level handling failed:", error);
        const currentLogger = getLogger();
        if (currentLogger && currentLogger.isLoggerEnabled) {
            await currentLogger.finalizeAndWriteLog(error).catch(console.error); 
        } else if (enableLogging && !currentLogger) { 
            const fallbackLogger = new TraceLogger();
            fallbackLogger.setEnabled(true);
            await fallbackLogger.finalizeAndWriteLog(error).catch(console.error);
        }
        return new Response(JSON.stringify({ error: 'An internal server error occurred.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  });
}