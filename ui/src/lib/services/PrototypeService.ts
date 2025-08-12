import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { ModificationResult, ModificationProgress } from './types/service-types';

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

    const messages: string[] = [];
    let result: ModificationResult = {
      success: false,
      messages
    };

    try {
      await apiClient.modifyPrototype(prototypeId, command.trim(), async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Collect messages for return value
          messages.push(event.message);
          // Stream progress to UI if callback provided
          onProgress?.(event.message);
        } 
        else if (event.type === 'error' && event.message) {
          const errorMessage = `ERROR: ${event.message}`;
          messages.push(errorMessage);
          onProgress?.(errorMessage);
        } 
        else if (event.type === 'compilation_error') {
          // Handle compilation errors
          const errorMessage = `❌ Build failed: ${event.technicalDetails?.message || 'Compilation error'}`;
          const suggestionMessage = `🔧 I can try to fix this automatically. Would you like me to attempt a fix?`;
          
          messages.push(errorMessage, suggestionMessage);
          onProgress?.(errorMessage);
          onProgress?.(suggestionMessage);
          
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
          } catch (error) {
            console.error('Failed to reload prototype after modification:', error);
            result = {
              success: false,
              error: {
                type: 'unknown',
                message: 'Modification succeeded but failed to reload prototype data'
              },
              messages: [...messages]
            };
          }
        } 
        else if (event.type === 'failed') {
          const errorMessage = `❌ Failed to modify prototype: ${event.error || 'Unknown error'}`;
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
      const errorMessage = `❌ Error: ${error instanceof Error ? error.message : 'Failed to modify prototype'}`;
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