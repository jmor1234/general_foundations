// app/api/chat/route.ts

import { smoothStream, streamText } from 'ai';
import { SYSTEM_PROMPT } from './systemPrompt';
import { anthropic } from '@ai-sdk/anthropic';
import { exaResearchTool } from './researchAgent/agent';
import { thinkTool } from './thinkTool/think-tool';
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

  const result = streamText({
    model: anthropic("claude-3-7-sonnet-20250219"),
     providerOptions: {
      anthropic: {
        thinking: {
          type: "enabled", 
          budgetTokens: 15000,
        },
      },
    },
    system: SYSTEM_PROMPT,
    messages,
    experimental_transform: smoothStream(),
    maxSteps: 10,
    toolChoice: 'auto',
    onStepFinish: ({ toolCalls }) => {
      // Log when think tool is used
      if (toolCalls?.length > 0) {
        toolCalls.forEach(call => {
          if (call.toolName === 'thinkTool') {
            console.log('🧠 Think tool used during processing');
          }
        });
      }
    },
    tools: {
      exaResearchTool,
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