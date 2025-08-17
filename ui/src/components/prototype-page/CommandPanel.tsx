'use client';

import { RefObject, memo } from 'react';
import OutputPanel from './command-panel/OutputPanel';
import InputPanel from './command-panel/InputPanel';

interface CommandPanelProps {
  messages: (string | object)[];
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
  prototypeId: string | null;
  onVersionSwitch?: (versionId: string) => void;
}

function CommandPanel({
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
}: CommandPanelProps) {
  return (
    <div className="w-96 flex flex-col h-full">
      {/* Unified chat container */}
      <div className="flex-1 flex flex-col min-h-0 p-4 relative">
        <OutputPanel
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
}

export default memo(CommandPanel);