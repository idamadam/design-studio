import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type { SDKMessage } from '@anthropic-ai/claude-code';
import { 
  CompilationService, 
  ClaudeStreamingService, 
  ContextManager,
  WorkspaceService,
  PrototypeStorageService 
} from './services';
import type { RunData } from './types';
import {
  buildCreatePrototypeSystemPrompt,
  buildModifyPrototypeSystemPrompt,
  buildRuntimeErrorPrompt
} from './prompts/claude-prompts';

export class SimpleClaudeRunner {
  private compilationService: CompilationService;
  private claudeStreamingService: ClaudeStreamingService;
  private contextManager: ContextManager;
  private workspaceService: WorkspaceService;
  private storageService: PrototypeStorageService;

  constructor(
    compilationService?: CompilationService,
    claudeStreamingService?: ClaudeStreamingService,
    workspaceService?: WorkspaceService,
    storageService?: PrototypeStorageService,
    contextManager?: ContextManager
  ) {
    this.compilationService = compilationService || new CompilationService();
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
    this.contextManager = contextManager || new ContextManager();
    this.workspaceService = workspaceService || new WorkspaceService();
    this.storageService = storageService || new PrototypeStorageService();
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


  /**
   * Unified operation method that handles both create and modify operations
   */
  async runOperation(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    ws: WebSocket;
    userId?: string | null;
    sessionId?: string | null;
  }): Promise<string | void> {
    const { operation, prompt, prototypeId, ws, userId, sessionId } = params;
    const id = operation === 'create' ? randomUUID() : prototypeId!;
    const runId = randomUUID();
    
    this.log(`🔌 [WS] WebSocket ${operation} started`);

    // Create workspace
    const tempDir = await this.workspaceService.createWorkspace();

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
    let context: any = null;

    // Initialize message tracking for this operation
    this.claudeStreamingService.initializeOperationMessageState(runId);

    // Get context and build system prompt based on operation type
    let systemPrompt: string;
    
    if (operation === 'modify') {
      // Get existing prototype and context for modifications
      const prototype = await this.storageService.getPrototype(prototypeId!);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return;
      }

      parentVersionId = prototype.current_version_id || null;
      context = await this.contextManager.getContextData(prototypeId!);
      systemPrompt = buildModifyPrototypeSystemPrompt(prompt, context || undefined);

      // Log context usage for monitoring
      if (context && process.env.NODE_ENV !== 'test') {
        this.log(`📊 [Context] Using context with ${context.estimatedTokens} tokens for modification`);
      }

      // Restore workspace context
      if (prototype.files) {
        await this.workspaceService.restorePrototypeFiles(tempDir, prototype.files);
      } else {
        const mainComponent = this.storageService.getMainComponent(prototype.files || {});
        await this.workspaceService.restoreMainComponent(tempDir, mainComponent);
      }
    } else {
      // Create operation
      systemPrompt = buildCreatePrototypeSystemPrompt(prompt);
    }

