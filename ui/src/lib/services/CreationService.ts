import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { CreationResult, CreationProgress } from './types/service-types';

export class CreationService {
  /**
   * Create a new prototype with streaming progress updates
   */
  async create(
    idea: string,
    onProgress?: CreationProgress
  ): Promise<CreationResult> {
    if (!idea.trim()) {
      return {
        success: false,
        error: {
          type: 'unknown',
          message: 'Creation idea cannot be empty'
        },
        messages: []
      };
    }

    const messages: string[] = [];
    let result: CreationResult = {
      success: false,
      messages
    };

    try {
      await apiClient.createPrototype(idea.trim(), async (event: StreamEvent) => {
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
          // Handle compilation errors during creation - show in chat
          const errorMessage = `❌ Build failed: ${event.technicalDetails?.message || 'Compilation error'}`;
          const suggestionMessage = `🔧 I can try to fix this automatically. Should I attempt a fix?`;
          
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
        else if (event.type === 'complete' && event.id) {
          // Backend has already compiled and saved to database before sending 'complete'
          // Success - prototype created successfully
          result = {
            success: true,
            prototypeId: event.id,
            messages: [...messages]
          };
        }
        else if (event.type === 'failed') {
          const errorMessage = `❌ Failed to create prototype: ${event.error || 'Unknown error'}`;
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
      console.error('Failed to create prototype:', error);
      const errorMessage = `❌ Error: ${error instanceof Error ? error.message : 'Failed to create prototype'}`;
      messages.push(errorMessage);
      onProgress?.(errorMessage);
      
      return {
        success: false,
        error: {
          type: 'network',
          message: error instanceof Error ? error.message : 'Failed to create prototype'
        },
        messages: [...messages]
      };
    }
  }

  /**
   * Validate if creation idea is ready for processing
   */
  isValidIdea(idea: string): boolean {
    return idea?.trim().length > 0;
  }
}