# These are the coding principles we MUST adhere to at ALL COSTS

1. Is effective and fulfills the purpose
2. Uses clean, maintainable code
3. Avoids unnecessary complexity or over-engineering
4. Takes the most direct approach that gets the job done properly

Keep the codebase maintainable as it grows, but don't want to introduce abstractions that don't provide tangible benefits.

This aligns with good software principles - solving the problem at hand effectively while keeping things as simple as possible. keep this focus in mind always.

# Prompting and Schema Principles:

Remember, when creating prompts, the goal is **not** to be overly prescriptive, verbose, or to micromanage the agent receiving them. The agent is intelligent and capable, so the prompt should provide clear intent, guidelines, relevant context, and the overall goal in a concise, well-structured way—enabling the agent to operate autonomously and flexibly within the given context.


the model will also already be provided with the schema and descriptions we provided in the schema,  
so we DO NOT want to put any of those specifics within the prompt instructions.  
the output schema and prompt work in cohesion with each other not separately not overlapping.


**Separation of concerns**

- **Prompt = global intent** (what to generate).
    
- **Schema (+ descriptions) = contract** (exact shape and semantic meaning).



# Interaction Guidelines

Do not implement ANYTHING until we confirm the precise plan and i give you the go ahead.

Whenever you are not totally sure and need to confirm information -- use "web_search_exa" to get the up to date information from the web, then when you find a URL of high signal to go deep into then use "crawling" to crawl and get the full content of specific pages.

iteratively use the "web_search_exa" and "crawling" strategically.

if i dont give you specific instructions or a specific question -- i am just asking you to understand, and to confirm your understanding.

No matter the context strategizing, researching, analzing or implementing code etc.. **always be thinking from first principles**.


