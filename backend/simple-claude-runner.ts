import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import {
  CompilationService,
  ClaudeStreamingService,
  ContextManager,
  WorkspaceService
} from './services';
import { ImageHandler } from './services/image-handler';
import { getDatabase } from './simple-database';
import type { RunData, OperationState, CompilationContext, OperationResult } from './types';
import {
  buildCreatePrototypeSystemPrompt,
  buildModifyPrototypeSystemPrompt,
  buildRuntimeErrorPrompt
} from './prompts/claude-prompts';

interface UploadedImage {
  filename: string;
  data: string; // base64 data
}

/**
 * Workspace context returned by setupWorkspace, carrying all state needed
 * by later pipeline steps.
 */
interface WorkspaceContext {
  tempDir: string;
  prototypeId: string;
  runId: string;
  operation: 'create' | 'modify';
  processedImages: any[];
}

export class SimpleClaudeRunner {
  private compilationService: CompilationService;
  private claudeStreamingService: ClaudeStreamingService;
  private contextManager: ContextManager;
  private workspaceService: WorkspaceService;
  private imageHandler: ImageHandler;

  // Operation state for current execution
  private operationState: OperationState | null = null;

  constructor(
    compilationService?: CompilationService,
    claudeStreamingService?: ClaudeStreamingService,
    workspaceService?: WorkspaceService,
    contextManager?: ContextManager
  ) {
    this.compilationService = compilationService || new CompilationService();
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
    this.contextManager = contextManager || new ContextManager();
    this.workspaceService = workspaceService || new WorkspaceService();
    this.imageHandler = new ImageHandler();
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
    theme?: string;
  }): void {
    const { operation, prompt, prototypeId, userId, sessionId, tempDir, systemPrompt, parentVersionId, context, theme } = params;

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
      theme,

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

  // ---------------------------------------------------------------------------
  // Pipeline step 1: Setup workspace, process images, build system prompt,
  // restore files, initialize operation state & message tracking.
  // ---------------------------------------------------------------------------
  private async setupWorkspace(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    ws: WebSocket;
    userId?: string | null;
    sessionId?: string | null;
    theme?: string;
    images?: UploadedImage[];
  }): Promise<WorkspaceContext | null> {
    const { operation, prompt, prototypeId, ws, userId, sessionId, theme, images } = params;

    // Create workspace
    const tempDir = await this.workspaceService.createWorkspace();

    // Process uploaded images if provided
    const processedImages: any[] = [];
    if (images && images.length > 0) {
      this.log(`📷 Processing ${images.length} uploaded image(s)`);

      await this.imageHandler.ensureUploadDir();

      const imagePrototypeId = prototypeId || randomUUID();
      const tempVersionId = randomUUID();

      for (const image of images) {
        try {
          const processed = await this.imageHandler.processImage(
            image.data,
            image.filename,
            imagePrototypeId,
            tempVersionId
          );

          await this.imageHandler.copyToWorkspace(
            processed.path,
            tempDir,
            image.filename
          );

          processedImages.push(processed);
          this.log(`✅ Processed image: ${image.filename} (${(processed.size / 1024).toFixed(1)}KB)`);
        } catch (error) {
          this.log(`❌ Failed to process image ${image.filename}:`, error);
          ws.send(JSON.stringify({
            type: 'output',
            message: `Warning: Could not process image "${image.filename}": ${error instanceof Error ? error.message : 'Unknown error'}. Continuing without this image.`
          }));
        }
      }
    }

    // Build system prompt and gather context for the operation type
    let systemPrompt: string;
    let parentVersionId: string | null = null;
    let context: any = null;

    if (operation === 'modify') {
      const prototype = await getDatabase().getPrototype(prototypeId!);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return null;
      }

      parentVersionId = prototype.current_version_id || null;
      context = await this.contextManager.getContextData(prototypeId!);
      systemPrompt = buildModifyPrototypeSystemPrompt(prompt, context || undefined);

      if (processedImages.length > 0) {
        systemPrompt += '\n\nThe user has provided the following reference images in your workspace:\n';
        processedImages.forEach(img => {
          systemPrompt += `- ${img.filename}\n`;
        });
        systemPrompt += '\nUse these images as visual reference to guide your modifications.';
      }

      if (context && process.env.NODE_ENV !== 'test') {
        this.log(`📊 [Context] Using context with ${context.estimatedTokens} tokens for modification`);
      }

      if (prototype.files) {
        await this.workspaceService.restorePrototypeFiles(tempDir, prototype.files);
      } else {
        const mainComponent = getDatabase().getMainComponent(prototype.files || {});
        await this.workspaceService.restoreMainComponent(tempDir, mainComponent);
      }
    } else {
      systemPrompt = await buildCreatePrototypeSystemPrompt(prompt, theme || 'default');

      if (processedImages.length > 0) {
        systemPrompt += '\n\nThe user has provided the following reference images in your workspace:\n';
        processedImages.forEach(img => {
          systemPrompt += `- ${img.filename}\n`;
        });
        systemPrompt += '\nUse these images as visual reference for the implementation.';
      }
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
      context,
      theme
    });

    // Initialize message tracking for this operation
    this.claudeStreamingService.initializeOperationMessageState(this.operationState!.runId);

    return {
      tempDir,
      prototypeId: this.operationState!.prototypeId,
      runId: this.operationState!.runId,
      operation,
      processedImages
    };
  }

  // ---------------------------------------------------------------------------
  // Pipeline step 2: Execute Claude SDK with streaming and timeout.
  // Returns the streaming result and updates operation state.
  // The timeout is always cleared before this method returns (success or error).
  // ---------------------------------------------------------------------------
  private async executeClaude(ws: WebSocket): Promise<{
    success: boolean;
    abortController: AbortController;
  }> {
    const state = this.operationState!;

    this.log(`🚀 Starting Claude SDK for ${state.operation} (WebSocket):`, {
      [state.operation === 'create' ? 'idea' : 'prototypeId']: state.operation === 'create' ? state.prompt : state.prototypeId,
      prompt: state.operation === 'create' ? `Create React component for: "${state.prompt}"` : state.prompt,
      tempDir: state.tempDir,
      runId: state.runId
    });

    const abortController = new AbortController();

    // Set up 30-second timeout
    const timeout = setTimeout(() => {
      this.log(`⏰ Claude SDK timeout (${state.operation} WS) - aborting`);
      state.errorMessage = 'Process timeout after 30 seconds';
      state.errorType = 'timeout';
      abortController.abort();
      ws.send(JSON.stringify({ type: 'error', message: state.errorMessage }));
    }, 30000);

    try {
      const result = await this.claudeStreamingService.executeClaudeWithStreaming(
        state.systemPrompt,
        {
          cwd: state.tempDir,
          permissionMode: 'acceptEdits',
          allowedTools: ['Edit', 'Write', 'Read'],
          model: "sonnet"
        },
        ws,
        {
          abortController,
          timeout,
          rawMessages: state.rawMessages,
          logPrefix: state.operation === 'create' ? 'CreateWS' : 'ModifyWS',
          operationId: state.runId
        }
      );

      // Update operation state from streaming result
      state.success = result.success;
      state.inputTokens = result.inputTokens;
      state.outputTokens = result.outputTokens;
      state.model = result.model;
      state.finalResponse = result.finalResponse;
      if (!state.success) {
        state.errorMessage = result.errorMessage || 'Unknown error';
        state.errorType = result.errorType || 'unknown';
      }

      this.log(`✅ Claude SDK completed (${state.operation} WS)`);

      return { success: state.success, abortController };
    } finally {
      clearTimeout(timeout);
    }
  }

  // ---------------------------------------------------------------------------
  // Pipeline step 3: Collect files, compile with auto-recovery, save to
  // database, and save image references. Sends the 'complete' WS message.
  // ---------------------------------------------------------------------------
  private async compileAndSave(
    workspace: WorkspaceContext,
    ws: WebSocket,
    abortController: AbortController
  ): Promise<OperationResult> {
    const state = this.operationState!;

    // Collect all generated files
    const allFiles = await this.workspaceService.collectAllFiles(state.tempDir);
    const mainCode = this.workspaceService.getMainComponent(allFiles);

    // Pre-compile JavaScript and CSS with error recovery
    this.log(`🔄 [WS] Starting pre-compilation with error recovery...`);
    const compilationStartTime = Date.now();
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
    let versionId: string | null = null;
    if (state.operation === 'create') {
      versionId = await getDatabase().savePrototype(
        workspace.prototypeId, state.prompt, mainCode, undefined,
        allFiles, compiled, state.finalResponse, state.prompt,
        state.userId || undefined, state.theme
      );
    } else {
      versionId = await getDatabase().addPrototypeVersion(
        workspace.prototypeId, state.prompt, allFiles, compiled,
        state.finalResponse, state.theme
      );
    }

    // Update operation state with version ID
    state.versionId = versionId;

    // Save image references to database if images were processed
    if (workspace.processedImages.length > 0) {
      this.log(`💾 Saving ${workspace.processedImages.length} image reference(s) to database`);

      for (const image of workspace.processedImages) {
        image.prototype_id = workspace.prototypeId;
        image.version_id = versionId;
        await getDatabase().saveImageReference(image);
      }
    }

    ws.send(JSON.stringify({ type: 'complete', id: workspace.prototypeId }));

    return {
      success: true,
      finalResponse: state.finalResponse,
      generatedCode: mainCode,
      compilationDuration,
      allFiles,
      compiled
    };
  }

  // ---------------------------------------------------------------------------
  // Pipeline step 4: Log run data to the database (both success and failure).
  // ---------------------------------------------------------------------------
  private async logRun(result: OperationResult): Promise<void> {
    try {
      await getDatabase().saveRunData(this.buildRunData(result));
    } catch (err) {
      console.error('Failed to log run data:', err);
    }
  }

  // ---------------------------------------------------------------------------
  // Pipeline step 5: Handle errors -- categorise, update state, log, notify WS.
  // ---------------------------------------------------------------------------
  private async handleError(error: any, ws: WebSocket): Promise<void> {
    const state = this.operationState!;

    let finalErrorMessage: string = error.message;
    let finalErrorType: string;

    if (error.name === 'AbortError') {
      this.log(`❌ Claude SDK aborted (${state.operation} WS)`);
      finalErrorMessage = 'Process aborted by timeout';
      finalErrorType = 'timeout';
    } else if (error.message?.includes('Build failed') || error.message?.includes('Pre-compilation failed')) {
      this.log('❌ [PreCompile] Pre-compilation failed:', error);
      finalErrorType = 'compilation';
    } else {
      this.log(`❌ Claude SDK error (${state.operation} WS):`, error);
      finalErrorType = 'api_error';
    }

    state.errorMessage = finalErrorMessage;
    state.errorType = finalErrorType;

    await this.logRun({
      success: false,
      errorMessage: finalErrorMessage,
      errorType: finalErrorType
    });

    ws.send(JSON.stringify({ type: 'error', message: error.message }));
  }

  // ---------------------------------------------------------------------------
  // Pipeline step 6: Clean up workspace and message state.
  // ---------------------------------------------------------------------------
  private async cleanup(tempDir: string, runId: string): Promise<void> {
    await this.workspaceService.cleanupWorkspace(tempDir);
    this.claudeStreamingService.cleanupOperationMessageState(runId);
  }


  /**
   * Unified operation method that handles both create and modify operations.
   *
   * Pipeline: check limits -> setup -> execute -> compile & save -> log -> cleanup
   */
  async runOperation(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    ws: WebSocket;
    userId?: string | null;
    sessionId?: string | null;
    theme?: string;
    images?: UploadedImage[];
  }): Promise<string | void> {
    const { operation, ws, userId } = params;

    this.log(`🔌 [WS] WebSocket ${operation} started`);

    // Check spending limits before processing
    if (userId) {
      await this.checkSpendingLimits(userId, ws);
    }

    // Setup workspace, process images, build prompt, initialise state
    const workspace = await this.setupWorkspace(params);
    if (!workspace) {
      return;
    }

    try {
      // Execute Claude with streaming
      const claudeResult = await this.executeClaude(ws);

      if (claudeResult.success) {
        // Compile, save, and send completion
        const result = await this.compileAndSave(workspace, ws, claudeResult.abortController);
        await this.logRun(result);
      } else {
        // Claude execution failed -- log and potentially re-throw
        const state = this.operationState!;
        await this.logRun({
          success: false,
          errorMessage: state.errorMessage,
          errorType: state.errorType
        });

        if (state.errorType === 'timeout' || state.errorType === 'api_error') {
          throw new Error(state.errorMessage!);
        }
      }

      await this.cleanup(workspace.tempDir, workspace.runId);
      return operation === 'create' ? workspace.prototypeId : undefined;
    } catch (error: any) {
      await this.handleError(error, ws);
      await this.cleanup(workspace.tempDir, workspace.runId);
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

    // Use the unified operation method with the error-aware prompt
    await this.runOperation({
      operation: 'modify',
      prompt: errorPrompt,
      prototypeId,
      ws,
      userId,
      sessionId
    });
  }

  /**
   * Check if user has exceeded their monthly spending limit
   */
  private async checkSpendingLimits(userId: string, ws: WebSocket): Promise<void> {
    const monthlyLimit = parseFloat(process.env.MONTHLY_SPENDING_CAP || '100');

    // Get user's current monthly spending
    const monthlySpent = await getDatabase().getUserMonthlyCost(userId);

    if (monthlySpent >= monthlyLimit) {
      const errorMessage = `Monthly spending limit of $${monthlyLimit} has been reached. Current usage: $${monthlySpent.toFixed(2)}. Contact admin to increase limit.`;

      this.log(`💳 Spending limit reached for user ${userId}: $${monthlySpent.toFixed(2)} >= $${monthlyLimit}`);

      // Send error to frontend
      ws.send(JSON.stringify({
        type: 'error',
        message: errorMessage,
        code: 'SPENDING_LIMIT_REACHED'
      }));

      throw new Error(errorMessage);
    }

    // Log spending status for monitoring
    const percentUsed = ((monthlySpent / monthlyLimit) * 100).toFixed(1);
    this.log(`💳 Spending check passed for user ${userId}: $${monthlySpent.toFixed(2)}/$${monthlyLimit} (${percentUsed}%)`);
  }
}
