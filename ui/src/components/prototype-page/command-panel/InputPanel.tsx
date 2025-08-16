import { RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Send, Loader2 } from 'lucide-react';

interface InputPanelProps {
  isCreating: boolean;
  command: string;
  setCommand: (value: string) => void;
  handleModify: (e: React.FormEvent) => void;
  handleFixRequest: () => void;
  lastError: Record<string, unknown> | null;
  lastErrorType: 'compilation' | 'runtime' | null;
  modifying: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}


export default function InputPanel({
  isCreating,
  command,
  setCommand,
  handleModify,
  handleFixRequest,
  lastError,
  lastErrorType,
  modifying,
  textareaRef
}: InputPanelProps) {
  // Don't show input panel when creating
  if (isCreating) {
    return null;
  }

  return (
    <div className="absolute bottom-0 left-0 right-0 p-4">
      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="p-4">
          {/* Chat input area */}
          <form onSubmit={handleModify} className="space-y-3">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value);
                  // Auto-resize textarea
                  if (textareaRef.current) {
                    textareaRef.current.style.height = 'auto';
                    textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!modifying && command.trim()) {
                      const formEvent = new Event('submit', { bubbles: true, cancelable: true }) as unknown as React.FormEvent;
                      handleModify(formEvent);
                    }
                  }
                }}
                placeholder="Type your message..."
                className="w-full min-h-[44px] max-h-[120px] p-3 pr-12 text-sm border border-neutral-200 bg-neutral-50/50 rounded-lg focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 focus:bg-white resize-none leading-relaxed transition-all overflow-hidden"
                disabled={modifying}
                rows={1}
              />
              {/* Send button integrated into textarea */}
              <Button
                type="submit"
                disabled={modifying || !command.trim()}
                className="absolute right-2 bottom-2 h-8 w-8 p-0 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 rounded-md transition-colors text-white"
              >
                {modifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            
            {/* Fix button - only show for compilation errors */}
            {lastError && lastErrorType === 'compilation' && (
              <Button
                type="button"
                onClick={handleFixRequest}
                disabled={modifying}
                className="w-full flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 h-9 rounded-lg transition-colors text-white font-medium text-sm"
              >
                {modifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span className="text-xs">🔧</span>
                )}
                <span>Fix Compilation Error</span>
              </Button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}