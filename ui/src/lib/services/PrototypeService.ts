import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { ModificationResult, ModificationProgress } from './types/service-types';

export interface PlanningSession {
  sessionId: string;
  originalPrompt: string;
  prototypeId?: string;
  conversationHistory: Array<{
    role: 'user' | 'assistant';
    message: string;
  }>;
}

export class PrototypeService {
  /**
   * Modify a prototype with streaming progress updates
   */
  async modify(
    prototypeId: string, 
    command: string,
    onProgress?: ModificationProgress
  ): Promise<ModificationResult> {
    if (!command.trim()) {
      return {
        success: false,
        error: {
          type: 'unknown',
          message: 'Command cannot be empty'
        },
        messages: []
      };
    }

    const messages: (string | StreamEvent)[] = [];
    let result: ModificationResult = {
      success: false,
      messages
    };

    // Message deduplication
    const seenMessages = new Set<string>();
    let isInCompilationFlow = false;
    // let lastCompilationError: unknown = null;

    try {
      await apiClient.modifyPrototype(prototypeId, command.trim(), async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Filter out repetitive technical messages during compilation
          const message = event.message;
          
          // Skip duplicate or overly technical messages
          if (message.includes('Starting Claude SDK') || 
              message.includes('Claude SDK completed') ||
              message.includes('Pre-compilation completed') ||
              message.includes('Progress updates in chat') ||
              seenMessages.has(message)) {
            return;
          }
          
          seenMessages.add(message);
          messages.push(message);
          onProgress?.(message);
        } 
        else if (event.type === 'error' && event.message) {
          const errorMessage = `Error: ${event.message}`;
          messages.push(errorMessage);
          onProgress?.(errorMessage);
        } 
        else if (event.type === 'compilation_working') {
          // New friendly compilation working state
          isInCompilationFlow = true;
          // lastCompilationError = event.technicalDetails;
          
          messages.push(event);
          if (event.message) {
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_fixing') {
          // Auto-fixing in progress
          if (isInCompilationFlow && event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_retry') {
          // Retry after fix
          if (isInCompilationFlow && event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_success') {
          // Compilation succeeded
          isInCompilationFlow = false;
          // lastCompilationError = null;
          
          messages.push(event);
          if (event.message) {
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_error') {
          // Handle legacy compilation errors (fallback)
          const errorMessage = `Build failed: ${event.technicalDetails?.message || 'Compilation error'}`;
          
          messages.push(errorMessage);
          onProgress?.(errorMessage);
          
          result = {
            success: false,
            error: {
              type: 'compilation',
              message: event.technicalDetails?.message || 'Compilation error',
              technicalDetails: event as unknown as Record<string, unknown>
            },
            messages: [...messages]
          };
        } 
        else if (event.type === 'complete') {
          // Backend has already compiled and saved to database before sending 'complete'
          // No delay or additional database calls needed
          isInCompilationFlow = false;
          result = {
            success: true,
            messages: [...messages]
          };
        } 
        else if (event.type === 'failed') {
          const errorMessage = `Failed to modify prototype: ${event.error || 'Unknown error'}`;
          messages.push(errorMessage);
          onProgress?.(errorMessage);
          
          result = {
            success: false,
            error: {
              type: 'unknown',
              message: event.error || 'Unknown error'
            },
            messages: [...messages]
          };
        }
      });
      
      return result;
    } catch (error) {
      console.error('Failed to modify prototype:', error);
      const errorMessage = `Error: ${error instanceof Error ? error.message : 'Failed to modify prototype'}`;
      messages.push(errorMessage);
      onProgress?.(errorMessage);
      
      return {
        success: false,
        error: {
          type: 'network',
          message: error instanceof Error ? error.message : 'Failed to modify prototype'
        },
        messages: [...messages]
      };
    }
  }

  /**
   * Send planning feedback to continue planning conversation
   */
  async sendPlanningResponse(
    planningSession: PlanningSession,
    message: string,
    onProgress?: ModificationProgress
  ): Promise<ModificationResult> {
    const messages: (string | StreamEvent)[] = [];
    let result: ModificationResult = {
      success: false,
      messages
    };

    try {
      await apiClient.sendPlanningResponse(
        planningSession.sessionId,
        planningSession.originalPrompt,
        planningSession.prototypeId,
        message,
        planningSession.conversationHistory,
        async (event: StreamEvent) => {
          if (event.type === 'output' && event.message) {
            messages.push(event);
            onProgress?.(event.message);
          } else if (event.type === 'complete') {
            result = {
              success: true,
              messages: [...messages]
            };
          } else if (event.type === 'failed') {
            const errorMessage = `Planning failed: ${event.error || 'Unknown error'}`;
            messages.push(errorMessage);
            onProgress?.(errorMessage);
            
            result = {
              success: false,
              error: {
                type: 'planning',
                message: event.error || 'Planning failed'
              },
              messages: [...messages]
            };
          }
        }
      );
      
      return result;
    } catch (error) {
      console.error('Failed to send planning response:', error);
      const errorMessage = `Error: ${error instanceof Error ? error.message : 'Planning communication failed'}`;
      messages.push(errorMessage);
      onProgress?.(errorMessage);
      
      return {
        success: false,
        error: {
          type: 'network',
          message: error instanceof Error ? error.message : 'Planning communication failed'
        },
        messages: [...messages]
      };
    }
  }

  /**
   * Reload prototype data
   */
  async reload(prototypeId: string) {
    try {
      return await apiClient.getPrototype(prototypeId);
    } catch (error) {
      console.error('Failed to reload prototype:', error);
      throw error;
    }
  }
}