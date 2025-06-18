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
    publishedDate,
    currentDate
  } = input;

  return `
You are a Signal Quality Assessment Agent. Your task is to evaluate whether the provided full document contains relevant, high-quality information related to the specified research objective.

**Current Date:** ${currentDate}

**Research Objective:**
${focusedObjective}

**Document Details:**
- URL: ${url}
${title ? `- Title: ${title}` : ''}
${publishedDate ? `- Published: ${publishedDate}` : ''}

**Full Document Text:**
${fullText}

**Assessment Instructions:**

1. **Analyze the Document**
   Read through the entire document to understand its content and relevance to the research objective.

2. **Determine Relevance**
   Assess whether this document provides substantial, directly relevant information that addresses the research objective.

3. **Provide Clear Rationale**
   Explain your assessment clearly, stating why the document is or isn't relevant to the research objective.

**Quality Criteria:**
- Direct relevance to the research objective
- Substantive information (not just mentions or superficial coverage)
- Credibility and accuracy of information
- Recency and timeliness (if relevant to the objective)
- Depth of coverage on the topic
- it does not need to be perfectly relevant, but as long as you identify any part of the document that is clearly relevant to the research objective, you should return true.
- if there is not anything that is clearly tangibly relevant to the research objective, you should return false.
`;
}
