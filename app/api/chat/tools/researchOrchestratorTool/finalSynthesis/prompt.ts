// app/api/chat/tools/researchOrchestratorTool/finalSynthesis/prompt.ts

import { FinalSynthesisAgentInput } from './types';

export const getFinalSynthesisPrompt = (
  input: FinalSynthesisAgentInput
): string => {
  const {
    analyzedDocuments,
    researchPlan,
    iterativeRefinementEvaluation
  } = input;
  return `
`;
};

