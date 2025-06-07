// app/api/chat/tools/codeInterpreterTool/types.ts

// Clean result interface for primary agent
export interface CodeExecutionResult {
  success: boolean;
  output: string;
  results: unknown[];
  error: string | null;
  executionTime: number;
} 