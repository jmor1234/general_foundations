// app/api/chat/tools/exaFindSimilarTool/agent.ts

import { tool } from "ai";
import { z } from "zod";
import Exa from 'exa-js';

// Shared components
import { 
    ExaFindSimilarToolResult, 
    SimilarResultData 
} from "../shared/types";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'exaFindSimilarTool';

// Initialize Exa client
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
    
    execute: async (args): Promise<ExaFindSimilarToolResult> => {
        const logger = getLogger();
        logger?.logToolCallStart(TOOL_NAME, args);

        const { url, context, include_content, purpose } = args;
        console.log(`
### Executing exaFindSimilarTool ###
Purpose: ${purpose}
URL: ${url}
Include Content: ${include_content}
Context: ${context ?? 'None'}
`);
        
        let finalResult: ExaFindSimilarToolResult = { results: [], error: 'Initialization error or tool did not run.' }; // Default error state
        let error: unknown = null;
        const exaClient = getExaClient();

        try {
            // --- 1. Prepare Exa API Options --- 
            const numResults = 5; 
            const contentOptions = include_content 
                ? { highlights: true, summary: true } 
                : undefined;
            const apiOptions = {
                numResults,
                ...(contentOptions && { contents: contentOptions })
            };
            logger?.logToolInternalStep(TOOL_NAME, 'PREPARE_API_OPTIONS', { url, options: apiOptions });

            // --- 2. Execute Exa findSimilar Call --- 
            console.log(`   [FindSimilarTool] 1. Calling Exa findSimilar for URL: ${url}`);
            const exaResults = await exaClient.findSimilar(url, apiOptions);
            // Log only the count from the Exa response
            logger?.logToolInternalStep(TOOL_NAME, 'EXECUTE_EXA_FIND_SIMILAR', { count: exaResults.results?.length ?? 0 });
            console.log(`   [FindSimilarTool] Exa findSimilar call completed. ${exaResults.results?.length ?? 0} similar results found.`);

            // --- 3. Process and Format Results --- 
            const similarResults: SimilarResultData[] = exaResults.results?.map(item => {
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
             // Log only the count after processing
            logger?.logToolInternalStep(TOOL_NAME, 'PROCESS_RESULTS', { count: similarResults.length });

            // --- 4. Format Final Result --- 
            // The final result logged by logToolCallEnd will contain the full processed results
            finalResult = {
                results: similarResults
            };

        } catch (e) {
            error = e;
            console.error("[FindSimilarTool] Error during execution:", error);
            finalResult = { 
                results: [], 
                error: error instanceof Error ? error.message : "An unexpected error occurred in exaFindSimilarTool." 
            };
        } finally {
             logger?.logToolCallEnd(TOOL_NAME, finalResult, error);
        }

        console.log("### exaFindSimilarTool Execution Finished ###\n");
        return finalResult;
    }
}); 