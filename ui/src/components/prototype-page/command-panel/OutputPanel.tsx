import { RefObject } from 'react';
import { Button } from '@/components/ui/button';
// import { Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import TodoList from '@/components/TodoList';
import { TodoProvider, useTodoContext } from '@/contexts/TodoContext';

interface OutputPanelProps {
  messages: (string | object)[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
  handleCloseOutput: () => void;
  messagesEndRef: RefObject<HTMLDivElement | null>;
}

// Internal component that uses the TodoContext
function OutputPanelContent({
  messages,
  modifying,
  creating,
  isCreating,
  handleCloseOutput,
  messagesEndRef
}: OutputPanelProps) {
  const { hasTodos, todos, lastUpdated, isRecentlyUpdated, clearTodos } = useTodoContext();

  const handleClear = () => {
    clearTodos();
    handleCloseOutput();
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
      
      {/* Messages area - always present to maintain layout */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 px-2">
        <div className="space-y-3">
          {messages.map((message, index) => (
            <div key={index}>
              <MessageRenderer rawMessage={message} />
            </div>
          ))}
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
          <TodoList todos={todos} lastUpdated={lastUpdated} isRecentlyUpdated={isRecentlyUpdated} />
        </div>
      )}
    </div>
  );
}

// Main component wrapped with TodoProvider
export default function OutputPanel(props: OutputPanelProps) {
  return (
    <TodoProvider>
      <OutputPanelContent {...props} />
    </TodoProvider>
  );
}