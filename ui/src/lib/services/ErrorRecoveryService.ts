import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { ErrorRecoveryResult, ErrorRecoveryProgress } from './types/service-types';

export class ErrorRecoveryService {
  /**
   * Attempt to fix compilation or runtime errors automatically
   */
  async fixError(
    prototypeId: string,
    error: Record<string, unknown>,
    errorType: 'compilation' | 'runtime',
    onProgress?: ErrorRecoveryProgress
  ): Promise<ErrorRecoveryResult> {
    if (!error || !prototypeId) {
      return {
        success: false,
        error: {
          message: 'Invalid error data or prototype ID',
          canRetry: false
        },
        messages: []
      };
    }

    const messages: (string | StreamEvent)[] = [];
    let result: ErrorRecoveryResult = {
      success: false,
      messages
    };

    // Initial progress message  
    const initialMessage = `Analyzing ${errorType} error and applying fix...`;
    messages.push(initialMessage);
    onProgress?.(initialMessage);

    // Message deduplication for error recovery
    const seenMessages = new Set<string>();

    try {
      await apiClient.retryWithError(prototypeId, error, async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Filter out technical noise during error recovery
          const message = event.message;
          
          if (message.includes('Starting Claude SDK') || 
              message.includes('Claude SDK completed') ||
              seenMessages.has(message)) {
            return;
          }
          
          seenMessages.add(message);
          messages.push(message);
          onProgress?.(message);
        }
        else if (event.type === 'compilation_working') {
          // Friendly working state during auto-recovery
          if (event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_fixing') {
          // Auto-fixing in progress
          if (event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_success') {
          // Compilation succeeded after fix
          if (event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'complete') {
          // Success - error has been fixed
          // Backend has already compiled and saved to database before sending 'complete'
          const successMessage = 'Error resolved successfully.';
          messages.push(successMessage);
          onProgress?.(successMessage);
          
          result = {
            success: true,
            messages: [...messages]
          };
        } 
        else if (event.type === 'error' || event.type === 'failed') {
          const errorMessage = `Unable to resolve automatically: ${event.message || event.error || 'Please try describing the change differently.'}`;
          messages.push(errorMessage);
          onProgress?.(errorMessage);
          
          result = {
            success: false,
            error: {
              message: event.message || event.error || 'Auto-fix failed',
              canRetry: true
            },
            messages: [...messages]
          };
        }
      });
      
      return result;
    } catch (error) {
      console.error('Failed to fix error:', error);
      const errorMessage = 'Fix attempt failed. Please try again.';
      messages.push(errorMessage);
      onProgress?.(errorMessage);
      
      return {
        success: false,
        error: {
          message: errorMessage,
          canRetry: true
        },
        messages: [...messages]
      };
    }
  }

  /**
   * Check if an error can be automatically fixed
   */
  canFixError(error: Record<string, unknown>, errorType: 'compilation' | 'runtime'): boolean {
    // Basic validation - can be enhanced with more sophisticated logic
    return error && typeof error === 'object' && errorType in ['compilation', 'runtime'];
  }
}