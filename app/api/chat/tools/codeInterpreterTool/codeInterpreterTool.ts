import { tool } from 'ai';
import { z } from 'zod';
import { Sandbox } from '@e2b/code-interpreter';
import { getLogger } from '../../lib/traceLogger';
import { CodeExecutionResult } from './types';

const TOOL_NAME = 'codeInterpreterTool';

export const codeInterpreterTool = tool({
  description: 'Executes Python code in a secure sandboxed environment for data analysis, calculations, and generating visualizations.',
  
  parameters: z.object({
    code: z.string().describe('Python code to execute in the sandbox environment. To capture output, use print() statements or end with an expression on the last line.')
  }),
  
  execute: async ({ code }) => {
    const logger = getLogger();
    logger?.logToolCallStart(TOOL_NAME, { codeLength: code.length });
    
    const startTime = Date.now();
    
    console.log(`\n💻 [${TOOL_NAME}] Executing Python code:`);
    console.log(`📝 Code length: ${code.length} characters`);
    console.log(`🚀 Starting sandbox...`);
    
    let error: unknown = null;
    let result: CodeExecutionResult | null = null;
    let sandbox: Sandbox | null = null;
    
    try {
      // Create sandbox with 2-minute timeout
      sandbox = await Sandbox.create({ timeoutMs: 120_000 });
      
      logger?.logToolInternalStep(TOOL_NAME, 'SANDBOX_CREATED', {
        sandboxCreated: true
      });
      
      console.log(`✅ [${TOOL_NAME}] Sandbox created successfully`);
      console.log(`⚡ Executing code...`);
      
      // Execute the code
      const executionResult = await sandbox.runCode(code);
      const executionTime = Date.now() - startTime;
      
      // Check if execution had an error
      const hasError = executionResult.error !== undefined;
      
      if (hasError && executionResult.error) {
        console.log(`❌ [${TOOL_NAME}] Code execution failed:`);
        console.log(`   Error:`, executionResult.error);
        
        result = {
          success: false,
          output: executionResult.text || '',
          results: executionResult.results || [],
          error: String(executionResult.error),
          executionTime
        };
      } else {
        console.log(`✅ [${TOOL_NAME}] Code executed successfully`);
        console.log(`📊 Output length: ${executionResult.text?.length || 0} characters`);
        console.log(`📈 Results count: ${executionResult.results?.length || 0}`);
        
        result = {
          success: true,
          output: executionResult.text || '',
          results: executionResult.results || [],
          error: null,
          executionTime
        };
      }
      
      logger?.logToolInternalStep(TOOL_NAME, 'CODE_EXECUTION_COMPLETE', {
        success: result.success,
        outputLength: result.output.length,
        resultsCount: result.results.length,
        executionTime: result.executionTime,
        hasError: !!result.error
      });
      
    } catch (e) {
      error = e;
      const executionTime = Date.now() - startTime;
      
      console.error(`❌ [${TOOL_NAME}] Execution failed:`, e instanceof Error ? e.message : String(e));
      
      logger?.logToolInternalStep(TOOL_NAME, 'EXECUTION_ERROR', {
        error: e instanceof Error ? {
          message: e.message,
          name: e.name,
          stack: e.stack?.substring(0, 500)
        } : String(e),
        executionTime
      });
      
      result = {
        success: false,
        output: '',
        results: [],
        error: e instanceof Error ? e.message : 'Unknown execution error',
        executionTime
      };
    } finally {
      // Always cleanup the sandbox
      if (sandbox) {
        try {
          await sandbox.kill();
          console.log(`🧹 [${TOOL_NAME}] Sandbox cleaned up`);
        } catch (cleanupError) {
          console.warn(`⚠️ [${TOOL_NAME}] Sandbox cleanup warning:`, cleanupError instanceof Error ? cleanupError.message : String(cleanupError));
        }
      }
      
      logger?.logToolCallEnd(TOOL_NAME, result, error);
    }
    
    console.log(`⏱️ [${TOOL_NAME}] Total execution time: ${result?.executionTime || 0}ms\n`);
    
    if (!result) {
      throw new Error('Code execution failed to produce a result');
    }
    
    return result;
  }
}); 