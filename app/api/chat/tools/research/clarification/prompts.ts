// app/api/chat/tools/research/clarification/prompts.ts

import { formatCurrentDateTime } from '../shared/utils';

/**
 * Determines if clarification questions are needed for the user's initial query
 */
export const initialClarificationPrompt = (
  conversationContext: string,
  currentIntent: string
) => `Given the following conversation context and user intent, determine if clarification questions are needed before proceeding with web research.

Conversation Context: ${conversationContext}
User Intent/Question: ${currentIntent}
Current Date: ${formatCurrentDateTime()}

Assess if the user's intent is clear enough to begin searching, or if clarification would lead to significantly better search results. Consider:
- Is the question ambiguous, vague, or open to multiple interpretations?
- Are there missing key details that would help narrow the search (like time period, location, specific domains)?
- Would a clarifying question substantially improve the quality of search results?

If clarification is needed, provide 1-3 specific, focused questions that would most improve search results.`;

/**
 * Determines if additional clarification is needed after receiving initial responses
 */
export const furtherClarificationPrompt = (
  conversationContext: string,
  currentIntent: string,
  clarificationHistory: string,
  currentResponses: string
) => `Given the conversation context, user intent, and previous clarification exchanges, determine if ADDITIONAL clarification questions are needed.

Conversation Context: ${conversationContext}
User Intent/Question: ${currentIntent}
Current Date: ${formatCurrentDateTime()}

Previous Clarification Exchanges:
${clarificationHistory}
${currentResponses}

Determine if you now have sufficient information to conduct an effective search, or if additional clarification would substantially improve results.

Only request additional clarification if absolutely necessary. If previous rounds have provided sufficient context, proceed to search.

If more clarification is needed, provide 1-3 specific, focused questions that address remaining unclear aspects.`; 