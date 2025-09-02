'use client';

import { RefObject, memo, forwardRef } from 'react';
import OutputPanel, { OutputPanelRef } from './command-panel/OutputPanel';
import InputPanel from './command-panel/InputPanel';
import TodoList from '@/components/TodoList';
import { useTodoContext } from '@/contexts/TodoContext';
import { VersionMetadata } from '@/lib/simple-api-client';

interface CommandPanelProps {
  messages: (string | object)[];
  modifying: boolean;
  creating: boolean;
  isCreating: boolean;
  command: string;
  setCommand: (value: string) => void;
  handleModify: (e: React.FormEvent, images?: Array<{id: string; filename: string; data: string; preview?: string; size: number}>) => void;
  handleCloseOutput: () => void;
  handleFixRequest: () => void;
  lastError: Record<string, unknown> | null;
  lastErrorType: 'compilation' | 'runtime' | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  prototypeId: string | null;
  onVersionSwitch?: (versionId: string) => void;
  // History mode props
  isInHistoryMode?: boolean;
  viewingVersionData?: VersionMetadata | null;
  onReturnToCurrent?: () => void;
}

const CommandPanel = forwardRef<OutputPanelRef, CommandPanelProps>(({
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
  messagesEndRef,
  prototypeId,
  onVersionSwitch,
  // History mode props
  isInHistoryMode = false,
  viewingVersionData = null,
  onReturnToCurrent
}, ref) => {
  const { todos } = useTodoContext();
  const hasTodos = todos.length > 0 && !isInHistoryMode; // Hide todos in history mode

  return (
    <div className="w-96 h-full flex flex-col bg-white border-l border-gray-200 shadow-md overflow-hidden">
      
      {/* Main content area - flex-1 with proper height constraints */}
      <div className="flex-1 flex flex-col min-h-0 p-6">
        {/* Output panel - scrollable area that takes remaining space */}
        <div className="flex-1 min-h-0">
          <OutputPanel
            ref={ref}
            messages={messages}
            modifying={modifying}
            creating={creating}
            isCreating={isCreating}
            handleCloseOutput={handleCloseOutput}
            messagesEndRef={messagesEndRef}
            prototypeId={prototypeId}
            onVersionSwitch={onVersionSwitch}
            isInHistoryMode={isInHistoryMode}
            viewingVersionData={viewingVersionData}
          />
        </div>

        {/* Fixed footer - always exists to prevent layout shift */}
        <div className="flex-shrink-0 space-y-3">
          {/* TodoList slides in/out within stable footer */}
          <div className={`transition-all duration-500 ease-out ${
            hasTodos ? 'opacity-100' : 'opacity-0 max-h-0 overflow-hidden'
          }`}>
            <div className="px-2">
              <TodoList todos={todos} />
            </div>
          </div>

          {/* Input panel */}
          <InputPanel
            isCreating={isCreating}
            command={command}
            setCommand={setCommand}
            handleModify={handleModify}
            handleFixRequest={handleFixRequest}
            lastError={lastError}
            lastErrorType={lastErrorType}
            modifying={modifying}
            textareaRef={textareaRef}
            isInHistoryMode={isInHistoryMode}
            viewingVersionData={viewingVersionData}
            onReturnToCurrent={onReturnToCurrent}
          />
        </div>
      </div>
    </div>
  );
});

CommandPanel.displayName = 'CommandPanel';

export default memo(CommandPanel);