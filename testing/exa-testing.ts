// testing/exa-testing.ts

import Exa from 'exa-js';
import dotenv from 'dotenv';
import path from 'path';
import { researchTasks } from './research-tasks';
import { getSearchQueryPrompt } from './prompts/search-query-prompt';
import { getAnswerQueryPrompt } from './prompts/answer-query-prompt';
import { searchQuerySchema } from './schemas/search-query-schema';
import { answerQuerySchema } from './schemas/answer-query-schema';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { type SearchQueryOutput } from './schemas/search-query-schema';
import { type AnswerQueryOutput } from './schemas/answer-query-schema';
import fs from 'fs';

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

// Type definition for ProcessedSearchResult matching exaSearch.ts (simplified for test)
interface ProcessedSearchResult {
  title: string;
  url: string;
  highlights: string[];
  summary: string;
  publishedDate?: string;
  source: string;
  searchType: 'keyword' | 'neural';
  originalQuery: string;
}

// Define structure for collected results (adjust if needed based on actual exa types)
interface CleanedCitation {
  title?: string | null;
  url?: string;
}

interface CleanedAnswerResult {
  answer?: string;
  citations?: CleanedCitation[];
  error?: string; // Keep error field if needed
}

interface TaskResult {
  task: string;
  approachA: {
    queryGeneration: SearchQueryOutput;
    execution: {
      searchConfig: any; // Generic type for shared config parts
      aggregatedResults: ProcessedSearchResult[];
    };
  };
  approachB: {
    queryGeneration: AnswerQueryOutput;
    execution: Array<{ 
      query: string;
      config: any;
      result: CleanedAnswerResult; // Use cleaned result type
    }>;
  };
  error?: string; // Added optional error field
}

// --- Main Test Execution ---

async function runTests() {
  console.log('--- Starting Single Research Task Test ---');

  // <<< Select the index of the task to run >>>
  const taskIndexToRun = 4; // Manually change this index (0, 1, 2, ...) 
  
  if (taskIndexToRun < 0 || taskIndexToRun >= researchTasks.length) {
    console.error(`Error: Invalid task index ${taskIndexToRun}. Must be between 0 and ${researchTasks.length - 1}.`);
    return;
  }

  const task = researchTasks[taskIndexToRun];
  console.log(`--- Testing Task ${taskIndexToRun}: "${task}" ---`);
  
  // Initialize object for this task's results
  let singleTaskResult: Partial<TaskResult> = { task }; 

  try {
    // --- Approach A --- 
    console.log('\n1. Simulating Search Query Agent (Approach A)...');
    const searchQueryAgentResult = await generateObject({
      model: openai("gpt-4o"),
      prompt: getSearchQueryPrompt(task),
      schema: searchQuerySchema,
    });
    const queryGenA = searchQueryAgentResult.object as SearchQueryOutput;
    singleTaskResult.approachA = { queryGeneration: queryGenA, execution: { searchConfig: {}, aggregatedResults: [] } };
    console.log('Approach A Queries Generated:', queryGenA);

    console.log('\n2. Executing Exa searchAndContents Calls (Approach A)...');
    const searchParams = [
      ...queryGenA.keywordQueries.map(query => ({ query, type: 'keyword' as const, dateFilters: queryGenA.dateFilters })),
      ...queryGenA.neuralQueries.map(query => ({ query, type: 'neural' as const, dateFilters: queryGenA.dateFilters }))
    ];
    // Define common config used (Note: type and dateFilters vary per call)
    const commonSearchConfig = {
      numResults: 3,
      useAutoprompt: true,
      highlights: { numSentences: 3, highlightsPerUrl: 3 },
      summary: {} // Changed from true to empty object for default summary
    };
    singleTaskResult.approachA.execution.searchConfig = commonSearchConfig; // Store common config

    for (const params of searchParams) {
      try {
        console.log(`   - Executing ${params.type} search: "${params.query}"`);
        const exaResult = await exa.searchAndContents(params.query, {
          type: params.type,
          ...commonSearchConfig,
          ...(params.dateFilters || {})
        });
        const processed = exaResult.results.map(item => ({
          title: item.title || 'No title available',
          url: item.url,
          highlights: item.highlights || [], // Kept optional chaining for now
          summary: item.summary || 'No summary available', // Kept optional chaining for now
          publishedDate: item.publishedDate || undefined,
          source: item.url ? new URL(item.url).hostname : 'Unknown',
          searchType: params.type,
          originalQuery: params.query
        }));
        // Add results to the task object
        singleTaskResult.approachA.execution.aggregatedResults.push(...processed);
      } catch (searchError) {
        console.error(`   - Error during Exa search for "${params.query}":`, searchError);
      }
      await new Promise(resolve => setTimeout(resolve, 1000)); 
    }
    console.log(`Approach A collected ${singleTaskResult.approachA.execution.aggregatedResults.length} search results.`);

    // --- Approach B --- 
    console.log('\n3. Simulating Answer Query Preparation (Approach B)...');
    const answerQueryAgentResult = await generateObject({
      model: openai("gpt-4o"),
      prompt: getAnswerQueryPrompt(task),
      schema: answerQuerySchema,
    });
    const queryGenB = answerQueryAgentResult.object as AnswerQueryOutput;
    singleTaskResult.approachB = { queryGeneration: queryGenB, execution: [] }; // Initialize execution array
    console.log('Approach B Queries Generated:', queryGenB);

    console.log('\n4. Executing Exa answer Calls (Approach B)...');
    const answerQueries = [queryGenB.primaryQuery, ...queryGenB.alternativeQueries];
    const answerConfig = { model: "exa" as const }; // Removed text: true

    for (const query of answerQueries) {
      try {
        console.log(`   - Executing answer query: "${query}"`);
        const answerResult = await exa.answer(query, answerConfig);
        
        // Clean the answer result before storing
        const cleanedResult: CleanedAnswerResult = {
          answer: answerResult.answer,
          citations: answerResult.citations?.map(cit => ({ 
            title: cit.title, 
            url: cit.url 
          })) || []
          // costDollars, image, favicon, author are implicitly excluded
        };

        // Add cleaned result to the task object
        singleTaskResult.approachB.execution.push({ 
          query,
          config: answerConfig, 
          result: cleanedResult // Store the cleaned object
        });
      } catch (answerError) {
        console.error(`   - Error during Exa answer for "${query}":`, answerError);
        // Store error information in the cleaned format
        singleTaskResult.approachB.execution.push({ 
          query,
          config: answerConfig, 
          result: { error: answerError instanceof Error ? answerError.message : String(answerError) }
        });
      }
      await new Promise(resolve => setTimeout(resolve, 1000)); 
    }
    console.log(`Approach B collected ${singleTaskResult.approachB.execution.length} answers.`);

  } catch (error) {
    console.error(`Error processing task "${task}":`, error);
    if (singleTaskResult) { 
       singleTaskResult.error = error instanceof Error ? error.message : String(error);
    }
  }
    
  console.log('\n--- Test Complete for Single Task ---');

  // Write result for this single task to JSON file (creates a unique file per task index)
  const outputFilename = `test-result-task-${taskIndexToRun}.json`; // Dynamic filename
  const outputPath = path.resolve(__dirname, outputFilename); 
  try {
    fs.writeFileSync(outputPath, JSON.stringify(singleTaskResult, null, 2)); 
    console.log(`\nResult for task ${taskIndexToRun} successfully written to ${outputPath}`); // Updated log message
  } catch (writeError) {
    console.error(`\nError writing result to ${outputFilename}:`, writeError);
  }
}

// Run the test for the selected task
runTests().catch(console.error);


