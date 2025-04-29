// testing/exa-testing.ts

import Exa from 'exa-js';
import dotenv from 'dotenv';
import path from 'path';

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

// Define the queries you want to test
const testQueries: string[] = [
    "Provide a brief overview of the Vercel AI SDK",
    "What is the difference between a the Exa API and Perplexity?",
    "What is the difference between Anthropic's Claude 3.7 Sonnet and Claude 3.7 Sonnet Thinking enabled?",
    // Add more diverse queries relevant to your agent's expected use cases
];

// --- Test Functions ---

/**
 * Tests the current configuration using /search with searchAndContents
 * (Highlights and Summaries)
 * @param query The search query string
 */
async function testSearchAndContents(query: string) {
    console.log(`\n--- Testing '/search' (Highlights/Summaries) for: "${query}" ---`);
    try {
        // Configuration matching your current agent's setup
        const results = await exa.searchAndContents(query, {
            numResults: 5, // Match the number of results you usually fetch
            highlights: {
                numSentences: 4, // Match your highlight settings
                highlightsPerUrl: 4
            },
            summary: true, // Ensure summary is requested
            useAutoprompt: true, // Match your setting if applicable
            type: 'auto' // Use 'auto' or specify 'keyword'/'neural' if needed for direct comparison
            // Add dateFilters here if you want to test with them:
            // dateFilters: { startPublishedDate: 'YYYY-MM-DD' }
        });
        console.log("Results (Highlights/Summaries):");
        // Clone results to avoid modifying the original object if it's used later
        const resultsToLogSearch = JSON.parse(JSON.stringify(results));
        // Remove the 'text' field from each result item before logging
        if (resultsToLogSearch?.results) {
            resultsToLogSearch.results.forEach((result: any) => {
                delete result.text; // Exclude full text
                delete result.highlightScores; // Exclude highlight scores
                delete result.image; // Exclude image URL
                delete result.author; // Exclude author
                delete result.favicon; // Exclude favicon URL
            });
        }
        delete resultsToLogSearch.costDollars; // Exclude cost details
        console.log(JSON.stringify(resultsToLogSearch, null, 2)); // Pretty print the JSON without full text
        return results;
    } catch (error) {
        console.error(`Error fetching highlights/summaries for "${query}":`, error);
        return null; // Return null on error
    }
}

/**
 * Tests the Exa /answer endpoint configuration
 * @param query The search query string
 */
async function testAnswerEndpoint(query: string) {
    console.log(`\n--- Testing '/answer' for: "${query}" ---`);
    try {
        // Use the Exa SDK's answer method
        // Requesting text ensures citations include content snippets if available
        const results = await exa.answer(query, { text: true });
        console.log("Results (/answer):");
        // Clone results to avoid modifying the original object if it's used later
        const resultsToLogAnswer = JSON.parse(JSON.stringify(results));
        // Remove the 'text' field from each citation before logging
        if (resultsToLogAnswer?.citations) {
             resultsToLogAnswer.citations.forEach((citation: any) => {
                delete citation.text; // Exclude citation text
                delete citation.image; // Exclude image URL
                delete citation.author; // Exclude author
                delete citation.favicon; // Exclude favicon URL
            });
        }
        delete resultsToLogAnswer.costDollars; // Exclude cost details
        console.log(JSON.stringify(resultsToLogAnswer, null, 2)); // Pretty print the JSON without citation text
        return results;
    } catch (error) {
        console.error(`Error fetching answer for "${query}":`, error);
        return null; // Return null on error
    }
}

// --- Execution Logic ---

/**
 * Runs the A/B tests for a single defined query.
 */
async function runTests() {
    console.log("🚀 Starting Exa API Configuration Single Test...");
    console.log("=============================================");

    // Select the query to test (e.g., the first one)
    const queryToTest = testQueries[0]; // Change the index [0] to test a different query

    if (!queryToTest) {
        console.error("Error: No query selected or testQueries array is empty.");
        return;
    }

    console.log(`
--- Testing Query: "${queryToTest}" ---`);

    // Test the current configuration (Highlights/Summaries)
    await testSearchAndContents(queryToTest);

    // Test the /answer endpoint configuration
    await testAnswerEndpoint(queryToTest);

    // Add a separator for clarity
    console.log("\n" + "-".repeat(60) + "\n");

    console.log("✅ Exa API Single Test Completed.");
    console.log("=============================================");
}

// --- Run the tests ---
runTests().catch(error => {
    console.error("An unexpected error occurred during testing:", error);
    process.exit(1);
});
