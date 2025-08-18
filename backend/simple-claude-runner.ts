import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import { 
  CompilationService, 
  ClaudeStreamingService, 
  ContextManager,
  WorkspaceService,
  PrototypeStorageService,
  PlanningService 
} from './services';
import type { RunData, OperationState, CompilationContext, OperationResult } from './types';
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
  private planningService: PlanningService;
  
  // Operation state for current execution
  private operationState: OperationState | null = null;

  constructor(
    compilationService?: CompilationService,
    claudeStreamingService?: ClaudeStreamingService,
    workspaceService?: WorkspaceService,
    storageService?: PrototypeStorageService,
    contextManager?: ContextManager,
    planningService?: PlanningService
  ) {
    this.compilationService = compilationService || new CompilationService();
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
    this.contextManager = contextManager || new ContextManager();
    this.workspaceService = workspaceService || new WorkspaceService();
    this.storageService = storageService || new PrototypeStorageService();
    this.planningService = planningService || new PlanningService(this.claudeStreamingService);
  }

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  /**
   * Initialize operation state for a new prototype operation
   */
  private initializeOperationState(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    userId?: string | null;
    sessionId?: string | null;
    tempDir: string;
    systemPrompt: string;
    parentVersionId?: string | null;
    context?: any;
  }): void {
    const { operation, prompt, prototypeId, userId, sessionId, tempDir, systemPrompt, parentVersionId, context } = params;
    
    this.operationState = {
      runId: randomUUID(),
      operation,
      prototypeId: operation === 'create' ? randomUUID() : prototypeId!,
      versionId: null,
      parentVersionId: parentVersionId || null,
      prompt,
      systemPrompt,
      startTime: Date.now(),
      tempDir,
      
      // Claude execution state
      finalResponse: '',
      inputTokens: 0,
      outputTokens: 0,
      model: '',
      rawMessages: [],
      
      // User context
      userId,
      sessionId,
      
      // Operation results
      success: false,
      context
    };
  }

  /**
   * Build compilation context from current operation state
   */
  private buildCompilationContext(ws: WebSocket, abortController: AbortController): CompilationContext {
    if (!this.operationState) {
      throw new Error('Operation state not initialized');
    }
    
    return {
      originalPrompt: this.operationState.prompt,
      systemPrompt: this.operationState.systemPrompt,
      tempDir: this.operationState.tempDir,
      abortController,
      rawMessages: this.operationState.rawMessages,
      operationId: this.operationState.runId,
      ws
    };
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

  /**
   * Build RunData from current operation state and result
   */
  private buildRunData(result: OperationResult): RunData {
    if (!this.operationState) {
      throw new Error('Operation state not initialized');
    }
    
    const state = this.operationState;
    
    return {
      runId: state.runId,
      prototypeId: state.prototypeId,
      versionId: state.versionId,
      parentVersionId: state.parentVersionId,
      prompt: state.prompt,
      requestType: state.operation,
      systemPrompt: state.systemPrompt,
      rawMessages: state.rawMessages,
      finalResponse: result.finalResponse || state.finalResponse,
      generatedCode: result.generatedCode || '',
      success: result.success,
      inputTokens: state.inputTokens,
      outputTokens: state.outputTokens,
      totalCost: this.calculateCost(state.model, state.inputTokens, state.outputTokens),
      userId: state.userId,
      sessionId: state.sessionId,
      provider: 'anthropic',
      model: state.model,
      duration: Date.now() - state.startTime,
      compilationDuration: result.compilationDuration,
      errorMessage: result.errorMessage || state.errorMessage,
      errorType: result.errorType || state.errorType,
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
    approvedPlan?: string;
  }): Promise<string | void> {
    const { operation, prompt, prototypeId, ws, userId, sessionId, approvedPlan } = params;
    
    this.log(`🔌 [WS] WebSocket ${operation} started`);

    // Create workspace
    const tempDir = await this.workspaceService.createWorkspace();

    // Setup for operation type
    let systemPrompt: string;
    let parentVersionId: string | null = null;
    let context: any = null;
    
    if (operation === 'modify') {
      // Get existing prototype and context for modifications
      const prototype = await this.storageService.getPrototype(prototypeId!);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return;
      }

      parentVersionId = prototype.current_version_id || null;
      context = await this.contextManager.getContextData(prototypeId!);

      // Check if this is a new request that needs planning assessment
      if (!approvedPlan && !sessionId) {
        const planningSessionId = await this.planningService.startPlanning(
          prompt,
          context || undefined,
          tempDir,
          ws
        );
        
        if (planningSessionId) {
          // Complex request - planning started, send planning_started message
          ws.send(JSON.stringify({
            type: 'planning_started',
            sessionId: planningSessionId,
            originalPrompt: prompt,
            prototypeId
          }));
          await this.workspaceService.cleanupWorkspace(tempDir);
          return; // Wait for planning conversation to complete
        }
        // Simple request (planningSessionId is null) - continue to execution
      }

      systemPrompt = buildModifyPrototypeSystemPrompt(prompt, context || undefined, approvedPlan);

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
      
      // Check if this is a new request that needs planning assessment
      if (!approvedPlan && !sessionId) {
        const planningSessionId = await this.planningService.startPlanning(
          prompt,
          undefined, // No context for create operations
          tempDir,
          ws
        );
        
        if (planningSessionId) {
          // Complex request - planning started, send planning_started message
          ws.send(JSON.stringify({
            type: 'planning_started',
            sessionId: planningSessionId,
            originalPrompt: prompt
          }));
          await this.workspaceService.cleanupWorkspace(tempDir);
          return; // Wait for planning conversation to complete
        }
        // Simple request (planningSessionId is null) - continue to execution
      }
      
      systemPrompt = buildCreatePrototypeSystemPrompt(prompt, approvedPlan);
    }

    // Initialize operation state
    this.initializeOperationState({
      operation,
      prompt,
      prototypeId,
      userId,
      sessionId,
      tempDir,
      systemPrompt,
      parentVersionId,
      context
    });

    // Initialize message tracking for this operation
    this.claudeStreamingService.initializeOperationMessageState(this.operationState!.runId);

    // Create convenient references to state for readability
    const runId = this.operationState!.runId;
    const id = this.operationState!.prototypeId;
    const rawMessages = this.operationState!.rawMessages;
    let compilationStartTime: number | null = null;
    let versionId: string | null = null;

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
        this.operationState!.errorMessage = 'Process timeout after 30 seconds';
        this.operationState!.errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: this.operationState!.errorMessage }));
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

          // Update operation state from streaming result
          this.operationState!.success = result.success;
          this.operationState!.inputTokens = result.inputTokens;
          this.operationState!.outputTokens = result.outputTokens;
          this.operationState!.model = result.model;
          this.operationState!.finalResponse = result.finalResponse;
          if (!this.operationState!.success) {
            this.operationState!.errorMessage = result.errorMessage || 'Unknown error';
            this.operationState!.errorType = result.errorType || 'unknown';
          }

          this.log(`✅ Claude SDK completed (${operation} WS)`);
          
          if (this.operationState!.success) {
            // Collect all generated files
            const allFiles = await this.workspaceService.collectAllFiles(tempDir);
            
            // Get main component code
            const mainCode = this.workspaceService.getMainComponent(allFiles);
            
            // Pre-compile JavaScript and CSS with error recovery
            this.log(`🔄 [WS] Starting pre-compilation with error recovery...`);
            compilationStartTime = Date.now();
            const compilationContext = this.buildCompilationContext(ws, abortController);
            const compiled = await this.compilationService.compileWithAutoRecovery(
              allFiles,
              ws,
              {
                ...compilationContext,
                claudeService: this.claudeStreamingService,
                workspaceService: this.workspaceService
              }
            );
            const compilationDuration = Date.now() - compilationStartTime;
            
            // Save to database
            if (operation === 'create') {
              versionId = await this.storageService.savePrototype(id, prompt, mainCode, undefined, allFiles, compiled, this.operationState!.finalResponse, prompt);
            } else {
              versionId = await this.storageService.addPrototypeVersion(prototypeId!, prompt, allFiles, compiled, this.operationState!.finalResponse);
            }
            
            // Update operation state with version ID
            this.operationState!.versionId = versionId;
            
            ws.send(JSON.stringify({ type: 'complete', id }));
            
            // Log successful run to database
            await this.storageService.logRunData(this.buildRunData({
              success: true,
              finalResponse: this.operationState!.finalResponse,
              generatedCode: mainCode,
              compilationDuration,
              allFiles,
              compiled
            }));
          } else {
            // For failed Claude SDK execution, we should still throw to maintain expected behavior
            if (this.operationState!.errorType === 'timeout' || this.operationState!.errorType === 'api_error') {
              // Log failed run to database before throwing
              await this.storageService.logRunData(this.buildRunData({
                success: false,
                errorMessage: this.operationState!.errorMessage,
                errorType: this.operationState!.errorType
              }));
              throw new Error(this.operationState!.errorMessage!);
            }
            
            // Log other failed runs to database
            await this.storageService.logRunData(this.buildRunData({
              success: false,
              errorMessage: this.operationState!.errorMessage,
              errorType: this.operationState!.errorType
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

        // Update operation state with error details
        this.operationState!.errorMessage = finalErrorMessage;
        this.operationState!.errorType = finalErrorType;
        
        // Single logging point for all errors
        await this.storageService.logRunData(this.buildRunData({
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

  /**
   * Continue planning conversation with user feedback
   */
  async continuePlanning(
    userMessage: string,
    conversationHistory: Array<{ role: 'user' | 'assistant'; message: string }>,
    ws: WebSocket
  ): Promise<string | null> {
    this.log(`🔌 [Planning] Continuing planning conversation with ${conversationHistory.length} previous messages`);
    
    try {
      const approvedPlan = await this.planningService.continuePlanning(
        userMessage,
        conversationHistory,
        ws
      );
      
      if (approvedPlan) {
        this.log(`✅ [Planning] Plan approved, ready for execution`);
      }
      
      return approvedPlan;
    } catch (error) {
      this.log(`❌ [Planning] Error continuing planning:`, error);
      return null;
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