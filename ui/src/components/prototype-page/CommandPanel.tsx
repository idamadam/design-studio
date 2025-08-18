'use client';

import { RefObject, memo, forwardRef } from 'react';
import OutputPanel, { OutputPanelRef } from './command-panel/OutputPanel';
import InputPanel from './command-panel/InputPanel';

import { PlanningSession } from '@/lib/services/PrototypeService';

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
  // Planning props
  isInPlanningMode?: boolean;
  planningSession?: PlanningSession | null;
  onClearPlanningSession?: () => void;
  sendPlanningResponse?: (message: string) => Promise<void>;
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
  // Planning props
  isInPlanningMode,
  planningSession,
  onClearPlanningSession,
  sendPlanningResponse
}, ref) => {
  return (
    <div className="w-96 flex flex-col h-full">
      {/* Unified chat container */}
      <div className="flex-1 flex flex-col min-h-0 p-4 relative">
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
          // Planning props
          isInPlanningMode={isInPlanningMode}
          planningSession={planningSession}
          onClearPlanningSession={onClearPlanningSession}
          sendPlanningResponse={sendPlanningResponse}
        />
      </div>
    </div>
  );
});

CommandPanel.displayName = 'CommandPanel';

export default memo(CommandPanel);