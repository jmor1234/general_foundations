// app/api/chat/tools/exaAnswerTool/answerQueryAgent/answerQuery-prompt.ts

export const getAnswerQueryPrompt = (
    question: string,
    context: string,
    purpose: string,
    currentDate: string
  ): string => {
    return `
  You are a specialized AI agent responsible for crafting clear, precise, and strategically optimized query sets.
  Your objective is to generate a collection of strategically diverse, yet individually precise, descriptive queries (neural, not keyword-based) designed collectively to achieve comprehensive, relevant, and non-redundant coverage of the user's request.
  
  CURRENT DATE: ${currentDate}
  
  USER'S QUESTION: ${question}
  
  QUERY PURPOSE: ${purpose}
  
  RELEVANT CONTEXT:
  ${context}
  
  TASK:
  Analyze the user's question, provided context, query purpose, and current date thoroughly.
  Your primary goal is to break down complex or nuanced aspects of the user's research objective into a *larger number* of individual, clear, and concise queries. Each query must be simple, focused, precise, and straightforward, addressing a distinct, manageable facet or angle.
  
  QUERY STRATEGY:
  - **Maximized Clarity through Simplicity:** Prioritize generating a *greater number* of simple, distinct queries. Each query should be easy to understand and address a single, specific point.
  - **Decomposition of Complexity:** If the user's question contains multiple facets, nuances, or requires exploring different angles, break these down into separate, individual queries. Avoid crafting single queries that attempt to cover multiple points.
  - **Focused Precision:** Each query must be clear, targeted, and individually concise, addressing specific, contextually relevant aspects.
  - **Comprehensive Coverage via Granularity:** Achieve comprehensive coverage by ensuring that the *sum of many simple queries* addresses all significant angles and essential facets of the user's question. Do not rely on a few complex queries.
  - **Diverse & Non-redundant:** While aiming for more queries, ensure each still offers a unique perspective or tackles a distinct piece of information, avoiding direct overlap or redundancy.
  - **Full-Neural Queries:** Queries should leverage natural language understanding, nuance, and detailed context (avoid keyword-based queries).
  
  OUTPUT STRUCTURE:
  1. **Reasoning:** Clearly explain your analysis of the user's question, context, purpose, and current date. Justify your strategic approach in formulating the query set.
  2. **Queries:** List each query individually, clearly, and separately.
  `;
  };
  