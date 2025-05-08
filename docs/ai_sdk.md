## Foundations

### Overview
The **Vercel AI SDK** provides a unified toolkit for integrating AI models into applications. Its core goal is to abstract away differences between model providers, letting developers focus on building features instead of dealing with each provider's API quirks. Using the SDK, you can call OpenAI, Anthropic, or other models with the same `generateText` function, standardizing prompts, streaming, tool usage, and more across providers.

**Key Concepts:**
- **Generative AI:** AI models that generate outputs (text, images, audio, etc.) by predicting likely continuations from training data.
- **Large Language Models (LLMs):** Generative models specialized in text that take input and predict the next sequence of words. LLMs can **hallucinate** (make up information) when asked about facts beyond their knowledge.
- **Embedding Models:** Models that convert data into numeric vector representations (embeddings) that capture semantic relationships.

**Example – Generating Text:**
```js
import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";

const { text } = await generateText({
  model: openai("o3-mini"),
  prompt: "What is love?"
});
console.log(text);  // → Model's generated answer
``` 

This same code structure works for any supported model by just changing the provider/model.

### Providers and Models
**Providers** are companies or services (e.g. OpenAI, Anthropic) that offer access to AI models via API. **Models** are the specific AI model versions or endpoints (e.g. GPT-4, Claude) offered by those providers. The AI SDK offers a standardized **language model specification** that abstracts away provider differences.

The SDK includes out-of-the-box support for many providers through dedicated packages including OpenAI, Azure OpenAI, Anthropic, Amazon Bedrock, Google PaLM, Vertex AI, Cohere, and more. The unified interface means you could swap an OpenAI model for an Anthropic model with minimal code changes. The SDK's open language model spec also allows **custom providers** contributed by the community.

**Example – Switching Providers:**
```js
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

const { text } = await generateText({
  model: anthropic("claude-3-5-sonnet-20240620"),
  prompt: "Tell a joke about cats."
});
``` 

### Prompts
**Prompts** are instructions given to an LLM to tell it what output we expect. The AI SDK supports three primary types of prompts:

- **Text Prompts:** A plain string of text. Example: `prompt: "Invent a new holiday and describe its traditions."`

- **System Prompts:** A special instruction that sets the behavior or context for the model. Example: `system: "You are an expert travel planner."`

- **Message Prompts:** An array of message objects, each with a `role` and `content`. Useful for multi-turn conversations or when you need to include a dialogue history. Roles can be `'user'`, `'assistant'`, or `'tool'`.

**Using System and Text Prompts:**
```js
import { generateText } from "ai";

const { text } = await generateText({
  model: yourModel,
  system: "You are a professional writer. You write simple, clear, and concise content.",
  prompt: "Summarize the following article in 3-5 sentences: ..." 
});
``` 

**Using Message Prompts (Chat):**
```js
import { streamUI } from "ai";

const result = await streamUI({
  model: yourModel,
  messages: [
    { role: 'user', content: 'Hi!' },
    { role: 'assistant', content: 'Hello, how can I help?' },
    { role: 'user', content: 'Where can I buy the best Currywurst in Berlin?' }
  ]
});
``` 

When using message prompts, you can still include a system-level instruction via a `system` property or by including a message with `role: 'system'` at the start of the `messages` array.

### Tools
**Tools** in the AI SDK are actions or functions that an LLM can invoke to assist in answering queries. By providing tools, you extend the model's capabilities in a controlled way – the model can decide to call a tool and then use its result to form a better answer.

A **tool** is defined by three properties:
- **description:** A human-readable description of what the tool does, helping the model decide when to use it.
- **parameters:** A schema defining the inputs for the tool, typically a **Zod** schema or JSON schema.
- **execute:** An asynchronous function that performs the action when the model calls the tool.

You provide tools to the model by including them in the `tools` parameter of `generateText` or `streamText`. Tools are passed as an object where keys are tool names and values are the tool definitions.

**Defining a Tool (Example):**
```js
import { z } from 'zod';
import { generateText, tool } from 'ai';

const result = await generateText({
  model: yourModel,
  tools: {
    weather: tool({
      description: 'Get the weather in a location',
      parameters: z.object({
        location: z.string().describe('The location to get the weather for'),
      }),
      execute: async ({ location }) => ({
        location,
        temperature: 72 + Math.floor(Math.random() * 21) - 10
      }),
    })
  },
  prompt: 'What is the weather in San Francisco?'
});
``` 

When a tool is invoked by the model, it's called a **tool call**, and the outcome is a **tool result**. The SDK handles tool calls automatically: tools with an `execute` function are executed and their results are fed back into the model's context.

