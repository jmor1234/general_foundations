// app/api/chat/route.ts

import { convertToCoreMessages, streamText, CoreMessage } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';

// Import the logger and related utilities
import { TraceLogger, asyncLocalStorage, getLogger } from './lib/traceLogger';

// Import all tools
import { executeResearchPlanTool } from './tools/executeResearchPlanTool/executeResearchPlanTool';
import { thinkTool } from './tools/thinkTool/think-tool';
import { researchMemoryTool } from './tools/researchMemoryTool/researchMemoryTool';
import { targetedExtractionTool } from './tools/targetedExtractionTool/targetedExtractionTool';
import { codeInterpreterTool } from './tools/codeInterpreterTool/codeInterpreterTool';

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
        const dynamicSystemPrompt = `It is CRITICAL that you factor in the current date, time awareness and sensitivity is CRITICAL for quality of research. For up to date information, you will want to specify the year 2025 in your objectives. Current date: ${formattedDate}\n\n${SYSTEM_PROMPT}`;
        
        if (logger.isLoggerEnabled) {
            console.log(`[TraceLogger] Logging enabled for request: ${logger.requestId}`); 
        }
        console.log(`\n🗓️ Current Date for Agent: ${formattedDate}`);
        console.log('\n🧠 Initializing primary agent stream...');
        
        const tools = {
            executeResearchPlanTool,
            thinkTool,
            researchMemoryTool,
            targetedExtractionTool,
            codeInterpreterTool
        };
        
        const coreMessages: CoreMessage[] = convertToCoreMessages(rawMessages);

        const result = await streamText({
            model: anthropic("claude-4-sonnet-20250514"),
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
                
                // Log planning step after thinkTool execution
                if (toolCalls?.some(call => call.toolName === 'thinkTool')) {
                    const thinkCall = toolCalls.find(call => call.toolName === 'thinkTool');
                    const thought = (thinkCall?.args as { thought?: string })?.thought;
                    if (thought && typeof thought === 'string') {
                        currentLogger?.logAgentPlanning(thought);
                    }
                }
                
                console.log(`Primary agent step finished. Usage:`, usage);
                if (toolCalls?.length > 0) {
                    toolCalls.forEach(call => {
                        console.log(`🛠️ Primary agent used tool: ${call.toolName}`);
                    });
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