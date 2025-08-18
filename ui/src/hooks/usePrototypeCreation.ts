import { useState, useCallback, useRef } from 'react';
import { CreationService } from '@/lib/services/CreationService';
import { PlanningSession } from '@/lib/services/PrototypeService';

const creationService = new CreationService();

export interface PrototypeCreationState {
  isCreating: boolean;
  messages: (string | object)[];
  error: {
    type: 'compilation' | 'runtime' | 'network' | 'planning' | 'unknown';
    message: string;
    technicalDetails?: Record<string, unknown>;
  } | null;
  prototypeId: string | null;
  // Planning state
  planningSession: PlanningSession | null;
  isInPlanningMode: boolean;
}

export function usePrototypeCreation() {
  const [isCreating, setIsCreating] = useState(false);
  const [messages, setMessages] = useState<(string | object)[]>([]);
  const [error, setError] = useState<PrototypeCreationState['error']>(null);
  const [prototypeId, setPrototypeId] = useState<string | null>(null);
  
  // Planning state
  const [planningSession, setPlanningSession] = useState<PlanningSession | null>(null);
  const isInPlanningMode = planningSession !== null;
  
  // Ref to prevent double creation starts
  const creationStartedRef = useRef(false);

  const createPrototype = useCallback(async (
    idea: string,
    onComplete?: (result: { success: boolean; prototypeId?: string; error?: PrototypeCreationState['error'] }) => void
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
      const result = await creationService.create(idea, (message: string | object) => {
        // Handle different message types
        if (typeof message === 'object' && message !== null && 'type' in message) {
          const event = message as { type: string; sessionId?: string; originalPrompt?: string };
          if (event.type === 'planning_started' && event.sessionId) {
            // Enter planning mode
            setPlanningSession({
              sessionId: event.sessionId,
              originalPrompt: event.originalPrompt || idea,
              conversationHistory: [
                {
                  role: 'user',
                  message: event.originalPrompt || idea
                }
              ]
            });
            // Enable input for planning responses
            setIsCreating(false);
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
      });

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

  const sendPlanningResponse = useCallback(async (
    message: string,
    onComplete?: (result: { success: boolean; prototypeId?: string; error?: PrototypeCreationState['error'] }) => void
  ) => {
    if (!planningSession || !message.trim()) {
      return;
    }
    
    setIsCreating(true);
    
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
    
    try {
      // Import PrototypeService for planning response
      const { PrototypeService } = await import('@/lib/services/PrototypeService');
      const prototypeService = new PrototypeService();
      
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
      
      if (result.success) {
        // Plan approved and execution completed
        setPlanningSession(null);
        setError(null);
        // Note: For creation, we don't have prototypeId from planning response
        // It will be provided when the actual creation completes
        onComplete?.({ success: true });
      } else if (result.error) {
        setError(result.error);
        onComplete?.({ success: false, error: result.error });
      }
      
    } catch (error) {
      console.error('Planning response hook error:', error);
      const errorResult = {
        type: 'planning' as const,
        message: error instanceof Error ? error.message : 'Planning response failed'
      };
      setError(errorResult);
      
      // Clear planning session on error to allow fallback
      setPlanningSession(null);
      
      onComplete?.({ success: false, error: errorResult });
    } finally {
      setIsCreating(false);
    }
  }, [planningSession]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const clearPlanningSession = useCallback(() => {
    setPlanningSession(null);
  }, []);

  const resetCreation = useCallback(() => {
    setIsCreating(false);
    setMessages([]);
    setError(null);
    setPrototypeId(null);
    setPlanningSession(null);
    creationStartedRef.current = false;
  }, []);

  return {
    // State
    isCreating,
    messages,
    error,
    prototypeId,
    
    // Planning state
    planningSession,
    isInPlanningMode,
    
    // Actions
    createPrototype,
    sendPlanningResponse,
    clearMessages,
    clearPlanningSession,
    resetCreation
  };
}