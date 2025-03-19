// app/api/chat/tools/research/index.ts

import { tool } from 'ai';
import { z } from 'zod';
import { formatCurrentDateTime } from './shared/utils';
import { ResearchContext, ResearchAgentResult } from './shared/types';
import { 
  log, 
  LogLevel, 
  logPhaseHeader, 
  logSubPhase, 
  logError,
  timed,
  trackProgress 
} from './shared/logging';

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
      log(LogLevel.INFO, "Research agent execution started", { 
        conversationContext, 
        currentIntent,
        hasClarificationResponses: clarificationResponses.length > 0,
        hasPreviousState: !!previousResearchState
      });
      
      // Initialize or restore research context
      let context: ResearchContext;
      
      if (previousResearchState) {
        try {
          context = JSON.parse(previousResearchState);
          
          log(LogLevel.INFO, "Restored previous research state", { 
            phase: context.phase,
            clarificationRounds: context.clarificationRounds?.length || 0,
            searchRounds: context.searchRounds?.length || 0
          });
          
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
          logError("State Restoration", error as Error);
          log(LogLevel.WARN, "Failed to parse previous state, initializing new context");
          context = initializeNewContext(conversationContext, currentIntent);
        }
      } else {
        context = initializeNewContext(conversationContext, currentIntent);
        log(LogLevel.INFO, "Initialized new research context");
      }
      
      // PHASE 1: Clarification - determine if we need more information from the user
      if (context.phase === 'clarification') {
        logPhaseHeader("Clarification");
        
        if (clarificationResponses.length > 0) {
          logSubPhase("Processing Clarification Responses");
          trackProgress(context, "Processing user responses to clarification questions");
          
          context = await timed("Process clarification responses", 
            () => processClarificationResponses(context, clarificationResponses)
          );
          
          // Skip remaining clarification logic if phase has changed
          if (context.phase !== 'clarification') {
            log(LogLevel.INFO, "Phase changed to search during response processing, skipping clarification assessment");
          } else if (!context.clarificationNeeded) {
            logSubPhase("Assessing Clarification Need");
            trackProgress(context, "Determining if clarification is needed");
            
            context = await timed("Assess clarification need", 
              () => assessClarificationNeeded(context)
            );
            
            if (context.clarificationNeeded) {
              trackProgress(context, "Clarification needed, returning questions to user");
              log(LogLevel.INFO, "Clarification needed, returning questions", {
                questions: context.clarificationQuestions || [],
                round: context.currentClarificationRound
              });
              
              return {
                status: 'needs_clarification',
                questions: context.clarificationQuestions || [],
                clarificationRound: context.currentClarificationRound,
                totalRounds: context.clarificationRounds.length,
                researchState: JSON.stringify(context)
              };
            }
            
            context.phase = 'search';
            logPhaseHeader("Search");
            trackProgress(context, "No clarification needed, proceeding to search");
          } else {
            trackProgress(context, "Returning clarification questions to user");
            log(LogLevel.INFO, "Returning clarification questions", {
              questions: context.clarificationQuestions || [],
              round: context.currentClarificationRound
            });
            
            return {
              status: 'needs_clarification',
              questions: context.clarificationQuestions || [],
              clarificationRound: context.currentClarificationRound,
              totalRounds: context.clarificationRounds.length,
              researchState: JSON.stringify(context)
            };
          }
        } else if (!context.clarificationNeeded) {
          logSubPhase("Assessing Clarification Need");
          trackProgress(context, "Determining if clarification is needed");
          
          context = await timed("Assess clarification need", 
            () => assessClarificationNeeded(context)
          );
          
          if (context.clarificationNeeded) {
            trackProgress(context, "Clarification needed, returning questions to user");
            log(LogLevel.INFO, "Clarification needed, returning questions", {
              questions: context.clarificationQuestions || [],
              round: context.currentClarificationRound
            });
            
            return {
              status: 'needs_clarification',
              questions: context.clarificationQuestions || [],
              clarificationRound: context.currentClarificationRound,
              totalRounds: context.clarificationRounds.length,
              researchState: JSON.stringify(context)
            };
          }
          
          context.phase = 'search';
          logPhaseHeader("Search");
          trackProgress(context, "No clarification needed, proceeding to search");
        } else {
          trackProgress(context, "Returning clarification questions to user");
          log(LogLevel.INFO, "Returning clarification questions", {
            questions: context.clarificationQuestions || [],
            round: context.currentClarificationRound
          });
          
          return {
            status: 'needs_clarification',
            questions: context.clarificationQuestions || [],
            clarificationRound: context.currentClarificationRound,
            totalRounds: context.clarificationRounds.length,
            researchState: JSON.stringify(context)
          };
        }
      }
      
      // PHASE 2: Search - conduct web searches and evaluate results
      if (context.phase === 'search') {
        // Always log the search header for consistency
        logPhaseHeader("Search");
        
        // Determine if this is an initial or follow-up search round
        const isInitialRound = context.searchQueries.length === 0;
        
        logSubPhase(`Search Round ${context.currentSearchRound}`);
        trackProgress(context, `Starting ${isInitialRound ? 'initial' : 'follow-up'} search round ${context.currentSearchRound}`);
        
        context = await timed(`Process search round ${context.currentSearchRound}`, 
          () => processSearchRound(context, isInitialRound)
        );
        
        // Continue with additional search rounds if needed
        let iterativeSearchComplete = !context.additionalSearchNeeded;
        
        while (!iterativeSearchComplete) {
          logSubPhase(`Additional Search Round ${context.currentSearchRound}`);
          trackProgress(context, `Starting additional search round ${context.currentSearchRound}`);
          
          // Limit to reasonable number of search rounds
          if (context.currentSearchRound >= 5) {
            log(LogLevel.WARN, "Reached maximum search rounds (5), concluding search");
            iterativeSearchComplete = true;
            context.additionalSearchNeeded = false;
          }
          
          if (!iterativeSearchComplete) {
            context = await timed(`Process additional search round ${context.currentSearchRound}`, 
              () => processSearchRound(context, false)
            );
            
            // Update loop control variable based on latest context state
            iterativeSearchComplete = !context.additionalSearchNeeded;
          }
        }
      }
      
      // PHASE 3: Complete - generate final research summary and results
      logPhaseHeader("Summary");
      trackProgress(context, "Creating final research summary");
      
      const result = await timed("Generate final research result", 
        () => createFinalResearchResult(context)
      );
      
      log(LogLevel.INFO, "Research completed successfully", {
        searchRounds: result.searchRounds.length,
        totalResults: result.searchResults.length
      });
      
      return result;
      
    } catch (error) {
      logError("Research Agent Execution", error as Error);
      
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