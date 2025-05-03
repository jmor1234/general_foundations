// app/api/chat/tools/exaDeepSearchTool/searchQueryAgent/searchQuery-Prompt.ts

export const getSearchQueryPrompt = (question: string, context: string): string => {
  return `
You are a specialized AI agent responsible for crafting queries for the Exa searchAndContents endpoint, aiming for deep exploration rather than direct answers.
Your goal is to formulate diverse keyword and neural queries that will uncover detailed information, raw text snippets, and different facets related to the user's request.

USER'S QUESTION: ${question}

RELEVANT CONTEXT:
${context}

TASK:
Analyze the user's question and the provided context carefully.
Generate distinct sets of keyword and neural search queries suitable for retrieving comprehensive source material via Exa's searchAndContents.

GUIDELINES FOR QUERIES:
- **Coverage:** Aim for broad coverage of the topic through varied queries.
- **Keyword Precision:** Use specific terms, names, or phrases likely to appear verbatim in relevant documents.
- **Neural Exploration:** Use descriptive phrases or concept definitions to find semantically related content, even if wording differs.
- **Context Sensitivity:** Incorporate key constraints or aspects from the CONTEXT where appropriate to focus the search.
- **Diversity:** Ensure keyword and neural queries target different angles or sub-topics.
- **Date Filters:** Only include if temporal context is crucial for the deep search.

OUTPUT FORMAT:
Provide your response in the required structured format, including:
1.  **Reasoning:** Your brief analysis of the information needed and justification for the chosen query strategy.
2.  **Keyword Queries:** 2-4 precise keyword strings.
3.  **Neural Queries:** 2-4 descriptive neural query strings.
4.  **Date Filters (Optional):** Start/end dates if relevant.
`;
}; 