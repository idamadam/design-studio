import { apiClient, StreamEvent } from '@/lib/simple-api-client';
import { CreationResult, CreationProgress, ServiceImageFile } from './types/service-types';

export class CreationService {
  /**
   * Create a new prototype with streaming progress updates
   */
  async create(
    idea: string,
    theme: string = 'default',
    onProgress?: CreationProgress,
    images?: ServiceImageFile[]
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

    const messages: (string | StreamEvent)[] = [];
    let result: CreationResult = {
      success: false,
      messages
    };

    // Message deduplication
    const seenMessages = new Set<string>();
    let isInCompilationFlow = false;

    try {
      // Convert ServiceImageFile to API format
      const apiImages = images?.map(img => ({
        filename: img.filename,
        data: img.data
      }));

      await apiClient.createPrototype(idea.trim(), async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Filter out repetitive technical messages during creation
          const message = event.message;
          
          // Skip technical noise and duplicates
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
          // New friendly compilation working state during creation
          isInCompilationFlow = true;
          
          messages.push(event);
          if (event.message) {
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_fixing') {
          // Auto-fixing during creation
          if (isInCompilationFlow && event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_retry') {
          // Retry after fix during creation
          if (isInCompilationFlow && event.message) {
            messages.push(event);
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_success') {
          // Compilation succeeded during creation
          isInCompilationFlow = false;
          
          messages.push(event);
          if (event.message) {
            onProgress?.(event.message);
          }
        }
        else if (event.type === 'compilation_error') {
          // Handle legacy compilation errors during creation (fallback)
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
        else if (event.type === 'complete' && event.id) {
          // Backend has already compiled and saved to database before sending 'complete'
          // Success - prototype created successfully
          isInCompilationFlow = false;
          result = {
            success: true,
            prototypeId: event.id,
            messages: [...messages]
          };
        }
        else if (event.type === 'failed') {
          const errorMessage = `Failed to create prototype: ${event.error || 'Unknown error'}`;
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
      }, theme, apiImages);
      
      return result;
    } catch (error) {
      console.error('Failed to create prototype:', error);
      const errorMessage = `Error: ${error instanceof Error ? error.message : 'Failed to create prototype'}`;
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