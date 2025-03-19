// app/api/chat/tools/research/index.ts

import { tool } from 'ai';
import { z } from 'zod';
import { formatCurrentDateTime } from './shared/utils';
import { ResearchContext, ResearchAgentResult } from './shared/types';

// Import phase modules
import { 
  assessClarificationNeeded, 
  processClarificationResponses 
} from './clarification/phase';
import { 
  processSearchRound 
} from './search/phase';
import { 
  createFinalResearchResult 
} from './summary/phase';

/**
 * Research Agent Tool
 * 
 * A comprehensive research tool that handles the full research workflow
 * including clarification questions, web searches, and evaluation.
 */
export const researchAgent = tool({
  description: `A comprehensive research tool that handles the full research workflow including clarification questions, web searches, and evaluation. Can execute multiple targeted web searches based on context. Current date is ${formatCurrentDateTime()}`,
  
  parameters: z.object({
    conversationContext: z.string()
      .describe('Summary of the current conversation context and topic'),
    currentIntent: z.string()
      .describe('The current user intent or question'),
    clarificationResponses: z.array(z.string())
      .describe('User responses to any clarification questions')
      .optional(),
    previousResearchState: z.string()
      .describe('JSON serialized previous research state if continuing research')
      .optional(),
  }),
  
  execute: async ({ conversationContext, currentIntent, clarificationResponses = [], previousResearchState }): Promise<ResearchAgentResult> => {
    try {
      // Initialize or restore research context
      let context: ResearchContext;
      
      if (previousResearchState) {
        try {
          context = JSON.parse(previousResearchState);
          
          // Handle backward compatibility 
          if (!context.clarificationRounds) {
            context.clarificationRounds = [];
            context.currentClarificationRound = 1;
          }
          
          if (!context.searchRounds) {
            context.searchRounds = [];
            context.currentSearchRound = 1;
          }
        } catch (error) {
          console.error("Error parsing previousResearchState:", error);
          context = initializeNewContext(conversationContext, currentIntent);
        }
      } else {
        context = initializeNewContext(conversationContext, currentIntent);
      }
      
      // PHASE 1: Clarification - determine if we need more information from the user
      if (clarificationResponses.length > 0) {
        context = await processClarificationResponses(context, clarificationResponses);
      }

      if (context.phase === 'clarification' && !context.clarificationNeeded) {
        console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()}`);
        context = await assessClarificationNeeded(context);
        
        if (context.clarificationNeeded) {
          return {
            status: 'needs_clarification',
            questions: context.clarificationQuestions,
            clarificationRound: context.currentClarificationRound,
            totalRounds: context.clarificationRounds.length,
            researchState: JSON.stringify(context)
          };
        }
        
        context.phase = 'search';
        console.log(`\n📍 Research Phase Change: ${context.phase.toUpperCase()} (no clarification needed)`);
      } else if (context.phase === 'clarification' && context.clarificationNeeded) {
        return {
          status: 'needs_clarification',
          questions: context.clarificationQuestions,
          clarificationRound: context.currentClarificationRound,
          totalRounds: context.clarificationRounds.length,
          researchState: JSON.stringify(context)
        };
      }
      
      // PHASE 2: Search - conduct web searches and evaluate results
      if (context.phase === 'search') {
        // Determine if this is an initial or follow-up search round
        const isInitialRound = context.searchQueries.length === 0;
        context = await processSearchRound(context, isInitialRound);
        
        // Continue with additional search rounds if needed
        let iterativeSearchComplete = !context.additionalSearchNeeded;
        
        while (!iterativeSearchComplete) {
          console.log(`\n🔄 Starting search round ${context.currentSearchRound}...`);
          
          iterativeSearchComplete = !context.additionalSearchNeeded;
          
          // Limit to reasonable number of search rounds
          if (context.currentSearchRound >= 5) {
            console.log(`\n⚠️ Reached maximum search rounds (5). Concluding search.`);
            iterativeSearchComplete = true;
            context.additionalSearchNeeded = false;
          }
          
          if (!iterativeSearchComplete) {
            context = await processSearchRound(context, false);
          }
        }
      }
      
      // PHASE 3: Complete - generate final research summary and results
      return await createFinalResearchResult(context);
      
    } catch (error) {
      console.error("Unexpected error in researchAgent:", error);
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }
});

/**
 * Creates a new research context with default values
 */
function initializeNewContext(conversationContext: string, currentIntent: string): ResearchContext {
  return {
    conversationContext,
    currentIntent,
    phase: 'clarification',
    clarificationNeeded: false,
    clarificationQuestions: [],
    clarificationResponses: [],
    clarificationRounds: [],
    currentClarificationRound: 1,
    searchQueries: [],
    searchResults: [],
    searchRounds: [],
    currentSearchRound: 1,
    additionalSearchNeeded: false,
    additionalSearchReasoning: '',
    recommendedSearchCount: undefined,
  };
} 