// testing/exa-answer-test.ts

import fs from 'fs';
import path from 'path';
import Exa from 'exa-js';
import dotenv from 'dotenv';
import { researchTasks } from './research-tasks';
import { getAnswerQueryPrompt } from './prompts/answer-query-prompt';
import { answerQuerySchema, type AnswerQueryOutput } from './schemas/answer-query-schema';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

// --- Configuration ---

// Ensure the API key is loaded
const apiKey = process.env.EXA_API_KEY;
if (!apiKey) {
    console.error("Error: EXA_API_KEY not found in environment variables.");
    process.exit(1); // Exit if API key is missing
}

// Initialize Exa client
const exa = new Exa(apiKey);

// --- Data Structures ---

interface CleanedCitation {
  title?: string | null;
  url?: string;
}

interface CleanedAnswerResult {
  answer?: string;
  citations?: CleanedCitation[];
  costDollars?: any;
  error?: string;
}

interface AnswerTestTaskResult {
  task: string;
  queryGeneration: AnswerQueryOutput;
  exa_model_results: {
    executions: Array<{
      query: string;
      config: { model: "exa" };
      result: CleanedAnswerResult;
    }>;
  };
  exa_pro_model_results: {
    executions: Array<{
      query: string;
      config: { model: "exa-pro" };
      result: CleanedAnswerResult;
    }>;
  };
  error?: string;
}

// --- Main Test Execution ---

async function runAnswerTest() {
  console.log('--- Starting Single Research Task Answer Test (exa vs exa-pro) ---');

  // <<< Select the index of the task to run >>>
  const taskIndexToRun = 2; // Manually change this index (0, 1, 2, ...)

  if (taskIndexToRun < 0 || taskIndexToRun >= researchTasks.length) {
    console.error(`Error: Invalid task index ${taskIndexToRun}. Must be between 0 and ${researchTasks.length - 1}.`);
    return;
  }

  const task = researchTasks[taskIndexToRun];
  console.log(`--- Testing Task ${taskIndexToRun}: "${task}" ---`);

  let singleTaskResult: Partial<AnswerTestTaskResult> = { task };

  try {
    // --- 1. Generate Queries (Common Step) ---
    console.log('\n1. Generating Queries...');
    const answerQueryAgentResult = await generateObject({
      model: openai("gpt-4o"),
      prompt: getAnswerQueryPrompt(task),
      schema: answerQuerySchema,
    });
    const queryGen = answerQueryAgentResult.object as AnswerQueryOutput;
    singleTaskResult.queryGeneration = queryGen;
    console.log('Queries Generated:', queryGen);

    // --- 2. Execute Calls (model: "exa") ---
    console.log('\n2. Executing calls (model: \"exa\")...');
    singleTaskResult.exa_model_results = { executions: [] };
    const configExa = { model: "exa" as const };
    const queriesToRunExa = [queryGen.primaryQuery, ...queryGen.alternativeQueries];

    for (const query of queriesToRunExa) {
      console.log(`   - Executing query: "${query}" (model: exa)`);
      let cleanedResultExa: CleanedAnswerResult = {};
      try {
        const answerResult = await exa.answer(query, configExa);
        cleanedResultExa = {
          answer: answerResult.answer,
          citations: answerResult.citations?.map(cit => ({ title: cit.title, url: cit.url })) || [],
          costDollars: (answerResult as any)['costDollars']
        };
      } catch (answerError) {
        console.error(`   - Error during Exa answer (model: exa) for "${query}":`, answerError);
        cleanedResultExa = { error: answerError instanceof Error ? answerError.message : String(answerError) };
      }
      singleTaskResult.exa_model_results.executions.push({ query, config: configExa, result: cleanedResultExa });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log(`Model "exa" completed ${singleTaskResult.exa_model_results.executions.length} executions.`);

    // --- 3. Execute Calls (model: "exa-pro") ---
    console.log('\n3. Executing calls (model: \"exa-pro\")...');
    singleTaskResult.exa_pro_model_results = { executions: [] };
    const configExaPro = { model: "exa-pro" as const };
    const queriesToRunExaPro = [queryGen.primaryQuery, ...queryGen.alternativeQueries];

    for (const query of queriesToRunExaPro) {
      console.log(`   - Executing query: "${query}" (model: exa-pro)`);
      let cleanedResultExaPro: CleanedAnswerResult = {};
      try {
        const answerResult = await exa.answer(query, configExaPro);
        cleanedResultExaPro = {
          answer: answerResult.answer,
          citations: answerResult.citations?.map(cit => ({ title: cit.title, url: cit.url })) || [],
          costDollars: (answerResult as any)['costDollars']
        };
      } catch (answerError) {
        console.error(`   - Error during Exa answer (model: exa-pro) for "${query}":`, answerError);
        cleanedResultExaPro = { error: answerError instanceof Error ? answerError.message : String(answerError) };
      }
      singleTaskResult.exa_pro_model_results.executions.push({ query, config: configExaPro, result: cleanedResultExaPro });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log(`Model "exa-pro" completed ${singleTaskResult.exa_pro_model_results.executions.length} executions.`);

  } catch (error) {
    console.error(`Error processing task "${task}":`, error);
    if (singleTaskResult) {
      singleTaskResult.error = error instanceof Error ? error.message : String(error);
    }
  }

  console.log('\n--- Test Complete for Single Task ---');

  // Write result to a unique JSON file
  const outputFilename = `test-answer-result-task-${taskIndexToRun}.json`;
  const outputPath = path.resolve(__dirname, outputFilename);
  try {
    fs.writeFileSync(outputPath, JSON.stringify(singleTaskResult, null, 2));
    console.log(`\nResult for task ${taskIndexToRun} successfully written to ${outputPath}`);
  } catch (writeError) {
    console.error(`\nError writing result to ${outputFilename}:`, writeError);
  }
}

// Run the test for the selected task
runAnswerTest().catch(console.error); 