import { useState, useCallback, useRef, useMemo } from 'react';
import { PrototypeService, PlanningSession } from '@/lib/services';
import { ModificationResult } from '@/lib/services/types/service-types';

interface UsePrototypeModificationResult {
  // State
  isModifying: boolean;
  messages: (string | object)[];
  command: string;
  lastModificationResult: ModificationResult | null;
  
  // Planning state
  planningSession: PlanningSession | null;
  isInPlanningMode: boolean;
  
  // Actions
  modify: (prototypeId: string, command: string, onComplete?: (result: ModificationResult) => void) => Promise<void>;
  sendPlanningResponse: (message: string, onComplete?: (result: ModificationResult) => void) => Promise<void>;
  setCommand: (command: string) => void;
  clearMessages: () => void;
  clearPlanningSession: () => void;
  
  // Refs for external components
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}

export function usePrototypeModification(): UsePrototypeModificationResult {
  const [isModifying, setIsModifying] = useState(false);
  const [messages, setMessages] = useState<(string | object)[]>([]);
  const [command, setCommand] = useState('');
  const [lastModificationResult, setLastModificationResult] = useState<ModificationResult | null>(null);
  
  // Planning state
  const [planningSession, setPlanningSession] = useState<PlanningSession | null>(null);
  const isInPlanningMode = planningSession !== null;
  
  // Refs that components need
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Service instance (memoized to prevent recreation on every render)
  const prototypeService = useMemo(() => new PrototypeService(), []);
  
  const modify = useCallback(async (
    prototypeId: string, 
    commandText: string,
    onComplete?: (result: ModificationResult) => void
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
      const result = await prototypeService.modify(
        prototypeId,
        commandText,
        (message: string | object) => {
          // Handle different message types
          if (typeof message === 'object' && message !== null && 'type' in message) {
            const event = message as { type: string; sessionId?: string; originalPrompt?: string; prototypeId?: string };
            if (event.type === 'planning_started' && event.sessionId) {
              // Enter planning mode
              setPlanningSession({
                sessionId: event.sessionId,
                originalPrompt: event.originalPrompt || commandText,
                prototypeId: event.prototypeId,
                conversationHistory: [
                  {
                    role: 'user',
                    message: event.originalPrompt || commandText
                  }
                ]
              });
              // Enable input for planning responses
              setIsModifying(false);
            }
          }
          
          // Stream messages to UI in real-time
          setMessages(prev => [...prev, message]);
          
          // Update planning conversation history for assistant messages
          if (typeof message === 'object' && message !== null && 'type' in message) {
            const event = message as { type: string; message?: { content: { type: string; text: string }[] } };
            if (event.type === 'assistant' && event.message?.content) {
              const content = Array.isArray(event.message.content) ? event.message.content : [event.message.content];
              const textContent = content.find((item: { type: string; text: string }) => item.type === 'text')?.text;
              if (textContent) {
                setPlanningSession(prev => prev ? {
                  ...prev,
                  conversationHistory: [
                    ...prev.conversationHistory,
                    { role: 'assistant', message: textContent }
                  ]
                } : prev);
              }
            }
          }
        }
      );
      
      setLastModificationResult(result);
      
      // Call completion callback if provided
      onComplete?.(result);
      
    } catch (error) {
      console.error('Modification hook error:', error);
      const errorMessage = `❌ Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`;
      setMessages(prev => [...prev, errorMessage]);
      
      // Clear planning session on error
      setPlanningSession(null);
      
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
  
  const sendPlanningResponse = useCallback(async (
    message: string,
    onComplete?: (result: ModificationResult) => void
  ) => {
    if (!planningSession || !message.trim()) {
      return;
    }
    
    setIsModifying(true);
    
    // Add user message to conversation history
    const updatedSession = {
      ...planningSession,
      conversationHistory: [
        ...planningSession.conversationHistory,
        { role: 'user' as const, message }
      ]
    };
    setPlanningSession(updatedSession);
    
    // Add user message first
    const userMessage = {
      type: 'user_planning_response',
      message,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMessage]);
    
    // Clear command
    setCommand('');
    
    try {
      const result = await prototypeService.sendPlanningResponse(
        updatedSession,
        message,
        (responseMessage: string | object) => {
          // Handle different message types  
          if (typeof responseMessage === 'object' && responseMessage !== null && 'type' in responseMessage) {
            const event = responseMessage as { type: string };
            if (event.type === 'complete') {
              // Plan approved and execution started - clear planning session
              setPlanningSession(null);
            }
          }
          
          // Stream messages to UI in real-time
          setMessages(prev => [...prev, responseMessage]);
        }
      );
      
      setLastModificationResult(result);
      onComplete?.(result);
      
    } catch (error) {
      console.error('Planning response hook error:', error);
      const errorMessage = `❌ Planning error: ${error instanceof Error ? error.message : 'Unknown error'}`;
      setMessages(prev => [...prev, errorMessage]);
      
      // Clear planning session on error to allow fallback to regular modification
      setPlanningSession(null);
      
      setLastModificationResult({
        success: false,
        error: {
          type: 'planning',
          message: errorMessage
        },
        messages: [errorMessage]
      });
    } finally {
      setIsModifying(false);
    }
  }, [planningSession, prototypeService]);
  
  const clearMessages = useCallback(() => {
    setMessages([]);
    setLastModificationResult(null);
  }, []);
  
  const clearPlanningSession = useCallback(() => {
    setPlanningSession(null);
  }, []);
  
  return {
    // State
    isModifying,
    messages,
    command,
    lastModificationResult,
    
    // Planning state
    planningSession,
    isInPlanningMode,
    
    // Actions
    modify,
    sendPlanningResponse,
    setCommand,
    clearMessages,
    clearPlanningSession,
    
    // Refs
    textareaRef,
    messagesEndRef
  };
}