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

    const messages: string[] = [];
    let result: ErrorRecoveryResult = {
      success: false,
      messages
    };

    // Initial progress message
    const initialMessage = `🔧 Attempting to fix the ${errorType} error...`;
    messages.push(initialMessage);
    onProgress?.(initialMessage);

    try {
      await apiClient.retryWithError(prototypeId, error, async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Stream all output to UI
          messages.push(event.message);
          onProgress?.(event.message);
        } 
        else if (event.type === 'complete') {
          // Success - error has been fixed
          const successMessage = '✅ Fixed! Your prototype should work now.';
          messages.push(successMessage);
          onProgress?.(successMessage);
          
          try {
            // Small delay to ensure database transaction is committed
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Reload the prototype to get fresh data
            const updatedPrototype = await apiClient.getPrototype(prototypeId);
            
            result = {
              success: true,
              updatedPrototype,
              messages: [...messages]
            };
          } catch (reloadError) {
            console.error('Failed to reload prototype after fix:', reloadError);
            const errorMessage = 'Fix succeeded but failed to reload prototype data';
            messages.push(`⚠️ ${errorMessage}`);
            onProgress?.(`⚠️ ${errorMessage}`);
            
            result = {
              success: false,
              error: {
                message: errorMessage,
                canRetry: true
              },
              messages: [...messages]
            };
          }
        } 
        else if (event.type === 'error' || event.type === 'failed') {
          const errorMessage = `❌ Unable to auto-fix: ${event.message || event.error || 'Please try describing the change differently.'}`;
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
      messages.push(`❌ ${errorMessage}`);
      onProgress?.(`❌ ${errorMessage}`);
      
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