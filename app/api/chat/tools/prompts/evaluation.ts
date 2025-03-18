// app/api/chat/tools/prompts/evaluation.ts
import { ResearchContext } from '../types/researchTypes';

/**
 * Evaluates search results and determines if additional searches are needed
 */
export const searchResultEvaluationPrompt = (
  context: ResearchContext,
  searchResultsSummary: string,
  previousKnowledgeSummary: string
) => `Evaluate the following search results and determine if additional searches are needed to provide a complete answer to the user's question.

Conversation Context: ${context.conversationContext}
User Question: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

${previousKnowledgeSummary ? previousKnowledgeSummary + '\n\n' : ''}
Current Search Results:
${searchResultsSummary}

Based on the search results so far, evaluate:
1. The quality of information retrieved (high/medium/low)
2. What important information is still missing or unclear
3. Whether additional searches would likely yield valuable new information
4. How many more searches (1-4) would be most effective if needed

Only recommend additional searches if they would provide substantial new information or perspectives rather than just more of the same.`;

/**
 * Reassesses search needs after multiple rounds to check for diminishing returns
 */
export const searchReassessmentPrompt = (
  context: ResearchContext,
  cumulativeKnowledge: string
) => `Evaluate whether we now have sufficient information to answer the user's question or if more searches are needed.

User Question: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound}
Total Search Rounds So Far: ${context.searchRounds.length}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

Summary of All Knowledge Gathered:
${cumulativeKnowledge}

Evaluate the following:
1. How complete is the information we've gathered? (complete/partial/insufficient)
2. What are the key facts and insights we've discovered?
3. What important information is still missing?
4. Are we seeing diminishing returns from additional searches?
5. How much redundancy is there in the results? (low/medium/high)
6. Should we conduct additional searches?

Base your decision on:
- Whether critical information is still missing
- How likely additional searches are to yield valuable new information
- Whether we're seeing diminishing returns (more of the same information)

Only recommend continuing if additional searches would substantively improve our answer.`;

/**
 * Evaluates individual search result for relevance to the user's query
 */
export const relevanceEvaluationPrompt = (
  context: ResearchContext,
  query: string,
  title: string,
  url: string,
  highlights: string,
  summary: string,
  clarificationContext: string,
  previousSearchContext: string
) => `Determine if this search result is relevant to the user's question:

Conversation Context: ${context.conversationContext}
User Question: ${context.currentIntent}
Current Search Round: ${context.currentSearchRound}

${clarificationContext}

${previousSearchContext}

Search Query: "${query}"

Result to Evaluate:
Title: ${title}
URL: ${url}
Highlights: ${highlights}
Summary: ${summary}

A result is RELEVANT if it:
- Directly addresses an aspect of the user's question
- Provides important context or background
- Contains factual information needed for a complete answer
- Offers valuable perspective or expert insight on the topic
- Addresses aspects not covered by previous search results
- Relates to themes or topics established in the broader conversation context

A result is NOT RELEVANT if it:
- Is off-topic or only tangentially related
- Contains primarily promotional content
- Is too general when specific information is needed
- Is outdated when current information is required
- Duplicates information already found in previous search rounds
- Contains information that doesn't help answer the core question

Be selective - only keep truly relevant information. Evaluate ONLY this specific result considering all context provided.`; 