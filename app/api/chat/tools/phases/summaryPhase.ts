// app/api/chat/tools/phases/summaryPhase.ts
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { ResearchContext, FinalResearchResult } from '../types/researchTypes';
import { 
  knowledgeOutlinePrompt,
  finalResearchSummaryPrompt
} from '../prompts/summary';

/**
 * Generates a comprehensive research summary from all collected information
 * Creates a structured outline of knowledge and synthesizes it into a cohesive summary
 */
export async function generateResearchSummary(context: ResearchContext): Promise<string> {
  try {
    console.log(`\n📝 Generating final research summary...`);
    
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
      const { text: knowledgeRepresentation } = await generateText({
        model: anthropic("claude-3-5-haiku-latest"),
        prompt: knowledgeOutlinePrompt(
          context,
          allContentSummaries,
          clarificationSummary
        ),
      });
      
      cumulativeKnowledge = knowledgeRepresentation;
    } catch (error) {
      console.error("Error creating knowledge representation for final summary:", error);
      
      // Fallback to simple content concatenation if outline generation fails
      cumulativeKnowledge = "Content from search rounds:\n\n" + 
        context.searchRounds
          .map((round, i) => `Round ${i+1}: ${round.contentSummary || round.reasoning || "No content"}`)
          .join("\n\n");
    }
    
    // Step 2: Generate final research summary from knowledge outline
    const { text: researchSummary } = await generateText({
      model: openai("gpt-4o"),
      prompt: finalResearchSummaryPrompt(context, cumulativeKnowledge),
    });
    
    return researchSummary;
  } catch (error) {
    console.error("Error generating research summary:", error);
    return "Failed to generate research summary due to an error.";
  }
}

/**
 * Creates the final research result object to return to the main agent
 * Includes search rounds, results, and the comprehensive research summary
 */
export async function createFinalResearchResult(context: ResearchContext): Promise<FinalResearchResult> {
  context.phase = 'complete';
  console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()}`);
  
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
  console.log('\n📦 RETURNING TO PRIMARY MODEL:');
  console.log('  Research summary length:', researchSummary.length);
  console.log('  Search rounds:', finalResult.searchRounds.length);
  console.log('  Total search results:', finalResult.searchResults.length);
  console.log('  Clarification exchanges:', finalResult.clarificationExchange ? finalResult.clarificationExchange.rounds.length : 0);
  console.log('  research summary:', researchSummary);
  console.log('==========================================\n');
  
  return finalResult;
} 