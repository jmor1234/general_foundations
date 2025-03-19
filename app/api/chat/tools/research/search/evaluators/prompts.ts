// app/api/chat/tools/research/search/evaluators/prompts.ts

import { ResearchContext } from '../../shared/types';

/**
 * Prompt to evaluate if additional searches are needed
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
 * Prompt to reassess if more searches are needed after multiple rounds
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
 * Prompt to evaluate the relevance of an individual search result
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

/**
 * Prompt to create a summary of missing information
 */
export const missingInformationPrompt = (additionalSearchReasoning: string) => `
Based on the following analysis of what information is missing or incomplete, create a targeted and structured summary of information gaps:

ORIGINAL ANALYSIS:
${additionalSearchReasoning}

Your task is to:
1. Identify the specific information gaps mentioned
2. Organize them into clear, distinct categories 
3. Present them as a focused list of what we need to find out

Format your response as a concise, structured list of information gaps.
Focus on making it actionable for generating targeted search queries.
`;

/**
 * Prompt to create a summary of search result content
 */
export const contentSummaryPrompt = (
  highlights: string[], 
  summaries: string[]
) => `
Create a cohesive, structured summary of the following search result content:

HIGHLIGHTS:
${highlights.join('\n\n')}

SUMMARIES:
${summaries.join('\n\n')}

Your task is to:
1. Synthesize the key information across all content
2. Organize it into logical sections/themes
3. Highlight the most important facts, data points, and perspectives
4. Note any contradictions or differing viewpoints
5. Include relevant dates, statistics, or quotations when available

Format your response as a clear, well-structured information summary that captures the essence of all the provided content.
`;

/**
 * Prompt to create a cumulative knowledge representation
 */
export const cumulativeKnowledgePrompt = (
  context: ResearchContext,
  allContentSummaries: string
) => `
Create a comprehensive representation of all knowledge gathered through our search process so far:

User Question: ${context.currentIntent}
Rounds Completed: ${context.searchRounds.length}

CONTENT FROM ALL SEARCH ROUNDS:
${allContentSummaries}

Your task is to:
1. Create a cohesive synthesis of ALL information discovered so far
2. Organize it into logical sections based on themes/aspects of the question
3. Highlight key facts, data, expert opinions, and perspectives
4. Note areas where information may be incomplete or contradictory
5. Include relevant dates, statistics, and sources when available

Format your response as a clear, well-structured knowledge representation that could be used to draft a comprehensive answer to the user's question.
`; 