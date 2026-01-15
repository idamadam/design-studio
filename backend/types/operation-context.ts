import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { WebSocket } from 'ws';

/**
 * State tracking for a single prototype operation (create/modify)
 */
export interface OperationState {
  runId: string;
  operation: 'create' | 'modify';
  prototypeId: string;
  versionId: string | null;
  parentVersionId: string | null;
  prompt: string;
  systemPrompt: string;
  startTime: number;
  tempDir: string;
  
  // Claude execution state
  finalResponse: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
  rawMessages: SDKMessage[];
  
  // User context
  userId?: string | null;
  sessionId?: string | null;
  theme?: string;
  
  // Operation results
  success: boolean;
  errorMessage?: string;
  errorType?: string;
  compilationStartTime?: number;
  context?: any; // ContextData from context manager
}

/**
 * Context for compilation with auto-recovery
 */
export interface CompilationContext {
  originalPrompt: string;
  systemPrompt: string;
  tempDir: string;
  abortController: AbortController;
  rawMessages: SDKMessage[];
  operationId: string;
  ws: WebSocket;
}

/**
 * Result from prototype operation execution
 */
export interface OperationResult {
  success: boolean;
  finalResponse?: string;
  generatedCode?: string;
  compilationDuration?: number;
  allFiles?: Record<string, string>;
  compiled?: { js: string; css: string };
  errorMessage?: string;
  errorType?: string;
}