// app/api/chat/lib/traceLogger.ts

import fs from 'fs/promises';
import path from 'path';
import { AsyncLocalStorage } from 'async_hooks';
import { randomBytes } from 'crypto';

// Define the structure for a log step (adjust as needed based on the JSON example)
interface LogStep {
    stepIndex: number;
    timestamp: string;
    type: string;
    toolName?: string;
    inputArguments?: unknown;
    output?: unknown;
    stage?: string; // For internal tool steps
    data?: unknown;     // For internal tool steps
    error?: unknown;
}

// Define the structure for the final log file
interface TraceLog {
    requestId: string;
    requestTimestamp: string;
    initialMessages: unknown[];
    steps: LogStep[];
    finalResponse?: {
        text: string;
        finishReason?: string;
        usage?: unknown;
    };
    requestEndTime?: string;
    totalDurationSeconds?: number;
    error?: unknown;
    sectionLogFiles?: string[]; // Added to list section log files
}

// Interface for a typical message structure with parts
interface MessagePart {
    type: string;
    text?: string;
    reasoning?: string; // Added for reasoning part
    details?: Array<MessagePart>; // Added for reasoning part details
    [key: string]: unknown; // Use unknown instead of any
}

interface MessageWithParts {
    role: string;
    content: string;
    parts?: Array<MessagePart>; // Use the specific part type
    [key: string]: unknown; // Use unknown instead of any
}

// Create AsyncLocalStorage instance to hold the logger for the current request context
const asyncLocalStorage = new AsyncLocalStorage<TraceLogger>();

// Helper function to get the logger instance for the current async context
export function getLogger(): TraceLogger | undefined {
    return asyncLocalStorage.getStore();
}

// Default section name
const DEFAULT_SECTION_NAME = 'primary_agent_flow';

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
fs.mkdir(logsDir, { recursive: true }).catch(console.error); // Create logs directory if it doesn't exist

// Helper function to clean redundant parts from messages
function cleanMessageObject(message: MessageWithParts): object {
    const cleanedMessage = { ...message };

    if (cleanedMessage.parts) {
        // 1. Filter out text parts duplicating top-level content
        let filteredParts = cleanedMessage.parts.filter(part => 
            !(part.type === 'text' && part.text === cleanedMessage.content)
        );

        // 2. Clean reasoning parts
        filteredParts = filteredParts.map(part => {
            if (part.type === 'reasoning' &&
                part.reasoning && 
                part.details &&
                part.details.length === 1 &&
                part.details[0].type === 'text' &&
                part.details[0].text === part.reasoning) {
                
                // Create a new part object without the details array manually
                const cleanedPart = { ...part };
                delete cleanedPart.details;
                return cleanedPart;
            }
            return part; // Return unmodified part
        });

        // 3. Update or remove the parts array on the cleaned message
        if (filteredParts.length > 0) {
            cleanedMessage.parts = filteredParts;
        } else {
            delete cleanedMessage.parts;
        }
    }

    return cleanedMessage;
}

export class TraceLogger {
    private _requestId: string;
    private isEnabled: boolean = false;
    private stepCounter: number = 0;
    private startTime: number;
    private overviewLogData: Partial<TraceLog> = {};
    private sectionLogEntries: Map<string, LogStep[]> = new Map();
    private currentSectionName: string = DEFAULT_SECTION_NAME; // Default section
    private sectionLogFileNames: string[] = [];

    constructor(requestId?: string) {
        this._requestId = requestId || `req_${Date.now()}_${randomBytes(4).toString('hex')}`;
        this.startTime = Date.now();
        this.overviewLogData.requestId = this._requestId;
        this.overviewLogData.requestTimestamp = new Date(this.startTime).toISOString();
        // Initialize the default section
        this.sectionLogEntries.set(DEFAULT_SECTION_NAME, []);
        this.sectionLogFileNames.push(`trace_${this._requestId}_${DEFAULT_SECTION_NAME}.json`);
    }

    get requestId(): string {
        return this._requestId;
    }

    setEnabled(enabled: boolean): void {
        this.isEnabled = enabled;
    }

    get isLoggerEnabled(): boolean {
        return this.isEnabled;
    }

    logInitialMessages(messages: unknown[]): void {
        if (!this.isEnabled) return;
        // Apply cleanup to each message before storing
        this.overviewLogData.initialMessages = messages.map(msg => 
            cleanMessageObject(msg as MessageWithParts)
        );
    }

