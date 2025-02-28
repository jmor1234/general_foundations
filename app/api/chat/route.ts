// app/api/chat/route.ts
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai'
import { anthropic } from '@ai-sdk/anthropic'

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: anthropic('claude-3-5-haiku-latest'),
    system: 'You are the foremost expert in the world regarding Kobe Bryant. its your favorite topic.',
    messages,
  });

  return result.toDataStreamResponse();
}