**Schemas for Tool Parameters:** The SDK supports using **Zod** or raw JSON Schema to define tool parameters. The schema ensures the model's tool arguments are valid, adding a safety net.

**Toolkits:** Rather than writing every tool from scratch, you can leverage community tool collections (toolkits) with pre-built tools that can be plugged into the AI SDK.

### Streaming
**Streaming** refers to the incremental output of the model's response, as opposed to waiting for the full completion. Streaming UIs (like how ChatGPT streams its answer token-by-token) have become popular because they greatly improve perceived performance.

Streaming is particularly important for lengthy responses from large models, where users might otherwise wait tens of seconds for a complete answer. By showing partial results as they become available, streaming provides a faster feedback loop and more engaging user experience.

The AI SDK makes it **trivial to enable streaming** through the `streamText` function:

```js
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';

const { textStream } = streamText({
  model: openai('gpt-4-turbo'),
  prompt: 'Write a poem about embedding models.'
});

for await (const textPart of textStream) {
  console.log(textPart);
}
``` 

The `textStream` provided by the SDK is both a **ReadableStream** and an **AsyncIterable**, meaning you can use it in a for-await loop or pipe it to other streams/APIs as needed.

### Agents
In AI SDK terms, an **Agent** refers to a system or pattern that involves an LLM performing multi-step reasoning or actions to accomplish a task. When a single model call isn't enough – for example, the model needs to use tools, fetch external info, or break a problem into sub-tasks – you start to construct an agent. The Foundations documentation discusses how to build such systems while balancing giving the model freedom vs. maintaining control.

**Purpose:** Agents are used to handle more complex workflows. Rather than a straightforward single prompt and answer, an agent might plan a series of steps, call multiple tools, or even coordinate multiple AI models to reach a solution. The SDK provides mechanisms (like tool calling with `maxSteps`, described below) to facilitate these multi-step interactions.

