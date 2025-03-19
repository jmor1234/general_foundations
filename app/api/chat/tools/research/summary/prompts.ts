// app/api/chat/tools/research/summary/prompts.ts

import { ResearchContext } from '../shared/types';

/**
 * Creates a structured outline of all discovered information
 */
export const knowledgeOutlinePrompt = (
  context: ResearchContext,
  allContentSummaries: string,
  clarificationSummary: string
) => `Based on all search results across all rounds, create a comprehensive outline of what we've learned about the user's question.

User Question: ${context.currentIntent}
${clarificationSummary ? `\nClarification Exchanges:\n${clarificationSummary}` : ''}

Information from all search rounds:
${allContentSummaries}

Create a structured outline of all the information discovered, organized by topic or theme. Focus on factual information directly relevant to the user's question.`;

/**
 * Generates the final comprehensive research summary
 */
export const finalResearchSummaryPrompt = (
  context: ResearchContext,
  cumulativeKnowledge: string
) => `Create a comprehensive, well-structured research summary that answers the user's question based on all the information gathered during our research process.

User Question: ${context.currentIntent}

${context.clarificationRounds.length > 0 
  ? `Clarification Process:
${context.clarificationRounds.map((round, idx) => 
  `Round ${idx + 1}:
  Questions: ${round.questions.join('\n')}
  Answers: ${round.responses.join('\n')}`
).join('\n\n')}` 
  : ''}

Research Process:
- Conducted ${context.searchRounds.length} rounds of searches
- Executed ${context.searchQueries.length} total search queries
- Found ${context.searchResults.length} sets of results

===== COMPREHENSIVE RESEARCH FINDINGS =====
${cumulativeKnowledge}
=========================================

Your task is to:
1. Synthesize all this information into a cohesive, comprehensive answer to the user's question
2. Structure the information logically with clear sections and subsections when appropriate
3. Include relevant details, data points, and insights discovered during research
4. Maintain a neutral, informative tone focused on accuracy
5. Include a "Sources" section at the end with a numbered list of the most important sources

Format the response as a complete, polished research summary that directly addresses the user's query.`; 