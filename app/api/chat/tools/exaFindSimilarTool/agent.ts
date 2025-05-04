// app/api/chat/tools/exaFindSimilarTool/agent.ts

import { tool } from "ai";
import { z } from "zod";
import Exa from 'exa-js';

// Shared components
import { 
    ExaFindSimilarToolResult, 
    SimilarResultData 
} from "../shared/types";

// Initialize Exa client (Consider managing API key centrally)
let exa: Exa | undefined;
function getExaClient(): Exa {
    if (!exa) {
        if (!process.env.EXA_API_KEY) {
            throw new Error("EXA_API_KEY environment variable is not set.");
        }
        exa = new Exa(process.env.EXA_API_KEY);
    }
    return exa;
}

export const exaFindSimilarTool = tool({
    description: 'Finds web pages with similar content to a given URL. Useful for exploring a topic further based on a relevant source.',
    
    parameters: z.object({
        url: z.string().url().describe("The URL of the source page to find similar content for."),
        context: z.string().optional().describe("Optional context about why similarity is being sought, which might help interpret results."),
        include_content: z.boolean().optional().default(true).describe("Whether to retrieve content (highlights and summary) for the similar results found. Defaults to true."),
        purpose: z.string().describe("Specific goal for THIS tool invocation, derived from the preceding planning step.")
    }),
    
    execute: async ({ url, context, include_content, purpose }): Promise<ExaFindSimilarToolResult> => {
        console.log(`
### Executing exaFindSimilarTool ###
Purpose: ${purpose}
URL: ${url}
Include Content: ${include_content}
Context: ${context ?? 'None'}
`);
        const exaClient = getExaClient();
        let finalResult: ExaFindSimilarToolResult;

        try {
            // --- 1. Prepare Exa API Options --- 
            const numResults = 5; // Fixed for now, could be parameterized
            const contentOptions = include_content 
                ? { highlights: true, summary: true } 
                : undefined;

            // --- 2. Execute Exa findSimilar Call --- 
            // Note: exa-js doesn't have a dedicated findSimilarAndContents yet.
            // We use findSimilar and pass content options.
            // Based on Exa REST API, this should trigger content retrieval.
            console.log(`   [FindSimilarTool] 1. Calling Exa findSimilar for URL: ${url}`);
            const results = await exaClient.findSimilar(url, {
                numResults,
                ...(contentOptions && { contents: contentOptions }) // Nest content options under 'contents'
            });
            console.log(`   [FindSimilarTool] Exa findSimilar call completed. ${results.results?.length ?? 0} similar results found.`);

            // --- 3. Process and Format Results --- 
            const similarResults: SimilarResultData[] = results.results?.map(item => {
                // Explicitly cast item to include optional content fields when requested
                const itemWithContent = item as typeof item & { highlights?: string[]; summary?: string };
                
                return {
                    title: itemWithContent.title ?? null,
                    url: itemWithContent.url,
                    score: itemWithContent.score,
                    ...(include_content && {
                        highlights: itemWithContent.highlights ?? [],
                        summary: itemWithContent.summary ?? ''
                    })
                };
            }) ?? [];

            // --- 4. Format Final Result --- 
            finalResult = {
                results: similarResults
            };

        } catch (error) {
            console.error("[FindSimilarTool] Error during execution:", error);
            finalResult = { 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaFindSimilarTool." 
            };
        }

        console.log("### exaFindSimilarTool Execution Finished ###\n");
        return finalResult;
    }
}); 