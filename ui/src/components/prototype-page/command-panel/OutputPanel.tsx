import { RefObject, useState, useEffect, useImperativeHandle, forwardRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
// import { Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import TodoList from '@/components/TodoList';
import { useTodoContext } from '@/contexts/TodoContext';
import VersionMarker from '@/components/prototype-page/conversation/VersionMarker';
import { apiClient, ConversationVersion } from '@/lib/simple-api-client';
import { cn } from '@/lib/utils';

export type TransitionState = 'streaming' | 'preparing' | 'transforming' | 'complete';

export interface OutputPanelRef {
  refreshHistory: () => Promise<void>;
  startTransition: (cleanup?: () => void, overridePrototypeId?: string) => Promise<void>;
}

interface OutputPanelProps {
  messages: (string | object)[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
  handleCloseOutput: () => void;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  prototypeId: string | null;
  onVersionSwitch?: (versionId: string) => void;
}

// Internal component that uses the TodoContext
const OutputPanelContent = forwardRef<OutputPanelRef, OutputPanelProps>(({
  messages,
  modifying,
  creating,
  isCreating,
  handleCloseOutput,
  messagesEndRef,
  prototypeId,
  onVersionSwitch
}, ref) => {
  const { hasTodos, todos, clearTodos } = useTodoContext();
  const [conversationHistory, setConversationHistory] = useState<ConversationVersion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [transitionState, setTransitionState] = useState<TransitionState>('complete');
  const [ariaAnnouncement, setAriaAnnouncement] = useState<string>('');
  
  // Check user's motion preference for accessibility
  const prefersReducedMotion = useCallback(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Extract history loading logic into a reusable function
  const loadHistory = useCallback(async () => {
    if (!prototypeId) return;
    
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const historyData = await apiClient.getConversationHistory(prototypeId);
      setConversationHistory(historyData.versions);
      
      // Auto-scroll to bottom after history loads
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      setHistoryError('Failed to load conversation history');
    } finally {
      setHistoryLoading(false);
    }
  }, [prototypeId, messagesEndRef]);

  // Utility function for staged delays
  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  // Preload history data without updating UI (for smooth transitions)
  const preloadHistory = useCallback(async (overrideId?: string) => {
    const targetId = overrideId || prototypeId;
    if (!targetId) return [];
    
    try {
      const historyData = await apiClient.getConversationHistory(targetId);
      return historyData.versions;
    } catch (error) {
      console.error('Failed to preload conversation history:', error);
      return [];
    }
  }, [prototypeId]);

  // Staged transition implementation
  const startTransition = useCallback(async (cleanup?: () => void, overridePrototypeId?: string) => {
    const reducedMotion = prefersReducedMotion();
    
    if (reducedMotion) {
      // Skip animations for users who prefer reduced motion
      setAriaAnnouncement('Processing complete, updating conversation history');
      setTransitionState('transforming');
      const newHistory = await preloadHistory(overridePrototypeId);
      setTransitionState('complete');
      setConversationHistory(newHistory);
      
      // Execute cleanup callback immediately
      if (cleanup) {
        cleanup();
      }
      
      // Clear announcement after a brief delay
      setTimeout(() => {
        setAriaAnnouncement('');
      }, 2000);
      
      return;
    }
    
    // Full animation sequence for users who don't mind motion
    // Stage 1: Preparation (0-300ms)
    setAriaAnnouncement('Preparing to update conversation history');
    setTransitionState('preparing');
    await sleep(300);
    
    // Stage 2: Content Bridge (300-800ms) 
    setAriaAnnouncement('Processing complete, transitioning to final view');
    setTransitionState('transforming');
    // Preload history data during this stage
    const newHistory = await preloadHistory(overridePrototypeId);
    await sleep(500);
    
    // Stage 3: Completion (800-1000ms)
    setTransitionState('complete');
    setConversationHistory(newHistory);
    
    // Execute cleanup callback during completion stage
    if (cleanup) {
      cleanup();
    }
    
    // Clear announcement after completion
    setTimeout(() => {
      setAriaAnnouncement('');
    }, 1000);
  }, [preloadHistory, messagesEndRef, prefersReducedMotion]);

  // Expose refreshHistory and startTransition via ref
  useImperativeHandle(ref, () => ({
    refreshHistory: loadHistory,
    startTransition
  }), [loadHistory, startTransition]);

  // Load conversation history on mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Reset transition state when new operations begin
  useEffect(() => {
    if (modifying || creating) {
      setTransitionState('streaming');
    }
  }, [modifying, creating]);

  // Reset transition state when new streaming begins (only if messages exist AND we're in an operation)
  useEffect(() => {
    if (messages.length > 0 && (modifying || creating) && transitionState !== 'streaming') {
      setTransitionState('streaming');
    }
  }, [messages.length, modifying, creating, transitionState]);

  const handleClear = () => {
    clearTodos();
    handleCloseOutput();
  };

  const handleVersionSwitch = (versionId: string) => {
    if (onVersionSwitch) {
      onVersionSwitch(versionId);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-24">
      {/* Clear button - only show when there are streaming messages and not active */}
      {!modifying && !creating && messages.length > 0 && !isCreating && transitionState !== 'complete' && (
        <div className="flex justify-end mb-3 flex-shrink-0">
          <Button
            variant="ghost"  
            size="sm"
            onClick={handleClear}
            className="text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 h-7 px-3 rounded text-xs"
          >
            Clear
          </Button>
        </div>
      )}
      
      {/* Messages area - conversation history + current messages */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 px-2">
        <div className="space-y-4">
          {/* Loading state */}
          {historyLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="w-4 h-4 rounded-full border-2 border-neutral-400 border-t-transparent animate-spin mr-3"></div>
              <span className="text-neutral-600 text-sm">Loading conversation history...</span>
            </div>
          )}
          
          {/* Error state */}
          {historyError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {historyError}
            </div>
          )}
          
          {/* Conversation history - show when we have history and not actively streaming */}
          {!historyLoading && transitionState === 'complete' && conversationHistory.length > 0 && (
            <div>
              {conversationHistory.map((version) => (
                <VersionMarker
                  key={version.id}
                  versionNumber={version.version_number}
                  prompt={version.prompt}
                  finalResponse={version.final_response}
                  isCurrent={version.is_current}
                  hasFallback={!version.final_response}
                  onViewVersion={() => handleVersionSwitch(version.id)}
                />
              ))}
            </div>
          )}
          
          {/* Streaming messages with transition animations */}
          {messages.length > 0 && transitionState !== 'complete' && (
            <div className={cn(
              "space-y-3 transition-all ease-out motion-reduce:transition-none",
              "duration-500 motion-reduce:duration-0",
              transitionState === 'preparing' && "opacity-70",
              transitionState === 'transforming' && "opacity-40 translate-y-[-8px] motion-reduce:translate-y-0"
            )}>
              {messages.map((message, index) => {
                // Apply shimmer to the last few messages during active operations for better visibility
                const isRecentMessage = index >= messages.length - 3; // Last 3 messages
                const showShimmer = isRecentMessage && (modifying || creating);
                
                return (
                  <div key={index}>
                    <MessageRenderer 
                      rawMessage={message} 
                      isLastMessage={index === messages.length - 1 && !modifying && !creating}
                      isLastToolCall={showShimmer}
                    />
                  </div>
                );
              })}
            </div>
          )}
          
          {/* VersionMarker with entrance animation during transformation */}
          {(transitionState === 'transforming') && conversationHistory.length > 0 && (
            <div className={cn(
              "transition-all ease-out motion-reduce:transition-none",
              "duration-500 motion-reduce:duration-0 opacity-60 translate-y-2",
              "motion-reduce:opacity-100 motion-reduce:translate-y-0"
            )}>
              {conversationHistory.map((version) => (
                <VersionMarker
                  key={version.id}
                  versionNumber={version.version_number}
                  prompt={version.prompt}
                  finalResponse={version.final_response}
                  isCurrent={version.is_current}
                  hasFallback={!version.final_response}
                  onViewVersion={() => handleVersionSwitch(version.id)}
                />
              ))}
            </div>
          )}
          
          {/* Loading indicator for current operations */}
          {(modifying || creating) && (
            <div className="flex items-center gap-3 p-3 bg-white border border-neutral-200 rounded-lg shadow-sm">
              <div className="w-4 h-4 rounded-full border-2 border-neutral-400 border-t-transparent animate-spin"></div>
              <span className="text-neutral-700 text-sm font-medium">
                {creating ? 'Building prototype...' : 'Applying modifications...'}
              </span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Conditional TodoList - positioned at bottom of messages */}
      {hasTodos && (
        <div className="flex-shrink-0 px-2 pt-4 pb-1 animate-in slide-in-from-bottom duration-500 ease-out">
          <TodoList todos={todos} />
        </div>
      )}
      
      {/* ARIA live region for screen reader announcements */}
      <div 
        aria-live="polite" 
        aria-atomic="true"
        className="sr-only"
      >
        {ariaAnnouncement}
      </div>
    </div>
  );
});

OutputPanelContent.displayName = 'OutputPanelContent';

// Main component - now uses TodoProvider from parent
const OutputPanel = forwardRef<OutputPanelRef, OutputPanelProps>((props, ref) => {
  return <OutputPanelContent ref={ref} {...props} />;
});

OutputPanel.displayName = 'OutputPanel';

export default OutputPanel;