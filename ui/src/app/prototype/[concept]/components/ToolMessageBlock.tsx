"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Copy, Wrench, FileText, Terminal } from "lucide-react";
import { ParsedClaudeMessage } from "./MessageParser";

interface ToolMessageBlockProps {
  message: ParsedClaudeMessage;
  formatTime: (date: Date) => string;
}

export function ToolMessageBlock({ message, formatTime }: ToolMessageBlockProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Detect content type for better display
  const isFileContent = message.content.includes('→') && message.content.includes('cat -n');
  const isTerminalOutput = message.content.includes('$') || message.content.includes('npm') || message.content.includes('git');
  const isLongContent = message.content.length > 200;
  
  // Extract preview for collapsed state
  const preview = isLongContent 
    ? message.content.slice(0, 150) + '...'
    : message.content;

  const getContentIcon = () => {
    if (isFileContent) return FileText;
    if (isTerminalOutput) return Terminal;
    return Wrench;
  };

  const ContentIcon = getContentIcon();

  return (
    <div className="flex items-start space-x-3">
      <div className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center bg-blue-100">
        <ContentIcon className="h-3 w-3 text-blue-600" />
      </div>
      
      <div className="flex-1 min-w-0 max-w-[calc(100%-2rem)]">
        {/* Collapsible header for long content */}
        {isLongContent && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center space-x-2 text-xs text-neutral-600 hover:text-neutral-900 mb-2"
          >
            {isExpanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
            <span className="font-medium">
              {isFileContent ? 'File Content' : isTerminalOutput ? 'Command Output' : 'Tool Result'}
            </span>
            {message.metadata?.tool_use_id && (
              <span className="text-neutral-400">
                ID: {message.metadata.tool_use_id.slice(-8)}
              </span>
            )}
          </button>
        )}
        
        {/* Content block */}
        <div className="bg-neutral-900 text-neutral-100 rounded-lg border border-neutral-700 overflow-hidden">
          {/* Header with copy button */}
          <div className="flex items-center justify-between px-3 py-2 bg-neutral-800 border-b border-neutral-700">
            <span className="text-xs font-medium text-neutral-300">
              {isFileContent ? 'File' : isTerminalOutput ? 'Terminal' : 'Tool'} Output
            </span>
            <button
              onClick={handleCopy}
              className="text-xs text-neutral-400 hover:text-neutral-200 flex items-center space-x-1"
            >
              <Copy className="w-3 h-3" />
              <span>{copyStatus === 'copied' ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
          
          {/* Content */}
          <div className="p-3 font-mono text-xs overflow-x-auto">
            <pre className="whitespace-pre-wrap break-words leading-relaxed overflow-wrap-anywhere">
              {isLongContent && !isExpanded ? preview : message.content}
            </pre>
          </div>
        </div>
        
        {/* Timestamp */}
        <div className="text-xs text-neutral-500 mt-1">
          {formatTime(message.timestamp)}
          {message.metadata?.session_id && (
            <span className="ml-2 opacity-50">
              Session: {message.metadata.session_id.slice(-8)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}