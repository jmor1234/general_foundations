// app/api/chat/tools/research/search/prompts.ts

import { ResearchContext } from '../shared/types';
import { formatCurrentDateTime } from '../shared/utils';

/**
 * Determines appropriate number of initial web searches based on query complexity
 */
export const searchDepthPrompt = (
  conversationContext: string,
  currentIntent: string,
  clarificationResponses: string[] = []
) => `Determine the appropriate number of initial web searches needed for this query:

Conversation Context: ${conversationContext}
User Intent/Question: ${currentIntent}
${clarificationResponses.length > 0 ? `Clarification Responses: ${clarificationResponses.join('\n')}` : ''}

Based on complexity, decide how many searches (2-4) would be appropriate:
- 2 searches: For simple, straightforward queries with clear focus
- 3 searches: For moderately complex topics that benefit from multiple perspectives
- 4 searches: For complex or multifaceted topics requiring broader coverage

Provide a number and explanation for your decision.`;

/**
 * Generates initial search queries to gather comprehensive information
 */
export const initialSearchQueryPrompt = (
  context: ResearchContext,
  count: number
) => `Generate exactly ${count} search queries to gather comprehensive information:

Conversation Context: ${context.conversationContext}
User Intent: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound + 1}
${context.clarificationRounds.length > 0 
  ? `All Clarifications: ${context.clarificationRounds.map((r, i) => 
    `Round ${i+1}:
     - Questions: ${r.questions.join(', ')}
     - Answers: ${r.responses.join(', ')}`
  ).join('\n')}` 
  : ''}

Current Date: ${formatCurrentDateTime()}

Generate ${count} queries that:
- Cover different aspects of the topic
- Are specific, focused, and clearly worded
- Will yield relevant but diverse results
- Help build a comprehensive understanding

For each query, select the appropriate search type:
- "keyword": Use for specific terms, names, or exact phrases that should appear in results
- "neural": Use for conceptual searches requiring semantic understanding
- "auto": Only use when uncertain which type is better`;

/**
 * Generates targeted follow-up searches based on what's already known and what's missing
 */
export const followupSearchQueryPrompt = (
  context: ResearchContext,
  count: number,
  cumulativeKnowledge: string,
  missingInformationSummary: string
) => `Based on previous search results, generate ${count} highly targeted follow-up searches to fill specific knowledge gaps:

Conversation Context: ${context.conversationContext}
User Intent: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound + 1}
${context.clarificationRounds.length > 0 
  ? `All Clarifications: ${context.clarificationRounds.map((r, i) => 
    `Round ${i+1}:
     - Questions: ${r.questions.join(', ')}
     - Answers: ${r.responses.join(', ')}`
  ).join('\n')}` 
  : ''}

====== WHAT WE ALREADY KNOW ======
${cumulativeKnowledge}
==============================

====== INFORMATION STILL MISSING ======
${missingInformationSummary}
==================================

Previous Search Rounds:
${context.searchRounds.map((round, i) => 
  `Round ${i+1}:
  - Queries: ${round.queries.map(q => q.query).join(', ')}
  - Key findings: ${round.contentSummary || "No content summary"}`
).join('\n\n')}

Current Date: ${formatCurrentDateTime()}

Generate ${count} queries that:
- Target SPECIFIC information gaps identified above
- Are specific, focused, and clearly worded
- Avoid searching for information we already have
- Use precise terminology related to the topic

For each query, select the appropriate search type:
- "keyword": Use for specific terms, names, or exact phrases that should appear in results
- "neural": Use for conceptual searches requiring semantic understanding
- "auto": Only use when uncertain which type is better`; 