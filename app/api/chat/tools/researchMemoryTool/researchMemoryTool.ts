// app/api/chat/tools/researchMemoryTool/researchMemoryTool.ts

import { tool } from "ai";
import { z } from "zod";

// Import logger utility
import { getLogger } from '../../lib/traceLogger';

const TOOL_NAME = 'researchMemoryTool';

// In-memory storage for research notes (persists throughout the conversation)
const researchMemory: Array<{ timestamp: string; content: string }> = [];

export const researchMemoryTool = tool({
  description: 'Decoherence recorder that accumulates information which has become classical (no longer in superposition). Unlike the quantum processing in thinkTool, this creates irreversible records of insights that have been "measured" and proven stable. Builds permanent understanding from collapsed quantum states throughout the conversation. Tracks when information has transitioned from possibility to actuality.',
  
  parameters: z.object({
    note: z.string().describe("Your research note - findings, gaps, connections, or progress observations")
  }),
  
  execute: async (args) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, args);
    
    const { note } = args;
    
    // Add the note with timestamp
    const timestamp = new Date().toISOString();
    researchMemory.push({ timestamp, content: note });
    
    console.log(`\n📝 [${TOOL_NAME}] Research note recorded:`, note);
    console.log(`📚 Total research notes: ${researchMemory.length}\n`);
    
    // Return the current state of research memory
    const result = {
      acknowledged: true,
      totalNotes: researchMemory.length,
      currentMemory: researchMemory.map((entry, index) => 
        `[Note ${index + 1}] ${entry.content}`
      ).join('\n')
    };
    
    logger?.logToolCallEnd(TOOL_NAME, result, null); 
    return result;
  }
});