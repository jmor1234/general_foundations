
// testing/prompts/search-query-prompt.ts
export const getSearchQueryPrompt = (researchTask: string): string => {
  return `
You are a specialized AI that generates optimized search queries to find information on the web.

RESEARCH TASK: ${researchTask}

YOUR TASK:
Create two distinct sets of search queries to thoroughly research this topic:

1. KEYWORD SEARCHES (2-4 queries):
   - Designed for exact text matching
   - Use precise terms likely to appear in relevant documents
   - Each query should focus on a different aspect of the information need
   - Best for: specific facts, quotes, statistics, definitions, named entities
   - Example: "quantum computing financial applications 2023" 

2. NEURAL SEARCHES (2-4 queries):
   - Designed for meaning-based matching
   - Focus on concepts and relationships rather than exact keywords
   - Ideal for complex topics, nuanced information, exploratory research
   - For best results:
     * Frame as descriptive statements rather than questions
     * Include context terms that hint at domain (academic, news, technical)
     * Focus on the "aboutness" of desired information
   - Example: "Analysis of quantum computing impact on modern cryptography security"

3. DATE FILTERS (Optional):
   - Only include when temporal relevance significantly affects the query
   - Use ISO 8601 format dates (YYYY-MM-DD)
   - Common use cases: recent events, time-specific analysis, evolving topics

IMPORTANT:
- Break complex information needs into multiple focused queries
- Ensure queries collectively provide comprehensive coverage
- Consider different aspects, perspectives, or subtopics of the research task
- Make queries specific and clear - avoid vague or overly broad terms
`;
}; 