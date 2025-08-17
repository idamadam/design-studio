import { RefObject, useState, useEffect, useImperativeHandle, forwardRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
// import { Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import TodoList from '@/components/TodoList';
import { useTodoContext } from '@/contexts/TodoContext';
import VersionMarker from '@/components/prototype-page/conversation/VersionMarker';
import { apiClient, ConversationVersion } from '@/lib/simple-api-client';

export interface OutputPanelRef {
  refreshHistory: () => Promise<void>;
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

  // Expose refreshHistory via ref
  useImperativeHandle(ref, () => ({
    refreshHistory: loadHistory
  }), [loadHistory]);

  // Load conversation history on mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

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
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-32">
      {/* Clear button - only show when there are messages and not active */}
      {!modifying && !creating && messages.length > 0 && !isCreating && (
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
          
          {/* Conversation history */}
          {!historyLoading && conversationHistory.map((version) => (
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
          
          {/* Current streaming messages */}
          {messages.length > 0 && (
            <div className="space-y-3">
              {messages.map((message, index) => (
                <div key={index}>
                  <MessageRenderer rawMessage={message} isLastMessage={index === messages.length - 1 && !modifying && !creating} />
                </div>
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
        <div className="flex-shrink-0 px-2 pt-4 pb-2 animate-in slide-in-from-bottom duration-500 ease-out">
          <TodoList todos={todos} />
        </div>
      )}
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