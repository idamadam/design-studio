import { useState, useCallback, useRef, useMemo } from 'react';
import { PrototypeService } from '@/lib/services';
import { ModificationResult } from '@/lib/services/types/service-types';
import { ImageFile } from './useImageUpload';

interface UsePrototypeModificationResult {
  // State
  isModifying: boolean;
  messages: (string | object)[];
  command: string;
  lastModificationResult: ModificationResult | null;
  
  // Actions
  modify: (prototypeId: string, command: string, onComplete?: (result: ModificationResult) => void, images?: ImageFile[]) => Promise<void>;
  setCommand: (command: string) => void;
  clearMessages: () => void;
  
  // Refs for external components
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}

export function usePrototypeModification(): UsePrototypeModificationResult {
  const [isModifying, setIsModifying] = useState(false);
  const [messages, setMessages] = useState<(string | object)[]>([]);
  const [command, setCommand] = useState('');
  const [lastModificationResult, setLastModificationResult] = useState<ModificationResult | null>(null);
  
  // Refs that components need
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Service instance (memoized to prevent recreation on every render)
  const prototypeService = useMemo(() => new PrototypeService(), []);
  
  const modify = useCallback(async (
    prototypeId: string, 
    commandText: string,
    onComplete?: (result: ModificationResult) => void,
    images?: ImageFile[]
  ) => {
    if (!commandText.trim() || isModifying) {
      return;
    }
    
    setIsModifying(true);
    
    // Add user message first
    const userMessage = {
      type: 'user_command',
      command: commandText,
      timestamp: new Date().toISOString()
    };
    setMessages([userMessage]); // Start with user message
    
    // Clear command immediately after sending
    setCommand('');
    
    try {
      // Convert ImageFile to ServiceImageFile format
      const serviceImages = images?.map(img => ({
        id: img.id,
        filename: img.filename,
        data: img.data,
        size: img.size
      }));

      const result = await prototypeService.modify(
        prototypeId,
        commandText,
        (message: string) => {
          // Stream messages to UI in real-time
          setMessages(prev => [...prev, message]);
        },
        serviceImages
      );
      
      setLastModificationResult(result);
      
      // Call completion callback if provided
      onComplete?.(result);
      
    } catch (error) {
      console.error('Modification hook error:', error);
      const errorMessage = `❌ Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`;
      setMessages(prev => [...prev, errorMessage]);
      
      setLastModificationResult({
        success: false,
        error: {
          type: 'unknown',
          message: errorMessage
        },
        messages: [errorMessage]
      });
    } finally {
      setIsModifying(false);
    }
  }, [isModifying, prototypeService]);
  
  const clearMessages = useCallback(() => {
    setMessages([]);
    setLastModificationResult(null);
  }, []);
  
  return {
    // State
    isModifying,
    messages,
    command,
    lastModificationResult,
    
    // Actions
    modify,
    setCommand,
    clearMessages,
    
    // Refs
    textareaRef,
    messagesEndRef
  };
}