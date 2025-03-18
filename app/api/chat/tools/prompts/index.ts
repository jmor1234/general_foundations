// app/api/chat/tools/prompts/index.ts
// Explicitly import and re-export all prompt functions

// Clarification prompts
import { initialClarificationPrompt, furtherClarificationPrompt } from './clarification';
export { initialClarificationPrompt, furtherClarificationPrompt };

// Search prompts
import { 
  searchDepthPrompt, 
  initialSearchQueryPrompt, 
  followupSearchQueryPrompt 
} from './search';
export { 
  searchDepthPrompt, 
  initialSearchQueryPrompt, 
  followupSearchQueryPrompt 
};

// Evaluation prompts
import {
  searchResultEvaluationPrompt,
  searchReassessmentPrompt,
  relevanceEvaluationPrompt
} from './evaluation';
export {
  searchResultEvaluationPrompt,
  searchReassessmentPrompt,
  relevanceEvaluationPrompt
};

// Summary prompts
import {
  knowledgeOutlinePrompt,
  finalResearchSummaryPrompt,
  contentSummaryPrompt,
  cumulativeKnowledgePrompt,
  missingInformationPrompt
} from './summary';
export {
  knowledgeOutlinePrompt,
  finalResearchSummaryPrompt,
  contentSummaryPrompt,
  cumulativeKnowledgePrompt,
  missingInformationPrompt
}; 