'use client';

import { RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Send, Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';

interface CommandPanelProps {
  messages: string[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
  command: string;
  setCommand: (value: string) => void;
  handleModify: (e: React.FormEvent) => void;
  handleCloseOutput: () => void;
  handleFixRequest: () => void;
  lastError: Record<string, unknown> | null;
  lastErrorType: 'compilation' | 'runtime' | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  messagesEndRef: RefObject<HTMLDivElement | null>;
}

export default function CommandPanel({
  messages,
  modifying,
  creating,
  isCreating,
  command,
  setCommand,
  handleModify,
  handleCloseOutput,
  handleFixRequest,
  lastError,
  lastErrorType,
  textareaRef,
  messagesEndRef
}: CommandPanelProps) {
  return (
    <div className="w-96 bg-neutral-50/50 flex flex-col h-full">
      
      {/* Dynamic Header - Show different headers based on state */}
      {(messages.length === 0 && !modifying && !creating) && (
        <div className="px-6 pt-6 pb-3">
          <h2 className="text-lg font-semibold text-neutral-900">
            Refine Your Design
          </h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            What would you like to adjust?
          </p>
        </div>
      )}
      
      {(creating || isCreating) && (
        <div className="px-6 pt-6 pb-3">
          <h2 className="text-lg font-semibold text-neutral-900">
            Build Progress
          </h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Creating your prototype...
          </p>
        </div>
      )}

      <div className="flex-1 flex flex-col h-0">
        {/* Output Panel - Always available for both creation and modification */}
        {(messages.length > 0 || modifying || creating || isCreating) && (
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
                  <Loader2 className="h-4 w-4 text-neutral-600 animate-spin" />
                  <span className="text-neutral-700 text-sm font-medium">
                    {creating ? 'Building your prototype...' : 'Making your adjustments...'}
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
          </div>
        )}

        {/* Input Panel - Only show when not creating */}
        {!isCreating && (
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
                    {[
                      "Make the primary button more prominent",
                      "Add subtle hover animations",
                      "Include a search field in the header"
                    ].map((example, index) => (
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
        )}
      </div>
    </div>
  );
}