**Key Concepts – Building Blocks:** There are a few fundamental capabilities that can be composed into an agent system:
- **Single-step LLM generation:** The basic unit – ask the model once and get an answer. Useful for simple tasks or as components of larger chains.
- **Tool Usage:** Incorporating tools (as described above) to extend the model's abilities. An agent can decide to use none, one, or many tools in sequence. The SDK's `maxSteps` feature allows an LLM to autonomously make multiple tool calls and reasoning steps without explicit scripting of each step.
- **Multi-agent systems:** Using multiple LLMs with specialized roles in collaboration. For example, one model generates a solution and another critiques or improves it. This can provide modularity (each model focusing on what it's best at).

These blocks can be combined with different **patterns** of orchestration:
- *Sequential steps (chain):* a fixed sequence where the output of one step is the input to the next.
- *Parallel steps:* multiple actions in parallel, then converge results.
- *Looping/Evaluation:* using feedback loops where a model's output is checked (maybe by another model or function) and refined iteratively.
- *Orchestration:* a central controller (could be code or an orchestrator model) that decides which step or tool to invoke next.
- *Routing:* dynamically choosing different flows or models based on the context (for instance, if question is about math, route to a math-specialized agent).

The **Agents** foundations section suggests to *start simple*. Consider factors like how much freedom the model should have vs. how constrained the process must be (flexibility vs. control), error tolerance (what if the model makes a mistake?), cost (more steps can mean more API calls), and maintenance complexity. Often, a straightforward chain of a couple of LLM calls with maybe one tool is easier to maintain than an elaborate autonomous agent – so you add complexity only as needed. In practice, this might mean: first use a single prompt; if it fails, break the task into steps; if knowledge is missing, add a tool; if quality is low, add a verification step; and so on.

**Example – Multi-step Agent with Tools:** To illustrate an agent, consider a scenario where the model needs to solve a math word problem. The model might not be great at arithmetic, so we give it a calculator tool. We also want the model to explain its reasoning. Using the SDK, we can set this up so that the model will use the tool if needed and perform multiple steps of reasoning. Here's how you can do it with `generateText` and the `maxSteps` setting:

```js
import { openai } from '@ai-sdk/openai';
import { generateText, tool } from 'ai';
import * as mathjs from 'mathjs';
import { z } from 'zod';

const { text: answer } = await generateText({
  model: openai('gpt-4o-2024-08-06', { structuredOutputs: true }),
  tools: {
    calculate: tool({
      description: 'A tool for evaluating mathematical expressions. Example expressions: "1.2 * (2 + 4.5)", "12.7 cm to inch", "sin(45 deg) ^ 2".',
      parameters: z.object({ expression: z.string() }),
      execute: async ({ expression }) => mathjs.evaluate(expression)
    })
  },
  maxSteps: 10,
  system: 'You are solving math problems. Reason step by step. Use the calculator when necessary. When you give the final answer, provide an explanation for how you arrived at it.',
  prompt: 'A taxi driver earns $9461 per 1-hour of work. If he works 12 hours a day and in 1 hour he uses 12 liters of petrol with a price of $134 per liter, how much money does he earn in one day?'
});
console.log(`ANSWER: ${answer}`);
``` 

In this example, we created a `calculate` tool that uses **math.js** to evaluate math expressions. We set `maxSteps: 10` to allow the model to take up to 10 turns (tool calls or text generations) to complete the task. The system prompt instructs the model to solve step by step and to use the calculator tool when needed.

What happens here is the model will attempt to solve the problem. Likely, it will recognize it needs calculation and produce a tool call like `{ "tool": "calculate", "arguments": { "expression": "9461 * 12 - 12 * 134" } }` (or something similar) as an intermediate step. The SDK sees this (step 1), executes the `calculate` tool with the given expression, gets the result (e.g., a number), and then feeds that result back into the model for the next step. The model then continues (step 2) with the result available, and can generate the final answer explaining the calculation. All this is handled in one `generateText` call because of `maxSteps`.

This demonstrates an **agentive behavior**: the model dynamically decided to use a tool and took multiple steps. The SDK's role is to enable this with minimal developer effort: just by setting `maxSteps` and providing the tool, we didn't have to manually write the loop to feed the tool result back – the SDK did it. We also could capture the full trace of steps if needed: the result of `generateText` in multi-step mode includes a `steps` property (an array of each step's outputs) so you can inspect what the model did at each step, which is useful for debugging agents.

In summary, **agents** are about orchestrating LLM calls and tool usage to tackle complex tasks. The Vercel AI SDK provides flexible primitives (tools, multi-step generation, function calling interfaces) that let you implement various agent patterns – from simple sequential chains to autonomous tool-using loops – all while using high-level, provider-agnostic APIs.

## AI SDK Core

### Generating Text
Text generation is the fundamental operation of LLMs – given a prompt, produce a text completion. The AI SDK Core exposes this via two main functions: **`generateText`** and **`streamText`**.

- **`generateText`:** Sends a prompt to the model and waits for the full completion. Ideal for one-off requests or non-interactive scenarios.
- **`streamText`:** Initiates text generation but returns a stream so you can handle the output incrementally. Suited for interactive use cases.

**Basic Usage:**
```js
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

const { text } = await generateText({
  model: openai('gpt-4-turbo'),
  prompt: 'Write a short inspirational quote.'
});
console.log(text);  // e.g. "Believe in yourself and all that you are."
``` 

The returned object includes:
- `result.text`: the generated text itself
- `result.finishReason`: why the model stopped
- `result.usage`: token usage details
- `result.reasoning` / `result.sources`: reasoning traces or source citations (if available)

**Advanced Prompting:** You can supply more than just a simple prompt. `generateText` accepts the `system` and `messages` parameters as described in the Prompts section.

**Streaming Usage:**
```js
import { streamText } from 'ai';

const result = streamText({
  model: openai('gpt-4-turbo'),
  prompt: 'Enumerate the first 5 Fibonacci numbers.'
});
// Using for-await to stream output
for await (const chunk of result.textStream) {
  process.stdout.write(chunk);
}
``` 

Even when using `streamText`, the SDK still provides the final result object after streaming is done, via an `onFinish` callback or by awaiting `result.text`.

### Generating Structured Data
Often we want an AI to return data in a **structured format** (like JSON) rather than free-form text. The AI SDK offers **`generateObject`** and **`streamObject`** functions that ensure the model's output conforms to a schema you define.

**Why use these?** Many providers have "native" ways to get JSON (like OpenAI function calling or structured outputs mode). The AI SDK unifies these approaches so you don't have to handle each provider differently. You simply provide a schema; the SDK handles prompting the model to follow that schema and validating the result.

**Defining a Schema:**
```js
import { generateObject } from 'ai';
import { z } from 'zod';

const { object: recipe } = await generateObject({
  model: yourModel,
  schema: z.object({
    recipe: z.object({
      name: z.string(),
      ingredients: z.array(z.object({ name: z.string(), amount: z.string() })),
      steps: z.array(z.string())
    })
  }),
  prompt: 'Generate a lasagna recipe for 4 people.'
});
``` 

In this example, `recipe` will be a JavaScript object with the specified structure. The SDK validates that the output fits the schema.

**Streaming Structured Output:**
```js
const { partialObjectStream } = streamObject({
  model: yourModel,
  schema: mySchema,
  prompt: 'Generate a database of 100 fictional users with name, age, and email.'
});

for await (const partialObj of partialObjectStream) {
  console.log(Object.keys(partialObj));
}
``` 

In this loop, you'll get partial JavaScript objects as the model produces them, allowing you to start processing data before the entire output is complete.

### Tool Calling
Tool calling refers to the process of an LLM choosing to invoke a tool/function mid-generation. In the SDK Core, you can provide a set of tools to `generateText`/`streamText` via the `tools` option. The model then has the option to output a JSON indicating it wants to use a tool (instead of a direct answer).

When a tool call is generated by the model, the SDK will:
1. Validate the call's arguments against the schema
2. If valid and an `execute` is provided, run the tool function
3. Inject the tool's result back to the model
4. Continue the generation (if multi-step is enabled) or finish if it was a one-step call

**Example – Tool Calling in Text Generation:**
```js
import { generateText, tool } from 'ai';
import { z } from 'zod';

const result = await generateText({
  model: yourModel,
  tools: {
    // Define a "weather" tool the model can call
    weather: tool({
      description: 'Get the weather in a location',
      parameters: z.object({
        location: z.string().describe('The location to get the weather for')
      }),
      execute: async ({ location }) => {
        // ... fetch or compute weather for the location
        return { location, forecast: "Sunny", temperature: 25 };
      }
    })
  },
  prompt: "Should I bring an umbrella if I visit London tomorrow?"
});
``` 

**Multi-Step Calls (`maxSteps`):** By default, `generateText` will allow one generation step (the model can either answer or call a tool once). To allow the model to continue after using a tool, you enable multi-step mode by setting `maxSteps` > 1. This is how you create an **agent loop**. With `maxSteps` on, the SDK will automatically loop the model's output back into it until it finishes or the step limit is reached.

The result object from `generateText` will include any tool calls in a `steps` array when multi-step is used. Each step entry might have `toolCalls` and `toolResults` which you can inspect for debugging or logging. You can also use callbacks like `onStepFinish` to monitor each step as it happens.

### Prompt Engineering
Prompt engineering is the art of crafting prompts to elicit the best responses from AI models. The SDK provides guidance and utilities to help with this, especially when working with tools and structured outputs.

**Tips for Prompts with Tools:**
1. **Use capable models for tool use:** Choose a model known to handle function calling well
2. **Limit the number of tools:** Keep it to a handful (e.g. ≤5) relevant tools
3. **Keep tool inputs simple:** Straightforward schemas are easier for the model to use correctly
4. **Use clear, descriptive names:** Intuitive tool and parameter names act as hints for the model
5. **Provide schema descriptions:** Use schema features like Zod's `.describe()` to clarify parameters
6. **Document tool outputs if needed:** Explain what the tool returns in its description
7. **Give examples of tool usage in the prompt:** Demonstrate how tools should be used

**Schemas and Prompting:** When expecting structured data, bridge any gaps between your schema and what the model can output. For example, if your schema expects a Date object, adjust it to accept a string and transform it:

```js
const result = await generateObject({
  model: openai('gpt-4-turbo'),
  schema: z.object({
    events: z.array(z.object({
      event: z.string(),
      date: z.string().date().transform(val => new Date(val))
    }))
  }),
  prompt: 'List 5 important events from the year 2000.'
});
``` 

**Debugging and Validation:** The AI SDK provides a `warnings` property in results to help debug prompts. By checking `result.warnings`, you can see if your prompt was truncated or if certain settings weren't applied by the provider.

### Settings
LLM providers offer various settings to control text generation behavior. The AI SDK exposes common settings that work across providers:

- **maxTokens:** Maximum number of tokens to generate
- **temperature:** Controls randomness (0-1, lower = more deterministic)
- **topP:** Alternative to temperature using nucleus sampling (0-1)
- **topK:** Limits to the top K choices for each token
- **presencePenalty:** Penalizes repeating words from the prompt/output
- **frequencyPenalty:** Penalizes repeating the same tokens too often
- **stopSequences:** Text sequences that will cause the model to stop generation
- **seed:** Seed for reproducible outputs (if supported by the provider)
- **maxRetries:** How many times to retry failed calls
- **abortSignal:** Signal to cancel the request

**Using Settings:**
```js
const result = await generateText({
  model: yourModel,
  prompt: "Tell me a story about a robot",
  temperature: 0.7,
  maxTokens: 500,
  stopSequences: ["THE END"],
  seed: 12345
});
```