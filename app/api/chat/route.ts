// app/api/chat/route.ts

import { smoothStream, streamText } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';

// Import the NEW tools from their locations
import { exaAnswerTool } from './tools/exaAnswerTool/agent';
import { exaDeepSearchTool } from './tools/exaDeepSearchTool/agent';
import { exaFindSimilarTool } from './tools/exaFindSimilarTool/agent';
import { thinkTool } from './tools/thinkTool/think-tool'; 

// Allow responses up to 5 minutes
export const maxDuration = 300;

export async function POST(req: Request) {
  console.log('\n🤖 --- New Chat Request ---\n');
  
  const { messages } = await req.json();
  
  // Show full message content
  const lastMessage = messages[messages.length - 1];
  console.log('📝 Last User Message:', {
    role: lastMessage.role,
    content: lastMessage.content  // Removed truncation
  });

  console.log('\n🧠 Initializing primary agent stream...');

  const result = streamText({
    model: anthropic("claude-3-5-sonnet-20240620"), // Consider updating model if desired
     providerOptions: {
      anthropic: {
        thinking: {
          type: "enabled", 
          budgetTokens: 15000,
        },
      },
    },
    system: SYSTEM_PROMPT, // This will need to be updated next
    messages,
    experimental_transform: smoothStream(),
    maxSteps: 10,
    toolChoice: 'auto',
    onStepFinish: ({ toolCalls }) => {
      // Log which tool was used
      if (toolCalls?.length > 0) {
        toolCalls.forEach(call => {
          console.log(`🛠️ ${call.toolName} tool used during processing`);
          // Optional: Log arguments for specific tools if needed for debugging
          // if (call.toolName === 'exaAnswerTool') { ... }
        });
      }
    },
    // Updated tools object with the new tools
    tools: {
      exaAnswerTool,
      exaDeepSearchTool,
      exaFindSimilarTool,
      thinkTool
    }
  });

  // Log when the response starts streaming
  console.log('\n📤 Starting response stream...\n');
  console.log('------------------------\n');

  return result.toDataStreamResponse({
    sendReasoning: true,
    getErrorMessage: () => {
      return 'An error occurred while generating the response. Please try again.';
    }
  });
}