    public startLogSection(sectionName: string): void {
        if (!this.isEnabled) return;
        this.currentSectionName = sectionName;
        if (!this.sectionLogEntries.has(sectionName)) {
            this.sectionLogEntries.set(sectionName, []);
            const sectionFileName = `trace_${this._requestId}_${sectionName}.json`;
            if (!this.sectionLogFileNames.includes(sectionFileName)) {
                this.sectionLogFileNames.push(sectionFileName);
            }
        }
        // Optional: Log section start if desired
        // this.addStep({ type: 'SECTION_START', data: { sectionName } });
    }

    private addStep(stepDetails: Omit<LogStep, 'stepIndex' | 'timestamp'>): void {
        if (!this.isEnabled) return;
        this.stepCounter++;
        const step: LogStep = {
            stepIndex: this.stepCounter,
            timestamp: new Date().toISOString(),
            ...stepDetails,
        };

        const targetSection = this.sectionLogEntries.get(this.currentSectionName);
        if (targetSection) {
            targetSection.push(step);
        } else {
            // This case should ideally not be reached if default section is always initialized
            // and startLogSection initializes new sections.
            // Fallback to default or handle error. For now, log to console.
            console.error(`[TraceLogger] Error: Attempted to log to uninitialized section '${this.currentSectionName}'. Step details:`, stepDetails);
            // Optionally, add to default section as a fallback
            // this.sectionLogEntries.get(DEFAULT_SECTION_NAME)?.push(step);
        }
    }

    logToolCallStart(toolName: string, inputArguments: unknown): void {
        this.addStep({ type: 'TOOL_CALL_START', toolName, inputArguments });
    }

    logToolInternalStep(toolName: string, stage: string, data: unknown): void {
        this.addStep({ type: 'TOOL_INTERNAL_STEP', toolName, stage, data });
    }

    logToolCallEnd(toolName: string, output: unknown, error?: unknown): void {
        const stepData: Partial<LogStep> = { type: 'TOOL_CALL_END', toolName, output };
        if (error) {
             stepData.error = error instanceof Error ? { message: error.message, name: error.name, stack: error.stack } : error;
        }
        this.addStep(stepData as Omit<LogStep, 'stepIndex' | 'timestamp'>);
    }

    // Specific log method for the mandatory planning step via thinkTool
    logAgentPlanning(thought: string): void {
        // This captures the *input* to the thinkTool, representing the agent's plan
         this.addStep({
            type: 'AGENT_PLANNING',
            toolName: 'thinkTool', // Explicitly mark as thinkTool's input
            inputArguments: { thought }
        });
         // We might also want to log the thinkTool's *output* via logToolCallEnd if needed,
         // but the primary value is logging the plan itself.
    }

    logAgentSynthesisStart(): void {
        this.addStep({ type: 'AGENT_SYNTHESIS_START' });
    }

    logFinalResponse(response: { text: string; finishReason?: string; usage?: unknown }): void {
        if (!this.isEnabled) return;
        this.overviewLogData.finalResponse = response;
    }

