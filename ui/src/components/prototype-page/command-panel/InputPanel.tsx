import { RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Send, Loader2, MessageSquare, X } from 'lucide-react';
import { PlanningSession } from '@/lib/services/PrototypeService';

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
  // Planning props
  isInPlanningMode?: boolean;
  planningSession?: PlanningSession | null;
  onClearPlanningSession?: () => void;
  sendPlanningResponse?: (message: string) => Promise<void>;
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
  textareaRef,
  // Planning props
  isInPlanningMode,
  planningSession,
  onClearPlanningSession,
  sendPlanningResponse
}: InputPanelProps) {
  // Handle form submission - use planning response if in planning mode
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isInPlanningMode && sendPlanningResponse) {
      // In planning mode - send planning response
      await sendPlanningResponse(command);
    } else {
      // Normal mode - use regular modification handler
      handleModify(e);
    }
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 p-4">
      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="p-4">
          {/* Planning mode indicator */}
          {isInPlanningMode && planningSession && (
            <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">
                    Planning Mode
                  </span>
                </div>
                {onClearPlanningSession && (
                  <Button
                    onClick={onClearPlanningSession}
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                  >
                    <X size={14} />
                  </Button>
                )}
              </div>
              <p className="text-xs text-blue-700 mt-1">
                Reviewing implementation plan for: &ldquo;{planningSession.originalPrompt}&rdquo;
              </p>
            </div>
          )}
          
          {/* Chat input area */}
          <form onSubmit={handleSubmit} className="space-y-3">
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
                    if ((!modifying || isInPlanningMode) && command.trim()) {
                      const formEvent = new Event('submit', { bubbles: true, cancelable: true }) as unknown as React.FormEvent;
                      handleSubmit(formEvent);
                    }
                  }
                }}
                placeholder={isInPlanningMode ? 
                  "Provide feedback on the plan or say 'looks good' to proceed..." : 
                  "Type your message..."
                }
                className="w-full min-h-[44px] max-h-[120px] p-3 pr-12 text-sm border border-neutral-200 bg-neutral-50/50 rounded-lg focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 focus:bg-white resize-none leading-relaxed transition-all overflow-hidden"
                disabled={modifying && !isInPlanningMode}
                rows={1}
              />
              {/* Send button integrated into textarea */}
              <Button
                type="submit"
                disabled={(isCreating && !isInPlanningMode) || (modifying && !isInPlanningMode) || !command.trim()}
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