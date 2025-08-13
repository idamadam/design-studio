'use client';

import { RefObject } from 'react';
import CommandPanelHeader from './command-panel/CommandPanelHeader';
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
      <CommandPanelHeader
        messages={messages}
        modifying={modifying}
        creating={creating}
        isCreating={isCreating}
      />

      <div className="flex-1 flex flex-col h-0">
        <OutputPanel
          messages={messages}
          modifying={modifying}
          creating={creating}
          isCreating={isCreating}
          handleCloseOutput={handleCloseOutput}
          messagesEndRef={messagesEndRef}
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
          messages={messages}
          textareaRef={textareaRef}
        />
      </div>
    </div>
  );
}