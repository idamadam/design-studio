import { RefObject, useState, useEffect, useImperativeHandle, forwardRef, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
// import { Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import VersionMarker from '@/components/prototype-page/conversation/VersionMarker';
import { apiClient, ConversationVersion, VersionMetadata } from '@/lib/simple-api-client';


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
  // History mode props
  isInHistoryMode?: boolean;
  viewingVersionData?: VersionMetadata | null;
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
  onVersionSwitch,
  isInHistoryMode = false,
  viewingVersionData = null
}, ref) => {
  const [conversationHistory, setConversationHistory] = useState<ConversationVersion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [ariaAnnouncement, setAriaAnnouncement] = useState<string>('');
  
  // Refs for version markers to enable scrolling to specific versions
  const versionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  
  // Function to scroll to a specific version marker - Chrome-safe implementation
  const scrollToVersion = useCallback((versionId: string) => {
    const versionElement = versionRefs.current[versionId];
    if (versionElement) {
      // Find the scroll container
      const scrollContainer = versionElement.closest('[data-scroll-container]') || 
                             versionElement.closest('.overflow-y-auto');
      
      if (scrollContainer) {
        // Calculate position to center the element
        const containerRect = scrollContainer.getBoundingClientRect();
        const elementRect = versionElement.getBoundingClientRect();
        const relativeTop = elementRect.top - containerRect.top + scrollContainer.scrollTop;
        const targetScrollTop = relativeTop - (containerRect.height / 2) + (elementRect.height / 2);
        
        // Smooth scroll using scrollTo
        scrollContainer.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'smooth'
        });
      }
    }
  }, []);
  
  // Extract history loading logic into a reusable function
  const loadHistory = useCallback(async () => {
    if (!prototypeId) return;
    
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const historyData = await apiClient.getConversationHistory(prototypeId);
      setConversationHistory(historyData.versions);
      
      // Smart scrolling: 
      // - If in history mode and we have a viewing version, scroll to that version
      // - Otherwise, scroll to bottom if not in history mode
      if (historyData.versions.length > 0) {
        setTimeout(() => {
          if (isInHistoryMode && viewingVersionData) {
            scrollToVersion(viewingVersionData.id);
          } else if (!isInHistoryMode && messagesEndRef.current) {
            // Chrome-safe scroll to bottom
            const scrollContainer = messagesEndRef.current.closest('[data-scroll-container]') || 
                                   messagesEndRef.current.closest('.overflow-y-auto');
            if (scrollContainer) {
              scrollContainer.scrollTop = scrollContainer.scrollHeight;
            }
          }
        }, 100);
      }
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      setHistoryError('Failed to load conversation history');
    } finally {
      setHistoryLoading(false);
    }
  }, [prototypeId, messagesEndRef, isInHistoryMode, viewingVersionData, scrollToVersion]);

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

  // Simplified transition implementation
  const startTransition = useCallback(async (cleanup?: () => void, overridePrototypeId?: string) => {
    // Set announcement for screen readers
    setAriaAnnouncement('Processing complete, updating conversation history');
    
    // Load new history data and immediately update state
    const newHistory = await preloadHistory(overridePrototypeId);
    setConversationHistory(newHistory);
    
    // Smart scrolling: 
    // - If in history mode and we have a viewing version, scroll to that version
    // - Otherwise, scroll to bottom if not in history mode
    setTimeout(() => {
      if (isInHistoryMode && viewingVersionData) {
        scrollToVersion(viewingVersionData.id);
      } else if (!isInHistoryMode && messagesEndRef.current) {
        // Chrome-safe scroll to bottom
        const scrollContainer = messagesEndRef.current.closest('[data-scroll-container]') || 
                               messagesEndRef.current.closest('.overflow-y-auto');
        if (scrollContainer) {
          scrollContainer.scrollTop = scrollContainer.scrollHeight;
        }
      }
    }, 100);
    
    // Execute cleanup callback
    if (cleanup) {
      cleanup();
    }
    
    // Clear announcement after completion
    setTimeout(() => {
      setAriaAnnouncement('');
    }, 2000);
  }, [preloadHistory, messagesEndRef, isInHistoryMode, viewingVersionData, scrollToVersion]);

  // Expose refreshHistory and startTransition via ref
  useImperativeHandle(ref, () => ({
    refreshHistory: loadHistory,
    startTransition
  }), [loadHistory, startTransition]);

  // Load conversation history on mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);


  const handleClear = () => {
    handleCloseOutput();
  };

  const handleVersionSwitch = (versionId: string) => {
    if (onVersionSwitch) {
      onVersionSwitch(versionId);
    }
  };

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden px-2" data-scroll-container>
      {/* Subtle history mode indicator */}
      {isInHistoryMode && viewingVersionData && (
        <div className="mb-4 px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg shadow-sm">
          <div className="flex items-center text-sm text-gray-600">
            <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
            <span>Viewing Historical Version</span>
          </div>
        </div>
      )}
      
      <div className="space-y-4">
        {/* Clear button - only show when there are streaming messages and not active */}
        {!modifying && !creating && messages.length > 0 && !isCreating && (
          <div className="flex justify-end">
            <Button
              variant="ghost"  
              size="sm"
              onClick={handleClear}
              className="text-gray-500 hover:text-gray-700 hover:bg-gray-100 h-7 px-3 rounded-lg text-xs transition-colors duration-200"
            >
              Clear
            </Button>
          </div>
        )}
          {/* Loading state */}
          {historyLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="w-4 h-4 rounded-full border-2 border-gray-400 border-t-transparent animate-spin mr-3"></div>
              <span className="text-gray-600 text-sm">Loading conversation history...</span>
            </div>
          )}
          
          {/* Error state */}
          {historyError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {historyError}
            </div>
          )}
          
          {/* Conversation history - show when we have history and not actively streaming */}
          {!historyLoading && !modifying && !creating && conversationHistory.length > 0 && (
            <div>
              {conversationHistory.map((version) => {
                const isCurrentlyViewing = isInHistoryMode && viewingVersionData && version.id === viewingVersionData.id;
                return (
                  <div 
                    key={version.id}
                    ref={(el) => {
                      versionRefs.current[version.id] = el;
                    }}
                    className={isCurrentlyViewing ? "relative" : ""}
                  >
                    {/* Elegant left border indicator for currently viewing */}
                    {isCurrentlyViewing && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-full"></div>
                    )}
                    
                    <div className={isCurrentlyViewing ? "pl-4" : ""}>
                      <VersionMarker
                        versionNumber={version.version_number}
                        prompt={version.prompt}
                        finalResponse={version.final_response}
                        isCurrent={version.is_current}
                        hasFallback={!version.final_response}
                        onViewVersion={() => handleVersionSwitch(version.id)}
                        cost={version.cost}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Streaming messages */}
          {messages.length > 0 && (modifying || creating) && (
            <div className="space-y-3">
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
          
          {/* Loading indicator for current operations */}
          {(modifying || creating) && (
            <div className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-lg shadow-sm">
              <div className="w-4 h-4 rounded-full border-2 border-gray-400 border-t-transparent animate-spin"></div>
              <span className="text-gray-700 text-sm font-medium">
                {creating ? 'Building prototype...' : 'Applying modifications...'}
              </span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
          
          {/* ARIA live region for screen reader announcements */}
          <div 
            aria-live="polite" 
            aria-atomic="true"
            className="sr-only"
          >
            {ariaAnnouncement}
          </div>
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