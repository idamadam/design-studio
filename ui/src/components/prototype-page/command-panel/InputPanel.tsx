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
  messages: (string | object)[];
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

const EXAMPLE_PROMPTS = [
  "Make the primary button more prominent",
  "Add subtle hover animations", 
  "Include a search field in the header"
];

export default function InputPanel({
  isCreating,
  command,
  setCommand,
  handleModify,
  handleFixRequest,
  lastError,
  lastErrorType,
  modifying,
  messages,
  textareaRef
}: InputPanelProps) {
  // Don't show input panel when creating
  if (isCreating) {
    return null;
  }

  return (
    <div className="flex-shrink-0">
      <div className="p-6">
        {/* Input Card */}
        <div className="bg-white border border-neutral-200 rounded-lg p-4">
          <form onSubmit={handleModify} className="flex flex-col space-y-4">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value);
                  // Auto-resize textarea
                  if (textareaRef.current) {
                    textareaRef.current.style.height = 'auto';
                    textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 140) + 'px';
                  }
                }}
                placeholder="What would you like to adjust?"
                className="w-full min-h-[80px] max-h-[140px] p-3 text-sm border border-neutral-200 bg-white rounded-lg focus:outline-none focus:border-neutral-900 resize-none leading-relaxed transition-colors"
                disabled={modifying}
                rows={3}
              />
            </div>
            
            <div className="flex space-x-2">
              {/* Fix button - only show for compilation errors (runtime errors have their own fix button in central viewer) */}
              {lastError && lastErrorType === 'compilation' && (
                <Button
                  type="button"
                  onClick={handleFixRequest}
                  disabled={modifying}
                  className="flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 h-10 rounded-lg transition-colors text-white font-medium text-sm px-4"
                >
                  {modifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="text-xs">🔧</span>
                  )}
                  <span>Fix Now</span>
                </Button>
              )}
              
              {/* Regular submit button */}
              <Button
                type="submit"
                disabled={modifying || !command.trim()}
                className="flex-1 flex items-center justify-center space-x-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-10 rounded-lg transition-colors text-white font-medium text-sm"
              >
                {modifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{modifying ? 'Applying...' : 'Apply Changes'}</span>
              </Button>
            </div>
          </form>
        </div>

        {/* Example prompts - Only show when no conversation exists */}
        {!command.trim() && !modifying && messages.length === 0 && (
          <div className="mt-4">
            <div className="text-xs font-medium text-neutral-700 mb-3">Try these examples:</div>
            <div className="space-y-2">
              {EXAMPLE_PROMPTS.map((example, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setCommand(example)}
                  className="block w-full text-left p-3 text-xs text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 rounded-lg transition-colors border border-neutral-200 hover:border-neutral-300"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}