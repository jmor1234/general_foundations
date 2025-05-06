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
    private logEntries: LogStep[] = [];
    private stepCounter: number = 0;
    private startTime: number;
    private logData: Partial<TraceLog> = {};

    constructor(requestId?: string) {
        this._requestId = requestId || `req_${Date.now()}_${randomBytes(4).toString('hex')}`;
        this.startTime = Date.now();
        this.logData.requestId = this._requestId;
        this.logData.requestTimestamp = new Date(this.startTime).toISOString();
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
        this.logData.initialMessages = messages.map(msg => 
            cleanMessageObject(msg as MessageWithParts)
        );
    }

    private addStep(stepDetails: Omit<LogStep, 'stepIndex' | 'timestamp'>): void {
        if (!this.isEnabled) return;
        this.stepCounter++;
        const step: LogStep = {
            stepIndex: this.stepCounter,
            timestamp: new Date().toISOString(),
            ...stepDetails,
        };
        this.logEntries.push(step);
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
        this.logData.finalResponse = response;
    }

    async finalizeAndWriteLog(finalError?: unknown): Promise<void> {
        if (!this.isEnabled) return;

        const endTime = Date.now();
        this.logData.requestEndTime = new Date(endTime).toISOString();
        this.logData.totalDurationSeconds = (endTime - this.startTime) / 1000;
        this.logData.steps = this.logEntries;
        if (finalError) {
             this.logData.error = finalError instanceof Error ? { message: finalError.message, name: finalError.name, stack: finalError.stack } : finalError;
        } else {
            this.logData.error = null;
        }


        const logFilePath = path.join(logsDir, `trace_${this._requestId}.json`);
        try {
            await fs.writeFile(logFilePath, JSON.stringify(this.logData, null, 2));
            console.log(`[TraceLogger] Log file written to: ${logFilePath}`);
        } catch (err) {
            console.error(`[TraceLogger] Error writing log file ${logFilePath}:`, err);
        }
    }
}

// Export the necessary components
export { asyncLocalStorage }; 