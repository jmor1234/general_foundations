// app/api/chat/tools/research/summary/phase.ts

import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { ResearchContext, FinalResearchResult } from '../shared/types';
import { 
  log,
  LogLevel,
  logSubPhase,
  logError,
  timed
} from '../shared/logging';
import { 
  knowledgeOutlinePrompt,
  finalResearchSummaryPrompt
} from './prompts';

/**
 * Generates a comprehensive research summary from all collected information
 * Creates a structured outline of knowledge and synthesizes it into a cohesive summary
 */
export async function generateResearchSummary(context: ResearchContext): Promise<string> {
  try {
    logSubPhase("Final Research Summary Generation");
    log(LogLevel.INFO, "Generating comprehensive research summary");
    
    // Step 1: Create knowledge representation from all search results
    let cumulativeKnowledge: string;
    
    try {
      // Collect all content from search rounds
      const allContentSummaries = context.searchRounds
        .map(round => round.contentSummary || round.reasoning)
        .filter(Boolean)
        .join("\n\n");
      
      // Create summary of clarification exchanges
      const clarificationSummary = context.clarificationRounds.length > 0
        ? context.clarificationRounds.map((round, idx) => 
            `Round ${idx + 1}:
            Questions: ${round.questions.join('\n')}
            Answers: ${round.responses.join('\n')}`
          ).join('\n\n')
        : '';
      
      // Generate structured knowledge outline
      const { text: knowledgeRepresentation } = await timed("Generate knowledge outline", async () => {
        return await generateText({
          model: anthropic("claude-3-5-haiku-latest"),
          prompt: knowledgeOutlinePrompt(
            context,
            allContentSummaries,
            clarificationSummary
          ),
        });
      });
      
      cumulativeKnowledge = knowledgeRepresentation;
      log(LogLevel.INFO, "Knowledge outline generated successfully", { length: knowledgeRepresentation.length });
    } catch (error) {
      logError("Knowledge Outline Generation", error as Error);
      log(LogLevel.WARN, "Using fallback knowledge representation approach");
      
      // Fallback to simple content concatenation if outline generation fails
      cumulativeKnowledge = "Content from search rounds:\n\n" + 
        context.searchRounds
          .map((round, i) => `Round ${i+1}: ${round.contentSummary || round.reasoning || "No content"}`)
          .join("\n\n");
    }
    
    // Step 2: Generate final research summary from knowledge outline
    const { text: researchSummary } = await timed("Generate final research summary", async () => {
      return await generateText({
        model: openai("gpt-4o"),
        prompt: finalResearchSummaryPrompt(context, cumulativeKnowledge),
      });
    });
    
    log(LogLevel.INFO, "Research summary generated successfully", { 
      length: researchSummary.length,
      preview: researchSummary.substring(0, 100) + "..." 
    });
    
    return researchSummary;
  } catch (error) {
    logError("Research Summary Generation", error as Error);
    return "Failed to generate research summary due to an error.";
  }
}

/**
 * Creates the final research result object to return to the main agent
 * Includes search rounds, results, and the comprehensive research summary
 */
export async function createFinalResearchResult(context: ResearchContext): Promise<FinalResearchResult> {
  context.phase = 'complete';
  logSubPhase("Research Completion");
  log(LogLevel.INFO, "Research process completed, generating final result");
  
  // Generate comprehensive research summary
  const researchSummary = await generateResearchSummary(context);
  
  // Construct final result object
  const finalResult: FinalResearchResult = {
    status: 'complete',
    searchRounds: context.searchRounds.map(round => ({
      queries: round.queries,
      reasoning: round.reasoning,
      resultCount: round.results.length
    })),
    searchResults: context.searchResults,
    researchSummary,
    clarificationExchange: context.clarificationRounds.length > 0 ? {
      rounds: context.clarificationRounds
    } : null
  };

  // Log summary of what's being returned
  log(LogLevel.INFO, "Final research result prepared", {
    summaryLength: researchSummary.length,
    searchRounds: finalResult.searchRounds.length,
    totalSearchResults: finalResult.searchResults.length,
    clarificationExchanges: finalResult.clarificationExchange ? finalResult.clarificationExchange.rounds.length : 0
  });
  
  return finalResult;
} 