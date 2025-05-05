// app/api/chat/route.ts

import { convertToCoreMessages, streamText, CoreMessage } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';

// Import the logger and related utilities
import { TraceLogger, asyncLocalStorage, getLogger } from './lib/traceLogger';

// Import the ORIGINAL tools from their locations
import { clarificationTool } from './tools/clarificationTool/agent';
import { exaAnswerTool } from './tools/exaAnswerTool/agent';
import { exaDeepSearchTool } from './tools/exaDeepSearchTool/agent';
import { exaFindSimilarTool } from './tools/exaFindSimilarTool/agent';
import { thinkTool } from './tools/thinkTool/think-tool';

// Allow responses up to 5 minutes
export const maxDuration = 300;

// Removed the wrapToolForLogging helper function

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

        // --- Pass original tools directly --- 
        const tools = {
            clarificationTool,
            exaAnswerTool,
            exaDeepSearchTool,
            exaFindSimilarTool,
            thinkTool
        };

        // Convert messages for the SDK
        const coreMessages: CoreMessage[] = convertToCoreMessages(rawMessages);

        const result = await streamText({
            model: anthropic("claude-3-7-sonnet-20250219"),
             // Restore providerOptions for Anthropic
             providerOptions: {
              anthropic: {
                thinking: {
                  type: "enabled", 
                  budgetTokens: 15000, // Adjust budget as needed
                },
              },
            },
            system: dynamicSystemPrompt,
            messages: coreMessages,
            maxSteps: 20,
            toolChoice: 'auto',
            onStepFinish: ({ usage, toolCalls }) => {
                if (toolCalls?.some(call => call.toolName === 'thinkTool')) {
                    const thinkCall = toolCalls.find(call => call.toolName === 'thinkTool');
                    const thought = (thinkCall?.args as { thought?: string })?.thought;
                    if (thought && typeof thought === 'string') {
                        getLogger()?.logAgentPlanning(thought);
                    } else {
                         console.warn('[TraceLogger] ThinkTool call detected, but thought argument missing or invalid.');
                    }
                }
                 console.log(`Step finished. Usage:`, usage);
                 if (toolCalls?.length > 0) {
                     toolCalls.forEach(call => {
                         console.log(`🛠️ ${call.toolName} tool used during processing`);
                     });
                 }
            },
            tools // Pass the original tools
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
             // Return the response using the SDK helper, adding back options
             return result.toDataStreamResponse({
                 sendReasoning: true,
                 getErrorMessage: () => 'An error occurred while generating the response. Please try again.'
             }); 
        } else {
            // If logging is disabled, return the response directly, adding back options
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