// app/api/chat/tools/research/shared/logging.ts

import { ResearchContext } from './types';

/**
 * Log levels for controlling verbosity
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

// Set current log level (could be configured via environment variable)
const CURRENT_LOG_LEVEL = LogLevel.INFO;

/**
 * Structured logger with level control
 */
export function log(level: LogLevel, message: string, data?: Record<string, unknown>) {
  if (level >= CURRENT_LOG_LEVEL) {
    const prefix = {
      [LogLevel.DEBUG]: "🔍 DEBUG",
      [LogLevel.INFO]: "ℹ️ INFO",
      [LogLevel.WARN]: "⚠️ WARN",
      [LogLevel.ERROR]: "❌ ERROR"
    }[level];
    
    console.log(`${prefix}: ${message}`);
    if (data) {
      console.dir(data, { depth: 3, colors: true });
    }
  }
}

/**
 * Prints a major phase header with visual separation
 */
export function logPhaseHeader(phase: string) {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`📍 PHASE: ${phase.toUpperCase()}`);
  console.log(`${'='.repeat(50)}\n`);
}

/**
 * Prints a sub-phase or section header
 */
export function logSubPhase(name: string) {
  console.log(`\n${'-'.repeat(40)}`);
  console.log(`🔹 ${name.toUpperCase()}`);
  console.log(`${'-'.repeat(40)}`);
}

/**
 * Logs error with detailed context
 */
export function logError(context: string, error: Error, data?: Record<string, unknown>) {
  console.error(`\n❌ ERROR IN ${context.toUpperCase()}:`);
  console.error(`${'─'.repeat(60)}`);
  console.error(`Message: ${error.message}`);
  console.error(`Stack: ${error.stack}`);
  
  if (data) {
    console.error("Context Data:");
    console.error(data);
  }
  
  console.error(`${'─'.repeat(60)}\n`);
}

/**
 * Executes an async function and logs timing information
 */
export async function timed<T>(operation: string, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();
  console.log(`⏱️ Starting: ${operation}...`);
  
  return fn().then(result => {
    const duration = Date.now() - start;
    console.log(`⏱️ Completed: ${operation} (${duration}ms)`);
    return result;
  }).catch(error => {
    const duration = Date.now() - start;
    console.error(`⏱️ Failed: ${operation} (${duration}ms)`, error);
    throw error;
  });
}

/**
 * Tracks and logs research progress
 */
export function trackProgress(context: ResearchContext, progressUpdate: string) {
  const progress = {
    phase: context.phase,
    clarificationRound: context.currentClarificationRound,
    searchRound: context.currentSearchRound,
    update: progressUpdate,
    timestamp: new Date().toISOString()
  };
  
  console.log(`📈 PROGRESS: ${JSON.stringify(progress)}`);
}

/**
 * Creates a structured JSON log entry
 */
export function structuredLog(category: string, data: Record<string, unknown>) {
  const log = {
    timestamp: new Date().toISOString(),
    category,
    ...data
  };
  
  console.log(JSON.stringify(log));
}

/**
 * Visualizes the current knowledge state in the research process
 */
export function logKnowledgeState(context: ResearchContext, cumulativeKnowledge: string, missingInformation: string) {
  console.log(`\n📚 KNOWLEDGE STATE:`);
  console.log(`${'─'.repeat(60)}`);

  // Format information categories
  const categories = [
    { label: "User Intent", value: context.currentIntent },
    { label: "Current Knowledge", value: cumulativeKnowledge.substring(0, 200) + (cumulativeKnowledge.length > 200 ? "..." : "") },
    { label: "Missing Information", value: missingInformation }
  ];

  categories.forEach(({ label, value }) => {
    console.log(`${label.padEnd(20)}: ${value}`);
  });

  console.log(`${'─'.repeat(60)}`);
}

/**
 * Visualizes search strategy with a table format
 */
export function logSearchStrategy(context: ResearchContext, queries: Array<{ query: string, searchType: string, reasoning: string }>, isInitialRound: boolean) {
  console.log("\n🔍 SEARCH STRATEGY:");
  console.log(`${'─'.repeat(60)}`);
  console.log(`Round ${context.currentSearchRound} - ${isInitialRound ? 'Initial' : 'Follow-up'} Queries`);
  console.log(`${'─'.repeat(60)}`);

  // Format as a table
  queries.forEach((q, i) => {
    console.log(`[${i + 1}] "${q.query}" (${q.searchType})`);
    console.log(`    Reasoning: ${q.reasoning}`);
  });

  console.log(`${'─'.repeat(60)}`);
}

/**
 * Logs search results in a structured format
 */
export function logSearchResults(
  query: string, 
  relevantResults: Array<{
    title?: string;
    url?: string;
    highlights?: string[];
  }>, 
  totalResults: number
) {
  console.log(`\n📊 SEARCH RESULTS for "${query}":`);
  console.log(`${'─'.repeat(60)}`);
  console.log(`  Found: ${relevantResults.length}/${totalResults} relevant results`);
  
  if (relevantResults.length > 0) {
    console.log(`  Top results:`);
    relevantResults.slice(0, 3).forEach((result, i) => {
      const title = result.title || '[No title]';
      console.log(`  ${i+1}. ${title}`);
      
      // Show snippet if available
      if (result.highlights && result.highlights.length > 0) {
        console.log(`     "${result.highlights[0].substring(0, 80)}..."`);
      }
    });
  } else {
    console.log(`  No relevant results found`);
  }
  
  console.log(`${'─'.repeat(60)}`);
} 