import { RefObject } from 'react';
import { Button } from '@/components/ui/button';
// import { Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';

interface OutputPanelProps {
  messages: (string | object)[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
  handleCloseOutput: () => void;
  messagesEndRef: RefObject<HTMLDivElement | null>;
}

export default function OutputPanel({
  messages,
  modifying,
  creating,
  isCreating,
  handleCloseOutput,
  messagesEndRef
}: OutputPanelProps) {
  // Only show output panel when there are messages or activity
  if (!(messages.length > 0 || modifying || creating || isCreating)) {
    return null;
  }

  return (
    <div className="flex-1 flex flex-col px-6 pb-6 h-0">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        {!modifying && !creating && messages.length > 0 && !isCreating && (
          <Button
            variant="ghost"  
            size="sm"
            onClick={handleCloseOutput}
            className="text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 h-8 px-3 rounded text-xs"
          >
            Clear
          </Button>
        )}
      </div>
      <div className="flex-1 bg-white border border-neutral-200 rounded-lg p-4 overflow-y-auto overflow-x-hidden min-h-0">
        <div className="space-y-4">
          {messages.map((message, index) => (
            <div key={index}>
              <MessageRenderer rawMessage={message} />
            </div>
          ))}
          {(modifying || creating) && (
            <div className="flex items-center gap-3 p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
              <div className="w-4 h-4 rounded-full border-2 border-neutral-400 border-t-transparent animate-spin"></div>
              <span className="text-neutral-700 text-sm font-medium">
                {creating ? 'Building prototype...' : 'Applying modifications...'}
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
    </div>
  );
}