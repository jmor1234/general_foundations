// app/api/chat/route.ts

import { convertToCoreMessages, streamText, CoreMessage } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';

// Import the logger and related utilities
import { TraceLogger, asyncLocalStorage, getLogger } from './lib/traceLogger';

// Import the researchPlannerTool
import { researchStrategyTool } from './tools/researchOrchestratorTool/researchStrategy/agent';
// Import the query generation function and type
import { generateQueriesForSubAgent } from './tools/researchOrchestratorTool/queryGeneration/agent';
import { QueryGenerationPromptInput } from './tools/researchOrchestratorTool/queryGeneration/types';

export async function POST(req: Request) {
  console.log('\n🤖 --- New Chat Request ---\n');
  const { messages: rawMessages } = await req.json();

  // --- Initialize Logger --- 
  const enableLogging = process.env.ENABLE_DETAILED_TRACE_LOGGING === 'true';
  const logger = new TraceLogger();
  logger.setEnabled(enableLogging);
  logger.logInitialMessages(rawMessages);

  // --- Run main logic within AsyncLocalStorage context --- 
  return asyncLocalStorage.run(logger, async () => {
    try {
        const lastMessage = rawMessages[rawMessages.length - 1];
        console.log('📝 Last User Message:', {
            role: lastMessage?.role,
            content: lastMessage?.content
        });

        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        const dynamicSystemPrompt = `Current date: ${formattedDate}\n\n${SYSTEM_PROMPT}`;
        if (logger.isLoggerEnabled) {
            console.log(`[TraceLogger] Logging enabled for request: ${logger.requestId}`); 
        }
        console.log(`\n🗓️ Current Date for Agent: ${formattedDate}`);
        console.log('\n🧠 Initializing primary agent stream...');
        
        // Define tools array with researchPlannerTool
        const tools = {
            researchStrategyTool
        };
        
        // Convert messages for the SDK
        const coreMessages: CoreMessage[] = convertToCoreMessages(rawMessages);

        const result = await streamText({
            model: anthropic("claude-3-7-sonnet-20250219"),
            providerOptions: {
              Anthropic: {
                thinking: {
                  type: "enabled", 
                  budgetTokens: 30000, // Adjust budget as needed
                },
              },
            },
            system: dynamicSystemPrompt,
            messages: coreMessages,
            maxSteps: 50,
            toolChoice: 'auto',
            onStepFinish: async ({ usage, toolCalls, toolResults }) => {
                console.log(`Step finished. Usage:`, usage);
                if (toolCalls?.length > 0) {
                    toolCalls.forEach(call => {
                        console.log(`🛠️ ${call.toolName} tool used during processing`);
                    });
                }
                // Check for researchStrategyTool results
                if (toolResults) {
                    for (const toolResult of toolResults) {
                        if (toolResult.toolName === 'researchStrategyTool') {
                            const researchPlan = toolResult.result;
                            let allGeneratedQueriesForSubAgents = [];
                            const logger = getLogger(); // Get logger instance

                            if (researchPlan && researchPlan.subAgents) {
                                console.log(`\n🔄 Orchestrating query generation for ${researchPlan.subAgents.length} sub-agents...`);
                                for (const subAgent of researchPlan.subAgents) {
                                    const queryGenerationInput: QueryGenerationPromptInput = { 
                                        subAgentObjective: subAgent.objective,
                                        subAgentFocusAreas: subAgent.focusAreas,
                                        overallResearchObjective: researchPlan.mainObjective,
                                        keyOverallEntities: researchPlan.keyEntities,
                                        overallResearchType: researchPlan.researchType,
                                        currentDate: formattedDate // Using the same date from earlier in the POST handler
                                    };
                                    
                                    if (logger && logger.isLoggerEnabled) { // Check if logger exists and is enabled
                                        logger.logToolInternalStep('QueryOrchestration', 'PREPARE_SUB_AGENT_QUERIES', { 
                                            subAgentId: subAgent.id, 
                                            objective: subAgent.objective 
                                        });
                                    }

                                    try {
                                        console.log(`   ➡️ Generating queries for sub-agent: ${subAgent.id} (${subAgent.objective})`);
                                        const generatedQueries = await generateQueriesForSubAgent(queryGenerationInput);
                                        allGeneratedQueriesForSubAgents.push({
                                            subAgentId: subAgent.id,
                                            objective: subAgent.objective,
                                            ...generatedQueries
                                        });
                                        if (logger && logger.isLoggerEnabled) {
                                            logger.logToolInternalStep('QueryOrchestration', 'SUB_AGENT_QUERIES_GENERATED', { 
                                                subAgentId: subAgent.id, 
                                                keywordCount: generatedQueries.keywordQueries.length,
                                                neuralCount: generatedQueries.neuralQueries.length
                                            });
                                        }
                                    } catch (error) {
                                        console.error(`Error generating queries for subAgent ${subAgent.id}:`, error);
                                        if (logger && logger.isLoggerEnabled) {
                                            logger.logToolInternalStep('QueryOrchestration', 'SUB_AGENT_QUERY_ERROR', { 
                                                subAgentId: subAgent.id, 
                                                error: error instanceof Error ? error.message : String(error) 
                                            });
                                        }
                                        // Decide how to handle; for now, we continue to allow other sub-agents to process
                                    }
                                }
                                console.log('\n✅ All generated queries for sub-agents:', JSON.stringify(allGeneratedQueriesForSubAgents, null, 2));
                                if (logger && logger.isLoggerEnabled) {
                                    logger.logToolInternalStep('QueryOrchestration', 'ALL_SUB_AGENT_QUERIES_PROCESSED', { 
                                        count: allGeneratedQueriesForSubAgents.length 
                                    });
                                }
                                // NEXT STEP: Instead of just logging, these queries would be passed to the Exa search tool
                                // For now, the primary agent will synthesize a response based on the plan and the fact that queries were generated.
                            }
                        }
                    }
                }
            },
            tools // Pass the tools object to streamText
        });

        console.log('\n📤 Starting response stream...\n');
        console.log('------------------------\n');

        // Tee the stream for logging purposes ONLY if logging is enabled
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
                            getLogger()?.logAgentSynthesisStart();
                            getLogger()?.logFinalResponse({ text: finalResponseText, usage: finalUsage, finishReason: finishReason as string });
                            await getLogger()?.finalizeAndWriteLog().catch(console.error); 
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
        console.error("[API Route Error] Handling failed:", error);
        const currentLogger = getLogger();
        if (currentLogger && currentLogger.isLoggerEnabled) {
            await currentLogger.finalizeAndWriteLog(error).catch(console.error); 
        } else if (enableLogging) {
            new TraceLogger().finalizeAndWriteLog(error).catch(console.error);
        }
        return new Response(JSON.stringify({ error: 'An internal server error occurred.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  });
}