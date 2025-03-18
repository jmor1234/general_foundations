// app/api/chat/tools/prompts/summary.ts
import { ResearchContext } from '../types/researchTypes';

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

/**
 * Condenses search results into a concise summary
 */
export const contentSummaryPrompt = (
  allHighlights: string[],
  allSummaries: string[]
) => `Condense the following information extracted from web search results into a concise summary of key facts and insights. Focus on extracting the most important and unique information.

Highlights from search results:
${allHighlights.map((h, index) => `[${index+1}] ${h}`).join('\n\n')}

Summaries from search results:
${allSummaries.map((s, index) => `[${index+1}] ${s.slice(0, 300)}...`).join('\n\n')}

Provide a bullet-point summary of the key facts and insights from this information. Avoid repetition and focus on the most substantive information. Limit to 6-8 bullet points.`;

/**
 * Creates a comprehensive summary of what's known so far
 */
export const cumulativeKnowledgePrompt = (
  context: ResearchContext,
  allContentSummaries: string
) => `Based on all search results across previous rounds, create a comprehensive summary of what we know so far about the user's question. Focus on key facts and information that directly relates to answering the question.

User Question: ${context.currentIntent}
${context.clarificationRounds.length > 0 
  ? `Clarifications: ${context.clarificationRounds.map(r => r.responses.join(", ")).join(" | ")}` 
  : ''}

Information from previous search rounds:
${allContentSummaries}

Create a concise but comprehensive summary of what we have learned so far. Structure it clearly to show what major aspects of the query have been covered and what information we already have. Highlight key facts, data points, and insights.`;

/**
 * Identifies specific information gaps to target in follow-up searches
 */
export const missingInformationPrompt = (
  additionalSearchReasoning: string
) => `Based on the following evaluation of search results, create a focused, structured summary of what specific information is still missing or needs more detail.

Evaluation reasoning: ${additionalSearchReasoning}

Create a bullet-point list of the specific information gaps that new searches should target. Be precise about what we still need to learn.`; 