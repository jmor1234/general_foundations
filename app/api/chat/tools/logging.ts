/**
 * Enhanced logging function with visual formatting
 */
export function log(level: string, message: string, data?: Record<string, unknown>, details?: Record<string, unknown>) {
  const icons: Record<string, string> = {
    'INFO': '📌',
    'ERROR': '❌',
    'WARN': '⚠️',
    'DEBUG': '🔍',
    'START': '🟢',
    'END': '🏁',
    'SEARCH': '🔎',
    'EVAL': '🧠',
    'SUMMARY': '📝'
  };
  
  const icon = icons[level] || '🔹';
  
  // Print message with level and icon
  console.log(`${icon} [${level}] ${message}`);
  
  // Print data in formatted JSON if available
  if (data && Object.keys(data).length > 0) {
    console.log(JSON.stringify(data, null, 2));
  }
  
  // Print detailed information if provided
  if (details) {
    console.log(`  📊 DETAILS:`);
    console.log(`  ${JSON.stringify(details, null, 2).replace(/\n/g, '\n  ')}`);
  }
}

/**
 * Add separator line for phase transitions
 */
export function logPhaseSeparator(phase: string): void {
  console.log("\n" + "=".repeat(80));
  console.log(`🔶 ${phase.toUpperCase()} PHASE ${"-".repeat(63 - phase.length)}>`);
  console.log("=".repeat(80) + "\n");
}

/**
 * Add sub-phase headers for clarity
 */
export function logSubPhase(subPhase: string): void {
  console.log("\n" + "-".repeat(80));
  console.log(`🔸 ${subPhase} ${"·".repeat(76 - subPhase.length)}>`);
  console.log("-".repeat(80) + "\n");
}

/**
 * Log the start of the research process
 */
export function logResearchStart(question: string): void {
  console.log("\n" + "*".repeat(80));
  console.log(`🔍 RESEARCH AGENT: "${question.substring(0, 50)}${question.length > 50 ? '...' : ''}"`);
  console.log("*".repeat(80) + "\n");
}

/**
 * Log the completion of the research process
 */
export function logResearchComplete(question: string): void {
  console.log("\n" + "*".repeat(80));
  console.log(`🏁 RESEARCH COMPLETE: "${question.substring(0, 50)}${question.length > 50 ? '...' : ''}"`);
  console.log("*".repeat(80) + "\n");
} 