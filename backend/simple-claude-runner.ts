import { WebSocket } from 'ws';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import type { SDKMessage } from '@anthropic-ai/claude-code';
import { CompilationService, ClaudeStreamingService, ContextManager } from './services';
import type { RunData } from './types';
import {
  buildCreatePrototypeSystemPrompt,
  buildModifyPrototypeSystemPrompt,
  buildCompilationErrorFixPrompt,
  buildErrorFixingSystemPrompt,
  buildRuntimeErrorPrompt
} from './prompts/claude-prompts';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';
  private compilationService: CompilationService;
  private claudeStreamingService: ClaudeStreamingService;
  private contextManager: ContextManager;

  constructor(
    compilationService?: CompilationService,
    claudeStreamingService?: ClaudeStreamingService
  ) {
    this.compilationService = compilationService || new CompilationService();
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
    this.contextManager = new ContextManager();
  }

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  private calculateCost(model: string, inputTokens: number, outputTokens: number): number {
    const pricing = {
      'claude-4-sonnet': {
        input: 0.003 / 1000,   // $3 per 1M tokens
        output: 0.015 / 1000   // $15 per 1M tokens
      },
      'claude-3-5-sonnet-20241022': {
        input: 0.003 / 1000,   // $3 per 1M tokens
        output: 0.015 / 1000   // $15 per 1M tokens
      },
      'claude-3-5-haiku-20241022': {
        input: 0.0008 / 1000,  // $0.80 per 1M tokens  
        output: 0.004 / 1000   // $4 per 1M tokens
      }
    };
    
    const rates = pricing[model as keyof typeof pricing] || pricing['claude-4-sonnet'];
    return (inputTokens * rates.input) + (outputTokens * rates.output);
  }

  private buildRunData(
    context: {
      runId: string;
      prototypeId: string | null;
      versionId: string | null;
      prompt: string;
      requestType: 'create' | 'modify';
      systemPrompt: string;
      rawMessages: any[];
      startTime: number;
      model: string;
      inputTokens: number;
      outputTokens: number;
      provider: string;
      userId?: string | null;
      sessionId?: string | null;
      parentVersionId?: string | null;
      contextTokens?: number;
    },
    result: {
      success: boolean;
      finalResponse?: string;
      generatedCode?: string;
      compilationDuration?: number;
      allFiles?: Record<string, string>;
      compiled?: { js: string; css: string };
      errorMessage?: string;
      errorType?: string;
    }
  ): RunData {
    return {
      runId: context.runId,
      prototypeId: context.prototypeId,
      versionId: context.versionId,
      parentVersionId: context.parentVersionId,
      prompt: context.prompt,
      requestType: context.requestType,
      systemPrompt: context.systemPrompt,
      rawMessages: context.rawMessages,
      finalResponse: result.finalResponse || '',
      generatedCode: result.generatedCode || '',
      success: result.success,
      inputTokens: context.inputTokens,
      outputTokens: context.outputTokens,
      totalCost: this.calculateCost(context.model, context.inputTokens, context.outputTokens),
      userId: context.userId,
      sessionId: context.sessionId,
      provider: context.provider,
      model: context.model,
      duration: Date.now() - context.startTime,
      compilationDuration: result.compilationDuration,
      errorMessage: result.errorMessage,
      errorType: result.errorType,
      generatedFilesCount: result.allFiles ? Object.keys(result.allFiles).length : undefined,
      generatedFilesPaths: result.allFiles ? Object.keys(result.allFiles) : undefined,
      compiledJsSize: result.compiled?.js.length,
      compiledCssSize: result.compiled?.css.length
    };
  }

  private async logRunData(data: RunData): Promise<void> {
    try {
      const { SimpleDatabase } = await import('./simple-database');
      const db = new SimpleDatabase(); // Will use DB_PATH env var if set
      await db.saveRunData(data);
      db.close();
      
      const logData: any = {
        runId: data.runId,
        success: data.success,
        cost: data.totalCost,
        tokens: `${data.inputTokens}/${data.outputTokens}`
      };
      
      // Add context tokens if available (only for modify operations)
      if (data.requestType === 'modify' && (data as any).contextTokens) {
        logData.contextTokens = (data as any).contextTokens;
      }
      
      this.log('📊 [RunTracking] Logged run data:', logData);
    } catch (error) {
      console.error('❌ [RunTracking] Failed to log run data:', error);
    }
  }

  private async collectAllFiles(tempDir: string): Promise<Record<string, string>> {
    const files: Record<string, string> = {};
    
    const scanDirectory = async (dir: string, basePath: string = ''): Promise<void> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = basePath ? path.join(basePath, entry.name) : entry.name;
        
        // Skip system files and directories
        if (entry.name.startsWith('.') || entry.name === 'node_modules') {
          continue;
        }
        
        if (entry.isDirectory()) {
          await scanDirectory(fullPath, relativePath);
        } else if (entry.isFile()) {
          // Only collect text files (tsx, ts, js, jsx, css, md, etc.)
          const ext = path.extname(entry.name).toLowerCase();
          const textExtensions = ['.tsx', '.ts', '.js', '.jsx', '.css', '.md', '.json', '.html', '.txt'];
          
          if (textExtensions.includes(ext)) {
            try {
              files[relativePath] = await fs.readFile(fullPath, 'utf-8');
            } catch (error) {
              // Skip files that can't be read
              console.warn(`Could not read file ${relativePath}:`, error);
            }
          }
        }
      }
    };
    
    await scanDirectory(tempDir);
    return files;
  }

  /**
   * Pre-compile with automatic error recovery - gives Claude one chance to fix compilation errors
   */
  private async preCompileWithRetry(
    allFiles: Record<string, string>, 
    tempDir: string, 
    originalPrompt: string,
    ws: WebSocket, 
    originalSystemPrompt: string,
    abortController: AbortController,
    rawMessages: any[],
    operationId?: string
  ): Promise<{js: string, css: string}> {
    let retryCount = 0;
    const maxRetries = 1;

    while (retryCount <= maxRetries) {
      try {
        this.log(`📦 [PreCompileRetry] Compilation attempt ${retryCount + 1}/${maxRetries + 1}`);
        return await this.compilationService.preCompilePrototype(allFiles, ws);
      } catch (compilationError) {
        this.log('❌ [PreCompileRetry] Compilation failed:', compilationError);
        
        if (retryCount < maxRetries) {
          this.log('🔧 [PreCompileRetry] Starting Claude retry to fix compilation error...');
          
          // Build error-fixing prompt
          const errorMessage = compilationError instanceof Error ? compilationError.message : 'Unknown compilation error';
          const errorPhase = errorMessage.toLowerCase().includes('css') ? 'CSS' : 'JavaScript';
          
          const fixPrompt = buildCompilationErrorFixPrompt(errorMessage, errorPhase, originalPrompt);

          // Use the same system prompt structure but with error fixing focus
          const errorFixingSystemPrompt = buildErrorFixingSystemPrompt(originalSystemPrompt, originalPrompt);

          try {
            // Start new Claude process to fix the error
            ws.send(JSON.stringify({ 
              type: 'compilation_fixing', 
              message: `Applying automatic ${errorPhase.toLowerCase()} fix...` 
            }));
            
            // Execute Claude SDK with consistent streaming
            const result = await this.claudeStreamingService.executeClaudeWithStreaming(
              errorFixingSystemPrompt + '\n\n' + fixPrompt,
              {
                cwd: tempDir,
                permissionMode: 'acceptEdits',
                allowedTools: ['Edit', 'Write', 'Read'],
                model: "sonnet"
              },
              ws,
              {
                abortController,
                rawMessages,
                logPrefix: 'CompilationFix',
                operationId: `${operationId || 'unknown'}-fix-${retryCount}`
              }
            );
            
            // Log the fix attempt result
            this.log(`🔧 [PreCompileRetry] Claude fix attempt result: ${result.success ? 'success' : 'failed'}`);
            
            // Collect updated files after Claude's fix
            allFiles = await this.collectAllFiles(tempDir);
            ws.send(JSON.stringify({ 
              type: 'compilation_retry', 
              message: `Fix applied, verifying compilation...` 
            }));
            
          } catch (claudeFixError) {
            this.log('❌ [PreCompileRetry] Claude fix attempt failed:', claudeFixError);
            ws.send(JSON.stringify({ type: 'output', message: `❌ Auto-fix attempt failed: ${claudeFixError instanceof Error ? claudeFixError.message : 'Unknown error'}` }));
          }
          
          retryCount++;
        } else {
          // Max retries exceeded
          this.log('❌ [PreCompileRetry] Max retries exceeded, compilation failed permanently');
          throw compilationError;
        }
      }
    }
    
    throw new Error('Unexpected end of preCompileWithRetry');
  }

  private async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>, compiled?: {js: string, css: string}, finalResponse?: string, prompt?: string): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.savePrototype(id, title, code, description, files, compiled, finalResponse, prompt);
  }

  private async getPrototype(id: string): Promise<any> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.getPrototype(id);
  }

  private async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}, finalResponse?: string): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.addPrototypeVersion(prototypeId, prompt, files, compiled, finalResponse);
  }

  // WebSocket versions for NetSkope bypass
  async runCreateWS(idea: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<string> {
    this.log('🔌 [WS] WebSocket create started');

    const id = randomUUID();
    const runId = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    const startTime = Date.now();
    const rawMessages: SDKMessage[] = [];
    let finalResponse = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    const provider = 'anthropic';
    let success = false;
    let errorMessage = '';
    let errorType = '';
    let compilationStartTime: number | null = null;

    // Initialize message tracking for this operation
    this.claudeStreamingService.initializeOperationMessageState(runId);

    const systemPrompt = buildCreatePrototypeSystemPrompt(idea);

    try {
      this.log('🚀 Starting Claude SDK for create (WebSocket):', {
        idea,
        tempDir,
        runId,
        prompt: `Create React component for: "${idea}"`
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (create WS) - aborting');
        errorMessage = 'Process timeout after 30 seconds';
        errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: errorMessage }));
      }, 30000);

      try {
        // Execute Claude SDK with streaming
        const result = await this.claudeStreamingService.executeClaudeWithStreaming(
          systemPrompt,
          {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          },
          ws,
          {
            abortController,
            timeout,
            rawMessages,
            logPrefix: 'CreateWS',
            operationId: runId
          }
        );

        // Update variables from streaming result
        success = result.success;
        inputTokens = result.inputTokens;
        outputTokens = result.outputTokens;
        model = result.model;
        sessionId = result.sessionId;
        finalResponse = result.finalResponse;
        if (!success) {
          errorMessage = result.errorMessage || 'Unknown error';
          errorType = result.errorType || 'unknown';
        }

        this.log('✅ Claude SDK completed (create WS)');
        
        if (success) {
          // Collect all generated files
          const allFiles = await this.collectAllFiles(tempDir);
          
          // Get main component code (App.tsx is required)
          let mainCode = '';
          if (allFiles['App.tsx']) {
            mainCode = allFiles['App.tsx'];
          } else {
            const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
            mainCode = tsxFile ? allFiles[tsxFile] : '';
          }
          
          // Pre-compile JavaScript and CSS with error recovery
          this.log('🔄 [WS] Starting pre-compilation with error recovery...');
          compilationStartTime = Date.now();
          const compiled = await this.preCompileWithRetry(allFiles, tempDir, idea, ws, systemPrompt, abortController, rawMessages, runId);
          const compilationDuration = Date.now() - compilationStartTime;
          
          // Save to database with all files and compiled assets
          const versionId = await this.savePrototype(id, idea, mainCode, undefined, allFiles, compiled, finalResponse, idea);
          
          ws.send(JSON.stringify({ type: 'complete', id }));
          
          // Log successful run to database
          const context = { runId, prototypeId: id, versionId, prompt: idea, requestType: 'create' as const, 
                           systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                           provider, userId, sessionId };
          await this.logRunData(this.buildRunData(context, {
            success: true,
            finalResponse,
            generatedCode: mainCode,
            compilationDuration,
            allFiles,
            compiled
          }));
        } else {
          // For failed Claude SDK execution, we should still throw to maintain expected behavior
          if (errorType === 'timeout' || errorType === 'api_error') {
            // Log failed run to database before throwing
            const failContext = { runId, prototypeId: null, versionId: null, prompt: idea, requestType: 'create' as const, 
                                  systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                  provider, userId, sessionId };
            await this.logRunData(this.buildRunData(failContext, {
              success: false,
              errorMessage,
              errorType
            }));
            throw new Error(errorMessage);
          }
          
          // Log failed run to database
          const failContext2 = { runId, prototypeId: null, versionId: null, prompt: idea, requestType: 'create' as const, 
                                 systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                 provider, userId, sessionId };
          await this.logRunData(this.buildRunData(failContext2, {
            success: false,
            errorMessage,
            errorType
          }));
        }
        
        // Cleanup
        await fs.rm(tempDir, { recursive: true, force: true });
        this.claudeStreamingService.cleanupOperationMessageState(runId);
        
        return id;
      } catch (error: any) {
        clearTimeout(timeout);
        
        // Determine error type based on error characteristics
        let errorMessage: string = error.message;
        let errorType: string;
        
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (create WS)');
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else if (error.message?.includes('Build failed') || error.message?.includes('Pre-compilation failed')) {
          this.log('❌ [PreCompile] Pre-compilation failed:', error);
          errorType = 'compilation';
        } else {
          this.log('❌ Claude SDK error (create WS):', error);
          errorType = 'api_error';
        }

        // Single logging point for all errors
        const errorContext = { runId, prototypeId: null, versionId: null, prompt: idea, requestType: 'create' as const, 
                               systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                               provider, userId, sessionId };
        await this.logRunData(this.buildRunData(errorContext, {
          success: false,
          errorMessage,
          errorType
        }));

        ws.send(JSON.stringify({ type: 'error', message: error.message }));
        await fs.rm(tempDir, { recursive: true, force: true });
        this.claudeStreamingService.cleanupOperationMessageState(runId);
        throw error;
      }
    } catch (error: any) {
      // Final catch for outer try block
      this.log('❌ Unexpected error in runCreateWS:', error);
      ws.send(JSON.stringify({ type: 'error', message: error.message || 'Unexpected error' }));
      await fs.rm(tempDir, { recursive: true, force: true });
      this.claudeStreamingService.cleanupOperationMessageState(runId);
      throw error;
    }
  }

  /**
   * Retry prototype creation/modification with error context for intelligent fixes
   */
  async runRetryWithError(prototypeId: string, errorContext: any, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<void> {
    this.log('🔌 [WS] WebSocket retry with error context started');
    
    // Build a smart prompt that includes the error details
    const errorPrompt = buildRuntimeErrorPrompt(errorContext);
    
    // Use the existing modify method with the error-aware prompt
    await this.runModifyWS(prototypeId, errorPrompt, ws, userId, sessionId);
  }

  async runModifyWS(prototypeId: string, prompt: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<void> {
    this.log('🔌 [WS] WebSocket modify started');

    const id = randomUUID();
    const runId = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    const startTime = Date.now();
    const rawMessages: SDKMessage[] = [];
    let finalResponse = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    const provider = 'anthropic';
    let success = false;
    let errorMessage = '';
    let errorType = '';
    let versionId: string | null = null;
    let parentVersionId: string | null = null;
    let compilationStartTime: number | null = null;

    // Initialize message tracking for this operation
    this.claudeStreamingService.initializeOperationMessageState(runId);

    // Get context for better continuity
    const context = await this.contextManager.getContextData(prototypeId);
    const systemPrompt = buildModifyPrototypeSystemPrompt(prompt, context || undefined);
    
    // Log context usage for monitoring
    if (context && process.env.NODE_ENV !== 'test') {
      this.log(`📊 [Context] Using context with ${context.estimatedTokens} tokens for modification`);
    }

    try {
      // Get existing prototype from database
      const prototype = await this.getPrototype(prototypeId);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return;
      }

      // Get parent version ID for tracking modifications
      parentVersionId = prototype.current_version_id || null;

      // Restore full workspace context
      if (prototype.files) {
        for (const [filePath, content] of Object.entries(prototype.files)) {
          const fullPath = path.join(tempDir, filePath);
          const dirPath = path.dirname(fullPath);
          
          await fs.mkdir(dirPath, { recursive: true });
          await fs.writeFile(fullPath, content as string);
        }
      } else {
        const { SimpleDatabase } = await import('./simple-database');
        const db = new SimpleDatabase(); // Will use DB_PATH env var if set
        const mainComponent = db.getMainComponent(prototype.files || {});
        
        const currentPath = path.join(tempDir, 'App.tsx');
        await fs.writeFile(currentPath, mainComponent || '// No component code found');
      }

      this.log('🔄 Starting Claude SDK for modify (WebSocket):', {
        prototypeId,
        prompt,
        tempDir
      });

      const abortController = new AbortController();
      
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (modify WS) - aborting');
        errorMessage = 'Process timeout after 30 seconds';
        errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: errorMessage }));
      }, 30000);

      try {
        // Execute Claude SDK with streaming
        const result = await this.claudeStreamingService.executeClaudeWithStreaming(
          systemPrompt,
          {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          },
          ws,
          {
            abortController,
            timeout,
            rawMessages,
            logPrefix: 'ModifyWS',
            operationId: runId
          }
        );

        // Update variables from streaming result
        success = result.success;
        inputTokens = result.inputTokens;
        outputTokens = result.outputTokens;
        model = result.model;
        sessionId = result.sessionId;
        finalResponse = result.finalResponse;
        if (!success) {
          errorMessage = result.errorMessage || 'Unknown error';
          errorType = result.errorType || 'unknown';
        }

        this.log('✅ Claude SDK completed (modify WS)');
        
        if (success) {
          const allFiles = await this.collectAllFiles(tempDir);
          
          // Pre-compile JavaScript and CSS with error recovery
          this.log('🔄 [WS] Starting pre-compilation with error recovery for modified prototype...');
          compilationStartTime = Date.now();
          const compiled = await this.preCompileWithRetry(allFiles, tempDir, prompt, ws, systemPrompt, abortController, rawMessages, runId);
          const compilationDuration = Date.now() - compilationStartTime;
          
          versionId = await this.addPrototypeVersion(prototypeId, prompt, allFiles, compiled, finalResponse);
          
          ws.send(JSON.stringify({ type: 'complete', id: prototypeId }));
          
          // Log successful run to database
          const modifyContext = { runId, prototypeId, versionId, prompt, requestType: 'modify' as const, 
                                  systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                  provider, userId, sessionId, parentVersionId, contextTokens: context?.estimatedTokens };
          await this.logRunData(this.buildRunData(modifyContext, {
            success: true,
            finalResponse,
            generatedCode: allFiles['App.tsx'] || '',
            compilationDuration,
            allFiles,
            compiled
          }));
        } else {
          // Log failed run to database
          const modifyFailContext = { runId, prototypeId, versionId: null, prompt, requestType: 'modify' as const, 
                                     systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                     provider, userId, sessionId, parentVersionId, contextTokens: context?.estimatedTokens };
          await this.logRunData(this.buildRunData(modifyFailContext, {
            success: false,
            errorMessage,
            errorType
          }));
        }
        
        await fs.rm(tempDir, { recursive: true, force: true });
        this.claudeStreamingService.cleanupOperationMessageState(runId);
        return;
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (modify WS)');
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else {
          this.log('❌ Claude SDK error (modify WS):', error);
          errorMessage = error.message;
          errorType = 'api_error';
          ws.send(JSON.stringify({ type: 'error', message: error.message }));
        }

        // Log failed run to database
        const modifyErrorContext = { runId, prototypeId, versionId: null, prompt, requestType: 'modify' as const, 
                                    systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                    provider, userId, sessionId, parentVersionId, contextTokens: context?.estimatedTokens };
        await this.logRunData(this.buildRunData(modifyErrorContext, {
          success: false,
          errorMessage,
          errorType
        }));

        await fs.rm(tempDir, { recursive: true, force: true });
        this.claudeStreamingService.cleanupOperationMessageState(runId);
      }
    } catch (error: any) {
      // Final catch for any other errors
      const finalErrorContext = { runId, prototypeId, versionId: null, prompt, requestType: 'modify' as const, 
                                 systemPrompt, rawMessages, startTime, model, inputTokens, outputTokens, 
                                 provider, userId, sessionId, parentVersionId, contextTokens: context?.estimatedTokens };
      await this.logRunData(this.buildRunData(finalErrorContext, {
        success: false,
        errorMessage: error.message,
        errorType: 'unexpected_error'
      }));

      ws.send(JSON.stringify({ type: 'error', message: error.message }));
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}