    try {
      this.log(`🚀 Starting Claude SDK for ${operation} (WebSocket):`, {
        [operation === 'create' ? 'idea' : 'prototypeId']: operation === 'create' ? prompt : prototypeId,
        prompt: operation === 'create' ? `Create React component for: "${prompt}"` : prompt,
        tempDir,
        runId
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        this.log(`⏰ Claude SDK timeout (${operation} WS) - aborting`);
        errorMessage = 'Process timeout after 30 seconds';
        errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: errorMessage }));
      }, 30000);

      try {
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
              logPrefix: operation === 'create' ? 'CreateWS' : 'ModifyWS',
              operationId: runId
            }
          );

          // Update variables from streaming result
          success = result.success;
          inputTokens = result.inputTokens;
          outputTokens = result.outputTokens;
          model = result.model;
          finalResponse = result.finalResponse;
          if (!success) {
            errorMessage = result.errorMessage || 'Unknown error';
            errorType = result.errorType || 'unknown';
          }

          this.log(`✅ Claude SDK completed (${operation} WS)`);
          
          if (success) {
            // Collect all generated files
            const allFiles = await this.workspaceService.collectAllFiles(tempDir);
            
            // Get main component code
            const mainCode = this.workspaceService.getMainComponent(allFiles);
            
            // Pre-compile JavaScript and CSS with error recovery
            this.log(`🔄 [WS] Starting pre-compilation with error recovery...`);
            compilationStartTime = Date.now();
            const compiled = await this.compilationService.compileWithAutoRecovery(
              allFiles,
              ws,
              {
                originalPrompt: prompt,
                systemPrompt,
                tempDir,
                abortController,
                claudeService: this.claudeStreamingService,
                workspaceService: this.workspaceService,
                rawMessages,
                operationId: runId
              }
            );
            const compilationDuration = Date.now() - compilationStartTime;
            
            // Save to database
            if (operation === 'create') {
              versionId = await this.storageService.savePrototype(id, prompt, mainCode, undefined, allFiles, compiled, finalResponse, prompt);
            } else {
              versionId = await this.storageService.addPrototypeVersion(prototypeId!, prompt, allFiles, compiled, finalResponse);
            }
            
            ws.send(JSON.stringify({ type: 'complete', id }));
            
            // Log successful run to database
            const operationContext = { 
              runId, 
              prototypeId: operation === 'create' ? id : prototypeId!, 
              versionId, 
              prompt, 
              requestType: operation, 
              systemPrompt, 
              rawMessages, 
              startTime, 
              model, 
              inputTokens, 
              outputTokens, 
              provider, 
              userId, 
              sessionId, 
              parentVersionId,
              contextTokens: context?.estimatedTokens 
            };
            
            await this.storageService.logRunData(this.buildRunData(operationContext, {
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
              const failContext = { 
                runId, 
                prototypeId: operation === 'create' ? null : prototypeId!, 
                versionId: null, 
                prompt, 
                requestType: operation, 
                systemPrompt, 
                rawMessages, 
                startTime, 
                model, 
                inputTokens, 
                outputTokens, 
                provider, 
                userId, 
                sessionId, 
                parentVersionId,
                contextTokens: context?.estimatedTokens 
              };
              await this.storageService.logRunData(this.buildRunData(failContext, {
                success: false,
                errorMessage,
                errorType
              }));
              throw new Error(errorMessage);
            }
            
            // Log other failed runs to database
            const failContext = { 
              runId, 
              prototypeId: operation === 'create' ? null : prototypeId!, 
              versionId: null, 
              prompt, 
              requestType: operation, 
              systemPrompt, 
              rawMessages, 
              startTime, 
              model, 
              inputTokens, 
              outputTokens, 
              provider, 
              userId, 
              sessionId, 
              parentVersionId,
              contextTokens: context?.estimatedTokens 
            };
            
            await this.storageService.logRunData(this.buildRunData(failContext, {
              success: false,
              errorMessage,
              errorType
            }));
          }
          
          // Cleanup
          await this.workspaceService.cleanupWorkspace(tempDir);
          this.claudeStreamingService.cleanupOperationMessageState(runId);
          
          return operation === 'create' ? id : undefined;
        } finally {
          // Always clear the timeout, regardless of success or failure
          clearTimeout(timeout);
        }
      } catch (error: any) {
        // Determine error type based on error characteristics
        let finalErrorMessage: string = error.message;
        let finalErrorType: string;
        
        if (error.name === 'AbortError') {
          this.log(`❌ Claude SDK aborted (${operation} WS)`);
          finalErrorMessage = 'Process aborted by timeout';
          finalErrorType = 'timeout';
        } else if (error.message?.includes('Build failed') || error.message?.includes('Pre-compilation failed')) {
          this.log('❌ [PreCompile] Pre-compilation failed:', error);
          finalErrorType = 'compilation';
        } else {
          this.log(`❌ Claude SDK error (${operation} WS):`, error);
          finalErrorType = 'api_error';
        }

        // Single logging point for all errors
        const errorContext = { 
          runId, 
          prototypeId: operation === 'create' ? null : prototypeId!, 
          versionId: null, 
          prompt, 
          requestType: operation, 
          systemPrompt, 
          rawMessages, 
          startTime, 
          model, 
          inputTokens, 
          outputTokens, 
          provider, 
          userId, 
          sessionId, 
          parentVersionId,
          contextTokens: context?.estimatedTokens 
        };
        
        await this.storageService.logRunData(this.buildRunData(errorContext, {
          success: false,
          errorMessage: finalErrorMessage,
          errorType: finalErrorType
        }));

        ws.send(JSON.stringify({ type: 'error', message: error.message }));
        await this.workspaceService.cleanupWorkspace(tempDir);
        this.claudeStreamingService.cleanupOperationMessageState(runId);
        throw error;
      }
    } catch (error: any) {
      // Final catch for outer try block
      this.log(`❌ Unexpected error in run${operation}WS:`, error);
      ws.send(JSON.stringify({ type: 'error', message: error.message || 'Unexpected error' }));
      await this.workspaceService.cleanupWorkspace(tempDir);
      this.claudeStreamingService.cleanupOperationMessageState(runId);
      throw error;
    }
  }

  // Legacy API methods for backward compatibility
  async runCreateWS(idea: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<string> {
    const result = await this.runOperation({
      operation: 'create',
      prompt: idea,
      ws,
      userId,
      sessionId
    });
    return result as string;
  }

  async runModifyWS(prototypeId: string, prompt: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<void> {
    await this.runOperation({
      operation: 'modify',
      prompt,
      prototypeId,
      ws,
      userId,
      sessionId
    });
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
}