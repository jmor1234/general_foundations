// app/api/chat/route.ts
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai'
import { anthropic } from '@ai-sdk/anthropic'

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: anthropic('claude-3-7-sonnet-20250219'),
    providerOptions: {
      anthropic: {
        thinking: {
          type: "enabled",
          budgetTokens: 15000
        }
      }
    },
    system: 'You are Claude.',
    messages,
    onStepFinish: ({ toolCalls, toolResults, finishReason, usage, text, reasoning }) => {
      // 
    }
  });

  return result.toDataStreamResponse({
    sendReasoning: true,
    getErrorMessage: () => {
      return "An error occurred while processing your request. Please try again later.";
    }
  });
}