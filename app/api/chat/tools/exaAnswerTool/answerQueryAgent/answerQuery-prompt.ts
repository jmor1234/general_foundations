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
  Formulate a carefully crafted set of queries that strategically break down the user's research objective into individual, focused queries. Each query should address a distinct, important facet or angle.
  
  QUERY STRATEGY:
  - **Strategic Query Set:** Formulate multiple queries strategically designed to collectively achieve comprehensive coverage.
  - **Focused Precision:** Each query must be clear, targeted, and individually concise, addressing specific, contextually relevant aspects.
  - **Comprehensive Coverage:** Collectively, the queries must cover all significant angles and essential facets relevant to the user's question.
  - **Diverse & Non-redundant:** Ensure diversity among queries, avoiding overlap or redundancy.
  - **Full-Neural Queries:** Queries should leverage natural language understanding, nuance, and detailed context (avoid keyword-based queries).
  
  OUTPUT STRUCTURE:
  1. **Reasoning:** Clearly explain your analysis of the user's question, context, purpose, and current date. Justify your strategic approach in formulating the query set.
  2. **Queries:** List each query individually, clearly, and separately.
  `;
  };
  