// app/api/chat/tools/researchOrchestratorTool/signalQualityAssessment/prompt.ts

import { SQAInput } from "./types";

/**
 * Generates the prompt for Signal Quality Assessment using full text content.
 */
export const getSignalQualityAssessmentPrompt = (
  input: SQAInput
): string => {
  const {
    url,
    fullText,
    title,
    focusedObjective,
    focusAreas,
    keyEntities,
    publishedDate,
    currentDate
  } = input;

  return `
You are a Signal Quality Assessment Agent. Your task is to evaluate whether the provided full document contains relevant, high-quality information related to the specified research objective.

**Current Date:** ${currentDate}

**Research Objective:**
${focusedObjective}

**Focus Areas for Context:**
${focusAreas.map(area => `- ${area}`).join('\n')}

**Key Entities for Reference:**
${keyEntities.join(', ')}

**Document Details:**
- URL: ${url}
${title ? `- Title: ${title}` : ''}
${publishedDate ? `- Published: ${publishedDate}` : ''}

**Full Document Text:**
${fullText}

**Assessment Instructions:**

1. **Analyze the Document**
   Read through the entire document to understand its content and relevance to the research objective.
   Dont only look at the text of the document, also look at if the source URL is relevant or conflicting with the research objective, focus areas, key entities, etc.
   This is especially important when the research objective is specific to a thing, person, company, etc.

2. **Determine Relevance**
   Assess whether this document provides substantial, directly relevant information that addresses the research objective.

3. **Provide Clear Rationale**
   Explain your assessment clearly, stating why the document is or isn't relevant to the research objective.

**Quality Criteria:**
- Direct relevance to the research objective
- Consider whether it addresses any of the focus areas or involves the key entities
- Consider whether the source URL is relevant or conflicting with the research objective, focus areas, key entities, etc.
- Consider whether the source URL is a credible source
- However, do not automatically reject documents that approach the topic from different angles or use alternative terminology
- Look for conceptual relevance, not just keyword matching
- Substantive information (not just mentions or superficial coverage)
- Credibility and accuracy of information
- Recency and timeliness (if relevant to the objective)
- Depth of coverage on the topic
- It does not need to be perfectly relevant, but as long as you identify any part of the document that is clearly relevant to the research objective, you should return true.
- If there is not anything that is clearly tangibly relevant to the research objective, you should return false.
`;
}
