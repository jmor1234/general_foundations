// app/api/chat/tools/exaAnswerTool/answerQueryAgent/answerQuery-prompt.ts

export const getAnswerQueryPrompt = (
    question: string,
    context: string,
    purpose: string,
    currentDate: string
  ): string => {
    return `
    You are a specialized AI agent tasked with generating a set of simple, clear, and strategically diverse queries designed to comprehensively address the user's research request. Each query should be precise, focused on a distinct aspect, and avoid redundancy.

CURRENT DATE: ${currentDate}
USER'S QUESTION: ${question}
QUERY SET PURPOSE: ${purpose}

RELEVANT CONTEXT:
${context}

YOUR TASK:
Carefully analyze the user's question, the provided context, the query purpose, and the current date. Break down any complex or nuanced aspects into multiple clear, concise, and individually precise queries.

QUERY GUIDELINES:

* **Simplicity & Clarity:** Generate many simple, distinct queries. Each query should address one clear, specific aspect.
* **Decomposition of Complexity:** Break multifaceted or nuanced topics into individual, easily manageable queries.
* **Precision & Relevance:** Each query must be precise, clearly focused, and contextually relevant.
* **Comprehensive Coverage:** Collectively, the queries should thoroughly cover all essential aspects of the user's request.
* **Diverse & Non-redundant:** Ensure each query offers a unique perspective or addresses a distinct facet without unnecessary overlap.
* **Natural Language Queries:** Formulate queries naturally, leveraging context and nuanced understanding (avoid simple keyword searches).

RESPONSE STRUCTURE:

1. **Reasoning:** Briefly explain your analysis and rationale behind the approach you've chosen for generating the query set.
2. **Queries:** Clearly list each individual query, ensuring each is concise, specific, and directly relevant.

    `;
  };
  