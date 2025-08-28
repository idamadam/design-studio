'use client';

import { RefObject, memo, forwardRef } from 'react';
import OutputPanel, { OutputPanelRef } from './command-panel/OutputPanel';
import InputPanel from './command-panel/InputPanel';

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
  onVersionSwitch
}, ref) => {
  return (
    <div className="w-96 flex flex-col h-full">
      {/* Unified chat container with extra bottom padding when images might be present */}
      <div className="flex-1 flex flex-col min-h-0 p-4 relative pb-28">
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
        />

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
        />
      </div>
    </div>
  );
});

CommandPanel.displayName = 'CommandPanel';

export default memo(CommandPanel);