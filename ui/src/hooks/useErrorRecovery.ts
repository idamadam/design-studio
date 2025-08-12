import { useState, useCallback, useMemo } from 'react';
import { ErrorRecoveryService } from '@/lib/services';
import { ErrorRecoveryResult } from '@/lib/services/types/service-types';

interface UseErrorRecoveryResult {
  // State
  isRecovering: boolean;
  recoveryMessages: string[];
  lastRecoveryResult: ErrorRecoveryResult | null;
  
  // Actions
  attemptFix: (
    prototypeId: string,
    error: Record<string, unknown>,
    errorType: 'compilation' | 'runtime',
    onComplete?: (result: ErrorRecoveryResult) => void
  ) => Promise<void>;
  canFix: (error: Record<string, unknown>, errorType: 'compilation' | 'runtime') => boolean;
  clearRecoveryMessages: () => void;
}

export function useErrorRecovery(): UseErrorRecoveryResult {
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryMessages, setRecoveryMessages] = useState<string[]>([]);
  const [lastRecoveryResult, setLastRecoveryResult] = useState<ErrorRecoveryResult | null>(null);
  
  // Service instance (memoized to prevent recreation on every render)
  const errorRecoveryService = useMemo(() => new ErrorRecoveryService(), []);
  
  const attemptFix = useCallback(async (
    prototypeId: string,
    error: Record<string, unknown>,
    errorType: 'compilation' | 'runtime',
    onComplete?: (result: ErrorRecoveryResult) => void
  ) => {
    if (!error || !prototypeId || isRecovering) {
      return;
    }
    
    setIsRecovering(true);
    setRecoveryMessages([]); // Clear previous messages
    
    try {
      const result = await errorRecoveryService.fixError(
        prototypeId,
        error,
        errorType,
        (message: string) => {
          // Stream messages to UI in real-time
          setRecoveryMessages(prev => [...prev, message]);
        }
      );
      
      setLastRecoveryResult(result);
      
      // Call completion callback if provided
      onComplete?.(result);
      
    } catch (error) {
      console.error('Error recovery hook error:', error);
      const errorMessage = `❌ Recovery failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      setRecoveryMessages(prev => [...prev, errorMessage]);
      
      setLastRecoveryResult({
        success: false,
        error: {
          message: errorMessage,
          canRetry: false
        },
        messages: [errorMessage]
      });
    } finally {
      setIsRecovering(false);
    }
  }, [isRecovering, errorRecoveryService]);
  
  const canFix = useCallback((
    error: Record<string, unknown>,
    errorType: 'compilation' | 'runtime'
  ): boolean => {
    return errorRecoveryService.canFixError(error, errorType);
  }, [errorRecoveryService]);
  
  const clearRecoveryMessages = useCallback(() => {
    setRecoveryMessages([]);
    setLastRecoveryResult(null);
  }, []);
  
  return {
    // State
    isRecovering,
    recoveryMessages,
    lastRecoveryResult,
    
    // Actions
    attemptFix,
    canFix,
    clearRecoveryMessages
  };
}