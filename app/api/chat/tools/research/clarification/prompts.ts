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

IMPORTANT: Recognize when users are INTENTIONALLY delegating parameter selection to you:
- If the user explicitly asks you to "find opportunities" or "identify the best options"
- If they respond with phrases like "that's for you to determine" or "you decide"
- If they indicate they want an exploratory or broad search without constraints
In these cases, you should NOT require further clarification and should proceed with search.

Balance seeking precision with respecting user autonomy. If it's clear the user wants you to make decisions or conduct open-ended research, proceed to search even without specific parameters.

If clarification is genuinely needed, provide 1-3 specific, focused questions that would most improve search results.`;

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

IMPORTANT CONSIDERATIONS:
- If the user has indicated they want YOU to determine parameters (saying things like "you decide" or "that's for you to determine"), accept this as a valid directive and DO NOT ask for more clarification
- If the user appears frustrated or has repeatedly provided vague responses, this likely indicates they want you to proceed with the information available
- Recognize exploratory and open-ended research requests as valid approaches that don't always require specific parameters

Only request additional clarification if it is ABSOLUTELY necessary for conducting meaningful research. If previous rounds have provided sufficient context or if the user has delegated parameter selection to you, proceed to search.

If more clarification is genuinely needed, provide 1-3 specific, focused questions that address remaining unclear aspects.`; 