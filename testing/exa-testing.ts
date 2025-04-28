// testing/exa-testing.ts


// testing/exa-testing.ts

import Exa from 'exa-js';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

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
    "What is the capital of France?",
    "What is the current state of AI in healthcare?",
    "Latest developments in quantum computing expected in 2025",
    "Summarize the main arguments for and against universal basic income.",
    "Who won the Best Picture Oscar in 2024?",
    "Provide a brief overview of the Vercel AI SDK.",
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
            useAutoprompt: false, // Match your setting if applicable
            type: 'auto' // Use 'auto' or specify 'keyword'/'neural' if needed for direct comparison
            // Add dateFilters here if you want to test with them:
            // dateFilters: { startPublishedDate: 'YYYY-MM-DD' }
        });
        console.log("Results (Highlights/Summaries):");
        console.log(JSON.stringify(results, null, 2)); // Pretty print the JSON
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
        console.log(JSON.stringify(results, null, 2)); // Pretty print the JSON
        return results;
    } catch (error) {
        console.error(`Error fetching answer for "${query}":`, error);
        return null; // Return null on error
    }
}

// --- Execution Logic ---

/**
 * Runs the A/B tests for all defined queries.
 */
async function runTests() {
    console.log("🚀 Starting Exa API Configuration A/B Test...");
    console.log("=============================================");

    for (const query of testQueries) {
        // Test the current configuration (Highlights/Summaries)
        await testSearchAndContents(query);

        // Test the /answer endpoint configuration
        await testAnswerEndpoint(query);

        // Add a separator between queries for clarity
        console.log("\n" + "-".repeat(60) + "\n");

        // Optional: Add a small delay between queries to avoid hitting rate limits too aggressively
        await new Promise(resolve => setTimeout(resolve, 500)); // 0.5 second delay
    }

    console.log("✅ Exa API A/B Test Completed.");
    console.log("=============================================");
}

// --- Run the tests ---
runTests().catch(error => {
    console.error("An unexpected error occurred during testing:", error);
    process.exit(1);
});
