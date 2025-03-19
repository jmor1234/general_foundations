// app/api/chat/tools/research/clarification/phase.ts

import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { ResearchContext } from '../shared/types';
import { initialClarificationPrompt, furtherClarificationPrompt } from './prompts';

/**
 * Determines if the user's initial query needs clarification before searching
 * Uses LLM to evaluate query clarity and generate clarification questions if needed
 */
export async function assessClarificationNeeded(context: ResearchContext): Promise<ResearchContext> {
  const { object: clarificationDecision } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      clarificationNeeded: z.boolean(),
      reasoning: z.string(),
      questions: z.union([z.array(z.string()).max(3), z.null()]).optional(),
    }),
    prompt: initialClarificationPrompt(context.conversationContext, context.currentIntent),
  });

  context.clarificationNeeded = clarificationDecision.clarificationNeeded;
  console.log(`🤔 Clarification assessment: ${clarificationDecision.clarificationNeeded ? "NEEDED" : "NOT NEEDED"}`);
  console.log(`   Reasoning: ${clarificationDecision.reasoning}`);
  
  if (clarificationDecision.clarificationNeeded && clarificationDecision.questions) {
    context.clarificationQuestions = clarificationDecision.questions;
    console.log(`   Questions: ${clarificationDecision.questions.join(', ')}`);
  }
  
  return context;
}

/**
 * Evaluates if additional clarification is needed after receiving user responses
 * Considers previous clarification exchanges and current responses
 */
export async function assessFurtherClarificationNeeded(context: ResearchContext): Promise<ResearchContext> {
  // Create history of all previous clarification exchanges
  const clarificationHistory = context.clarificationRounds
    .map((round, i) => 
      `Round ${i+1}:\nQuestions: ${round.questions.join('\n')}\nResponses: ${round.responses.join('\n')}`)
    .join('\n\n');
  
  // Format current round responses
  const currentResponses = context.clarificationResponses.length > 0
    ? `\nCurrent Responses to Round ${context.currentClarificationRound}:\n${context.clarificationResponses.join('\n')}`
    : '';
  
  const { object: clarificationDecision } = await generateObject({
    model: openai("gpt-4o"),
    schema: z.object({
      clarificationNeeded: z.boolean(),
      reasoning: z.string(),
      questions: z.union([z.array(z.string()).max(3), z.null()]).optional(),
    }),
    prompt: furtherClarificationPrompt(
      context.conversationContext, 
      context.currentIntent, 
      clarificationHistory, 
      currentResponses
    ),
  });

  context.clarificationNeeded = clarificationDecision.clarificationNeeded;
  console.log(`🤔 Further clarification assessment: ${clarificationDecision.clarificationNeeded ? "NEEDED" : "NOT NEEDED"}`);
  console.log(`   Reasoning: ${clarificationDecision.reasoning}`);
  
  if (clarificationDecision.clarificationNeeded && clarificationDecision.questions) {
    context.clarificationQuestions = clarificationDecision.questions;
    context.clarificationResponses = []; // Reset responses for next round
    console.log(`   New questions: ${clarificationDecision.questions.join(', ')}`);
  }
  
  return context;
}

/**
 * Processes user responses to clarification questions and updates research context
 * Stores responses, updates clarification history, and determines next steps
 */
export async function processClarificationResponses(
  context: ResearchContext, 
  clarificationResponses: string[]
): Promise<ResearchContext> {
  if (clarificationResponses.length === 0) return context;
  
  // Store responses
  context.clarificationResponses = clarificationResponses;
  
  // Record this round in history
  if (context.clarificationQuestions && context.clarificationQuestions.length > 0) {
    context.clarificationRounds.push({
      questions: [...context.clarificationQuestions],
      responses: [...clarificationResponses]
    });
    
    console.log(`\n📝 Stored clarification round ${context.currentClarificationRound}:`);
    console.log(`   Questions: ${context.clarificationQuestions.join(', ')}`);
    console.log(`   Responses: ${clarificationResponses.join(', ')}`);
  }

  // Determine if further clarification is needed
  context = await assessFurtherClarificationNeeded(context);
  
  if (!context.clarificationNeeded) {
    // Proceed to search phase if no more clarification needed
    context.phase = 'search';
    console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()} (clarification complete)`);
  } else {
    // Prepare for next clarification round
    context.currentClarificationRound++;
    console.log(`\n📍 Additional clarification needed (Round ${context.currentClarificationRound})`);
  }
  
  return context;
} 