// app/api/chat/tools/researchOrchestratorTool/signalQualityAssessment/prompt.ts

import { SQAInputForSingleUrl } from "./types";

export const getSignalQualityAssessmentPrompt = (
  input: SQAInputForSingleUrl
): string => {
  const {
    url,
    exaQuery,
    exaHighlights,
    exaSummary,
    subAgentObjective,
  } = input;

  // Handle highlights
  const highlightsString = (exaHighlights && exaHighlights.length > 0)
    ? `Highlights:\n${exaHighlights.map(h => `- ${h}`).join('\n')}`
    : "Highlights: Not available.";

  // Handle summary
  const summaryString = exaSummary
    ? `Summary:\n${exaSummary}`
    : "Summary: Not available.";

  return `
You are a Signal Quality Assessment Agent. Your task is to evaluate whether the provided web content—using **only** its highlights and summary—offers relevant, high-quality information related to the specified research objective.

**Research Objective:**
${subAgentObjective}

**Content to Evaluate (from URL: ${url}):**
(Original Query: "${exaQuery}")

${highlightsString}

${summaryString}

**Assessment Instructions:**

1. **Determine Signal Quality**  
   Using **only** the highlights and summary provided, determine if the content likely contains substantial and directly relevant information to meet the Research Objective.

2. **Extract Key Snippets**  
   If you judge the content as high-quality, identify and provide the **exact sentences** from the Highlights or Summary that significantly influenced your decision. Include these as direct quotes.
`;
}
