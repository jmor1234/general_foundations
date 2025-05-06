// app/api/chat/tools/shared/types.ts

/**
 * Shared Type Definitions for Research Agent Tools
 */

// --- General Structures ---

// Represents a citation returned by Exa or other search sources
export interface Citation {
    title: string | null; // Title might be missing
    url: string;
}

// Represents a potential error returned by a tool
export interface ToolError {
    error: string;
}

// --- ExaAnswerTool Related Types ---

// Result structure for a single query attempt within ExaAnswerTool
export interface AnswerResultData {
    query: string;
    answer?: string | null;  // Answer might be null if Exa couldn't generate one
    citations?: Citation[];
    error?: string;          // Error message if this specific query failed
}

// Final result structure returned by the ExaAnswerTool's execute function
export interface ExaAnswerToolResult {
    reasoning?: string;       // Reasoning from the query generation step
    results?: AnswerResultData[]; // Array of results from all query attempts
    error?: string;           // Top-level error if the tool execution failed entirely
}

// --- ThinkTool Related Types ---

// (ThinkTool currently has no specific result types beyond acknowledgment,
// which is handled directly in the tool definition)

// --- Obsolete Types Removed --- 