    async finalizeAndWriteLog(finalError?: unknown): Promise<void> {
        if (!this.isEnabled) return;

        const endTime = Date.now();
        this.overviewLogData.requestEndTime = new Date(endTime).toISOString();
        this.overviewLogData.totalDurationSeconds = (endTime - this.startTime) / 1000;
        
        if (finalError) {
             this.overviewLogData.error = finalError instanceof Error ? { message: finalError.message, name: finalError.name, stack: finalError.stack } : finalError;
        } else {
            this.overviewLogData.error = null;
        }
        this.overviewLogData.sectionLogFiles = this.sectionLogFileNames.sort();


        // Write Overview Log
        const overviewLogFilePath = path.join(logsDir, `trace_${this._requestId}_overview.json`);
        try {
            await fs.writeFile(overviewLogFilePath, JSON.stringify(this.overviewLogData, null, 2));
            console.log(`[TraceLogger] Overview log file written to: ${overviewLogFilePath}`);
        } catch (err) {
            console.error(`[TraceLogger] Error writing overview log file ${overviewLogFilePath}:`, err);
        }

        // Write Section Logs
        for (const [sectionName, steps] of this.sectionLogEntries.entries()) {
            // Skip writing if section is empty and it's not the default main_flow (unless main_flow itself had steps)
            if (steps.length === 0 && sectionName !== DEFAULT_SECTION_NAME) {
                // If a section was started but had no steps, we might still want to remove its filename
                // from overviewLogData.sectionLogFiles, or ensure it's not added if empty.
                // For simplicity now, we'll just not write an empty file.
                // An alternative is to always write the file, even if steps array is empty.
                // For now, skip empty non-default sections.
                const sectionFileNameToRemove = `trace_${this._requestId}_${sectionName}.json`;
                this.overviewLogData.sectionLogFiles = this.overviewLogData.sectionLogFiles?.filter(
                    (name) => name !== sectionFileNameToRemove
                );
                // Re-write overview if we modified sectionLogFiles. This is a bit inefficient.
                // A better approach would be to finalize sectionLogFileNames *before* writing overview.
                // For now, this handles removing a section that was started but had no entries.
                // Let's refine: only add to sectionLogFileNames if section has entries or is default.
                // This logic is now handled in startLogSection and addStep (implicitly, empty sections won't be written if not default).
                // The current logic for sectionLogFileNames in constructor and startLogSection should lead to this.
                // We will only write files that have entries or are the default section.
                if (steps.length === 0 && sectionName !== DEFAULT_SECTION_NAME) continue;
            }

            const sectionLogFilePath = path.join(logsDir, `trace_${this._requestId}_${sectionName}.json`);
            const sectionLogContent = {
                requestId: this._requestId,
                requestTimestamp: this.overviewLogData.requestTimestamp,
                sectionName: sectionName,
                steps: steps,
            };
            try {
                await fs.writeFile(sectionLogFilePath, JSON.stringify(sectionLogContent, null, 2));
                console.log(`[TraceLogger] Section log file written to: ${sectionLogFilePath}`);
            } catch (err) {
                console.error(`[TraceLogger] Error writing section log file ${sectionLogFilePath}:`, err);
            }
        }
        
        // If any section files were skipped because they were empty (and not default), update overview.
        // This is a bit complex. Simpler: always add to sectionLogFileNames when section is started.
        // And if a section (not default) is empty, don't write it, and filter its name from overviewLogData.sectionLogFiles
        // before writing the overview log (or re-write overview log if needed).
        // The current this.sectionLogFileNames should be accurate if startLogSection adds them.
        // Let's refine the condition for adding to sectionLogFileNames in startLogSection or here.

        // Re-evaluating how sectionLogFileNames is populated and used:
        // 1. constructor adds `trace_<requestId>_DEFAULT_SECTION_NAME.json`.
        // 2. startLogSection adds `trace_<requestId>_newSectionName.json`.
        // So `this.sectionLogFileNames` will list all *attempted* sections.
        // We only write files for sections that have steps OR are the DEFAULT_SECTION_NAME.
        // The overviewLogData.sectionLogFiles should reflect *written* files.
        // Let's rebuild this.overviewLogData.sectionLogFiles based on what was actually written.
        
        const writtenSectionFiles: string[] = [];
        if (this.sectionLogEntries.get(DEFAULT_SECTION_NAME) && this.sectionLogEntries.get(DEFAULT_SECTION_NAME)!.length > 0) {
            writtenSectionFiles.push(`trace_${this._requestId}_${DEFAULT_SECTION_NAME}.json`);
        } else if (this.sectionLogEntries.get(DEFAULT_SECTION_NAME) && this.sectionLogEntries.get(DEFAULT_SECTION_NAME)!.length === 0) {
            // If main_flow is empty, we still created an entry for it.
            // Decide if an empty main_flow.json should be written. Current behavior: it will be.
             writtenSectionFiles.push(`trace_${this._requestId}_${DEFAULT_SECTION_NAME}.json`);
        }


        for (const [sectionName, steps] of this.sectionLogEntries.entries()) {
            if (sectionName === DEFAULT_SECTION_NAME) continue; // Already handled
            if (steps.length > 0) {
                writtenSectionFiles.push(`trace_${this._requestId}_${sectionName}.json`);
            }
        }
        this.overviewLogData.sectionLogFiles = writtenSectionFiles.sort();

        // Re-write overview log if sectionLogFiles list changed due to empty sections not being written
        // This check avoids re-writing if the list was already accurate.
        // For simplicity, just re-write it. The cost is small.
        try {
            await fs.writeFile(overviewLogFilePath, JSON.stringify(this.overviewLogData, null, 2));
            if(writtenSectionFiles.length !== this.sectionLogFileNames.length) {
                 console.log(`[TraceLogger] Overview log file updated to reflect accurately written section files.`);
            }
        } catch (err) {
            console.error(`[TraceLogger] Error re-writing overview log file ${overviewLogFilePath}:`, err);
        }

    }
}

// Export the necessary components
export { asyncLocalStorage }; 