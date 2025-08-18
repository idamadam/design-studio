import { WebSocket } from 'ws';

export class ClaudeStreamingService {
  // Per-operation message tracking to prevent duplicates
  private operationMessageState = new Map<string, {
    seenMessages: Set<string>;
    hasAutoFix: boolean;
    hasBuildError: boolean;
    hasCompilationWorking: boolean;
  }>();

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  private async getClaudeQuery() {
    // Use Function constructor to prevent TypeScript from transforming the import
    const importClaudeCode = new Function('return import("@anthropic-ai/claude-code")');
    const { query } = await importClaudeCode();
    return query;
  }

  /**
   * Initialize message tracking for a new operation
   */
  initializeOperationMessageState(operationId: string): void {
    this.operationMessageState.set(operationId, {
      seenMessages: new Set<string>(),
      hasAutoFix: false,
      hasBuildError: false,
      hasCompilationWorking: false
    });
  }

  /**
   * Clean up message tracking for completed operation
   */
  cleanupOperationMessageState(operationId: string): void {
    this.operationMessageState.delete(operationId);
  }

  /**
   * Intelligent message filtering with per-operation tracking
   * Prevents duplicate messages and reduces technical noise
   */
  private shouldStreamMessage(message: any, operationId: string): boolean {
    // Always stream important message types
    if (message.type === 'system' || message.type === 'result' || message.type === 'progress' || message.type === 'assistant') {
      return true;
    }

    const operationState = this.operationMessageState.get(operationId);
    if (!operationState) {
      // If no state found, create it and allow message
      this.initializeOperationMessageState(operationId);
      return this.shouldStreamMessage(message, operationId);
    }

    // Stream user-facing output messages with smart deduplication
    if (message.type === 'output') {
      const content = message.message || message.content || '';
      
      // Normalize content for duplicate detection
      const normalizedContent = content.toLowerCase().trim();
      
      // Check for exact duplicates first
      if (operationState.seenMessages.has(normalizedContent)) {
        return false;
      }
      
      // Filter repetitive patterns
      if (normalizedContent.includes('attempting to fix') && normalizedContent.includes('compilation')) {
        if (operationState.hasAutoFix) {
          return false;
        }
        operationState.hasAutoFix = true;
      }
      
      // Filter duplicate build failures (including similar messages)
      if (normalizedContent.includes('build failed') || normalizedContent.includes('could not resolve')) {
        if (operationState.hasBuildError) {
          return false;
        }
        operationState.hasBuildError = true;
      }
      
      // Filter duplicate compilation working messages
      if (normalizedContent.includes('compilation') && 
          (normalizedContent.includes('working') || normalizedContent.includes('fixing'))) {
        if (operationState.hasCompilationWorking) {
          return false;
        }
        operationState.hasCompilationWorking = true;
      }
      
      // Add to seen messages
      operationState.seenMessages.add(normalizedContent);
      return true;
    }

    // Allow tool usage but filter overly verbose ones
    if (message.type === 'tool_use' || message.type === 'tool_result') {
      // Allow important tool results, filter overly technical ones
      return true;
    }

    // Stream text and other message types
    if (message.type === 'text' || message.type === 'user') {
      return true;
    }

    // Default: allow unknown message types (safer than blocking)
    return true;
  }

  /**
   * Execute Claude SDK with consistent streaming, logging, and error handling
   * Abstracts the common pattern used across all Claude invocations
   */
  async executeClaudeWithStreaming(
    prompt: string,
    options: {
      cwd: string,
      permissionMode: string,
      allowedTools?: string[],
      model: string
    },
    ws: WebSocket,
    context: {
      abortController: AbortController,
      timeout?: NodeJS.Timeout,
      rawMessages: any[],
      logPrefix: string,
      operationId: string,
      sessionId?: string,
      resumeSession?: boolean
    }
  ): Promise<{
    success: boolean,
    inputTokens: number,
    outputTokens: number,
    model: string,
    sessionId: string | null,
    finalResponse: string,
    errorMessage?: string,
    errorType?: string
  }> {
    let success = false;
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    let sessionId: string | null = null;
    let finalResponse = '';
    let errorMessage = '';
    let errorType = '';

    try {
      const query = await this.getClaudeQuery();
      
      // Build query parameters with optional session resumption
      const queryParams: any = {
        prompt,
        abortController: context.abortController,
        options
      };

      // Add session ID for conversation resumption if provided
      if (context.sessionId && context.resumeSession) {
        queryParams.sessionId = context.sessionId;
      }
      
      for await (const message of query(queryParams)) {
        if (context.timeout) {
          clearTimeout(context.timeout);
        }
        
        this.log(`📤 Claude SDK message (${context.logPrefix}):`, message.type);
        
        // Capture all messages for run tracking
        context.rawMessages.push(message);
        
        // Extract session and model info from system message
        if (message.type === 'system' && message.subtype === 'init') {
          model = message.model;
          sessionId = message.session_id;
        }
        
        // Extract final usage and cost from result message
        if (message.type === 'result') {
          sessionId = message.session_id;
          if (message.subtype === 'success') {
            inputTokens = message.usage.input_tokens;
            outputTokens = message.usage.output_tokens;
            finalResponse = message.result;
            success = true;
          } else {
            // Handle error result
            success = false;
            errorMessage = `SDK Error: ${message.subtype || 'unknown'}`;
            errorType = message.subtype?.startsWith('error_') ? message.subtype.replace('error_', '') : 'unknown';
            inputTokens = message.usage?.input_tokens || 0;
            outputTokens = message.usage?.output_tokens || 0;
          }
        }
        
        // Smart message filtering - only send user-relevant messages
        const shouldStreamMessage = this.shouldStreamMessage(message, context.operationId);
        if (shouldStreamMessage) {
          const wsData = JSON.stringify(message);
          this.log(`🔌 [${context.logPrefix}] Sending to client: ${message.type}${message.subtype ? ':' + message.subtype : ''} (${wsData.length} chars)`);
          ws.send(wsData);
        } else {
          this.log(`🔌 [${context.logPrefix}] Filtered message:`, message.type, message.subtype || '');
        }
        
        // Break after result (success or failure)
        if (message.type === 'result') {
          break;
        }
      }
    } catch (error) {
      if (context.timeout) {
        clearTimeout(context.timeout);
      }
      
      success = false;
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else {
          errorMessage = error.message;
          errorType = 'api_error';
        }
      } else {
        errorMessage = 'Unknown error';
        errorType = 'unknown';
      }
      
      this.log(`❌ Claude SDK error (${context.logPrefix}):`, error);
    }

    return {
      success,
      inputTokens,
      outputTokens,
      model,
      sessionId,
      finalResponse,
      errorMessage,
      errorType
    };
  }
}