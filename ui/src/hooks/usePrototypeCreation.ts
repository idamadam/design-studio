import { useState, useCallback, useRef } from 'react';
import { CreationService } from '@/lib/services/CreationService';
import { ImageFile } from './useImageUpload';

const creationService = new CreationService();

export interface PrototypeCreationState {
  isCreating: boolean;
  messages: (string | object)[];
  error: {
    type: 'compilation' | 'runtime' | 'network' | 'unknown';
    message: string;
    technicalDetails?: Record<string, unknown>;
  } | null;
  prototypeId: string | null;
}

export function usePrototypeCreation() {
  const [isCreating, setIsCreating] = useState(false);
  const [messages, setMessages] = useState<(string | object)[]>([]);
  const [error, setError] = useState<PrototypeCreationState['error']>(null);
  const [prototypeId, setPrototypeId] = useState<string | null>(null);
  
  // Ref to prevent double creation starts
  const creationStartedRef = useRef(false);

  const createPrototype = useCallback(async (
    idea: string,
    theme: string = 'default',
    onComplete?: (result: { success: boolean; prototypeId?: string; error?: PrototypeCreationState['error'] }) => void,
    images?: ImageFile[]
  ) => {
    if (!idea || !creationService.isValidIdea(idea)) {
      const errorResult = {
        type: 'unknown' as const,
        message: 'No creation idea provided'
      };
      setError(errorResult);
      onComplete?.({ success: false, error: errorResult });
      return;
    }

    // Prevent double starts
    if (creationStartedRef.current) {
      return;
    }
    creationStartedRef.current = true;

    // Reset state
    setIsCreating(true);
    setError(null);
    setPrototypeId(null);
    
    // Add user message first (similar to modification flow)
    const userMessage = {
      type: 'user_command',
      command: idea.trim(),
      timestamp: new Date().toISOString()
    };
    setMessages([userMessage]);

    try {
      // Convert ImageFile to ServiceImageFile format
      const serviceImages = images?.map(img => ({
        id: img.id,
        filename: img.filename,
        data: img.data,
        size: img.size
      }));

      const result = await creationService.create(idea, theme, (message: string) => {
        // Stream progress updates to UI
        // Try to parse as JSON first to handle structured messages (like user commands)
        let parsedMessage: string | object = message;
        try {
          parsedMessage = JSON.parse(message);
        } catch {
          // Keep as string if not JSON
        }
        
        setMessages(prev => [...prev, parsedMessage]);
      }, serviceImages);

      if (result.success && result.prototypeId) {
        // Success - clear errors and store prototype ID
        setError(null);
        setPrototypeId(result.prototypeId);
        setIsCreating(false); // Clear creating state on success
        onComplete?.({ success: true, prototypeId: result.prototypeId });
      } else if (result.error) {
        // Handle various error types
        setError(result.error);
        setIsCreating(false);
        onComplete?.({ success: false, error: result.error });
      }
    } catch (error) {
      console.error('Creation hook error:', error);
      const errorResult = {
        type: 'network' as const,
        message: error instanceof Error ? error.message : 'Failed to create prototype'
      };
      setError(errorResult);
      setIsCreating(false);
      onComplete?.({ success: false, error: errorResult });
    } finally {
      creationStartedRef.current = false;
    }
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const resetCreation = useCallback(() => {
    setIsCreating(false);
    setMessages([]);
    setError(null);
    setPrototypeId(null);
    creationStartedRef.current = false;
  }, []);

  return {
    // State
    isCreating,
    messages,
    error,
    prototypeId,
    
    // Actions
    createPrototype,
    clearMessages,
    resetCreation
  };
}