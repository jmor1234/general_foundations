// app/api/chat/route.ts

import { convertToCoreMessages, streamText, CoreMessage } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';

// Import the logger and related utilities
import { TraceLogger, asyncLocalStorage, getLogger } from './lib/traceLogger';

// Import the researchPlannerTool and its schema
import { researchStrategyTool } from './tools/researchOrchestratorTool/researchStrategy/agent';
import { ResearchPlan } from './tools/researchOrchestratorTool/researchStrategy/schema';

// Import the new orchestrator function
import { orchestrateQueryGenerationPhase, SubAgentGeneratedQueries } from './tools/researchOrchestratorTool/researchOrchestrator';

// Removed imports for generateQueriesForSubAgent and QueryGenerationPromptInput as they are now handled by the orchestrator

export async function POST(req: Request) {
  console.log('\n🤖 --- New Chat Request ---\n');
  const { messages: rawMessages } = await req.json();

  const enableLogging = process.env.ENABLE_DETAILED_TRACE_LOGGING === 'true';
  const logger = new TraceLogger(); // Instantiated once per request
  logger.setEnabled(enableLogging);
  logger.logInitialMessages(rawMessages);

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
            model: anthropic("claude-3-7-sonnet-20250219"), // Confirm model name
            providerOptions: {
              Anthropic: {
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
                const currentLogger = getLogger(); // Get logger instance for this scope
                if (currentLogger?.isLoggerEnabled) { // Log step finish details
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
                            const researchPlan = toolResult.result as ResearchPlan; // Type assertion for clarity

                            if (currentLogger?.isLoggerEnabled) {
                                currentLogger.logToolInternalStep('PrimaryAgent', 'RESEARCH_STRATEGY_RECEIVED', { 
                                    planObjective: researchPlan.mainObjective,
                                    subAgentCount: researchPlan.subAgents.length 
                                });
                            }
                            
                            try {
                                console.log('\n🚀 [API Route] Handing off to ResearchOrchestrator for query generation phase...');
                                // Call the new orchestrator function
                                const generatedQueries: SubAgentGeneratedQueries[] = await orchestrateQueryGenerationPhase(
                                    researchPlan,
                                    formattedDate // Pass the same currentDate string
                                );
                                
                                // Currently, the primary agent is prompted to synthesize its response based on the plan.
                                // The generatedQueries are logged by the orchestrator.
                                // No direct action is taken with `generatedQueries` in this `route.ts` for now.
                                console.log(`\n✅ [API Route] Query generation phase completed by orchestrator. Count: ${generatedQueries.length}`);

                            } catch (orchestrationError) {
                                console.error("[API Route] Error during research orchestration (query generation phase):", orchestrationError);
                                if (currentLogger?.isLoggerEnabled) {
                                    currentLogger.logToolInternalStep('PrimaryAgent', 'ORCHESTRATION_PHASE_ERROR', { 
                                        phase: 'queryGeneration',
                                        error: orchestrationError instanceof Error ? { message: orchestrationError.message, name: orchestrationError.name } : String(orchestrationError) 
                                    });
                                }
                                // The stream continues; the primary agent might not be aware of this specific error
                                // unless we explicitly add a mechanism to feed this back.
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

            // Return response
            return result.toDataStreamResponse({
                sendReasoning: true,
                getErrorMessage: () => 'An error occurred while generating the response. Please try again.'
            });
        } else {
            // Return response
            return result.toDataStreamResponse({
                sendReasoning: true,
                getErrorMessage: () => 'An error occurred while generating the response. Please try again.'
            });
        }

    } catch (error) {
        console.error("[API Route Error] Top-level handling failed:", error);
        const currentLogger = getLogger(); // Attempt to get logger
        if (currentLogger && currentLogger.isLoggerEnabled) {
            await currentLogger.finalizeAndWriteLog(error).catch(console.error); 
        } else if (enableLogging && !currentLogger) { // If logging was enabled but logger not in context
            const fallbackLogger = new TraceLogger();
            fallbackLogger.setEnabled(true);
            // Consider logging initial messages if rawMessages is accessible or passed
            await fallbackLogger.finalizeAndWriteLog(error).catch(console.error);
        }
        return new Response(JSON.stringify({ error: 'An internal server error occurred.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  });
}