'use client';

import React, { useState } from 'react';
import { Bot, Terminal, CheckCircle, AlertCircle, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { Button } from './ui/button';
import TodoList from './TodoList';

interface AssistantMessage {
  type: string;
  subtype?: string;
  message?: {
    id?: string;
    content?: Array<{
      type: string;
      text?: string;
      tool_use_id?: string;
      name?: string;
      input?: Record<string, unknown>;
      content?: unknown; // For tool_result type
    }>;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
    };
  };
  result?: string;
  duration_ms?: number;
  total_cost_usd?: number;
  tools?: string[];
  model?: string;
  cwd?: string;
  is_error?: boolean;
}

interface MessageRendererProps {
  rawMessage: string;
}

export default function MessageRenderer({ rawMessage }: MessageRendererProps) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  // Try to parse as JSON
  let parsedMessage: AssistantMessage;
  try {
    parsedMessage = JSON.parse(rawMessage);
  } catch {
    // Not JSON, render as plain text message
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className="max-w-3xl bg-neutral-50 rounded-2xl px-4 py-3 shadow-sm border border-neutral-100">
          <div className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">
            {rawMessage}
          </div>
        </div>
      </div>
    );
  }

  // Helper function to copy message to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // System initialization message
  if (parsedMessage.type === 'system' && parsedMessage.subtype === 'init') {
    return (
      <div className="text-center py-3 mb-4 animate-in fade-in-0 duration-300">
        <div className="text-xs text-neutral-500 bg-neutral-50 px-4 py-2 rounded-full border border-neutral-200 inline-block shadow-sm">
          Ready to assist
        </div>
      </div>
    );
  }

  // Assistant message
  if (parsedMessage.type === 'assistant' && parsedMessage.message) {
    const content = parsedMessage.message.content || [];
    const textContent = content.find(item => item.type === 'text')?.text || '';
    const toolUses = content.filter(item => item.type === 'tool_use');
    
    // Check for TodoWrite tool calls
    const todoWriteTools = toolUses.filter(tool => tool.name === 'TodoWrite');
    const otherTools = toolUses.filter(tool => tool.name !== 'TodoWrite');
    
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className="space-y-3">
          {textContent && (
            <div className="max-w-4xl bg-white rounded-2xl px-5 py-4 shadow-sm border border-neutral-100">
              <div className="text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap">
                {textContent}
              </div>
            </div>
          )}
          
          {/* Render TodoWrite tools as TodoList components */}
          {/* TODO: Future enhancement - implement TodoProvider context to merge todo updates across messages */}
          {todoWriteTools.length > 0 && (
            <div className="space-y-3">
              {todoWriteTools.map((tool, index) => {
                const todos = (tool.input?.todos || []) as Array<{
                  id: string;
                  content: string;
                  status: 'pending' | 'in_progress' | 'completed';
                  priority: 'high' | 'medium' | 'low';
                }>;
                return (
                  <div key={`todo-${tool.tool_use_id || index}`}>
                    <TodoList todos={todos} />
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Render other tools as before */}
          {otherTools.length > 0 && (
            <div className="max-w-4xl">
              <button 
                onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
                className="flex items-center gap-2 text-neutral-500 hover:text-neutral-700 transition-colors px-3 py-2 rounded-lg hover:bg-neutral-50"
              >
                {showTechnicalDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <span className="text-sm">
                  {otherTools.length === 1 
                    ? `Used ${otherTools[0].name}`
                    : `Used ${otherTools.length} tools`
                  }
                </span>
              </button>
              
              {showTechnicalDetails && (
                <div className="mt-3 space-y-3 ml-6 animate-in fade-in-0 duration-200">
                  {otherTools.map((tool, index) => (
                    <div key={index} className="bg-neutral-50 border border-neutral-200 rounded-xl p-4">
                      <div className="font-medium text-neutral-700 mb-3 text-sm">{tool.name}</div>
                      {tool.input && (
                        <pre className="text-xs text-neutral-600 overflow-x-hidden font-mono bg-white p-3 rounded-lg border border-neutral-200 whitespace-pre-wrap break-words max-w-full">
                          {JSON.stringify(tool.input, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Tool result message (usually hidden from user)
  if (parsedMessage.type === 'user' && parsedMessage.message?.content) {
    // Only show if technical details are requested
    if (!showTechnicalDetails) return null;
    
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className="max-w-3xl bg-neutral-50 rounded-2xl px-4 py-3 shadow-sm border border-neutral-200">
          <div className="text-xs text-neutral-600 font-medium mb-3">System Response</div>
          {parsedMessage.message.content.map((item, index) => {
            if (item.type === 'tool_result') {
              return (
                <div key={index} className="text-xs text-neutral-700 font-mono whitespace-pre-wrap break-words max-w-full overflow-x-hidden bg-white p-3 rounded-lg border border-neutral-200">
                  {typeof item.content === 'string' ? item.content : JSON.stringify(item.content, null, 2)}
                </div>
              );
            }
            return null;
          })}
        </div>
      </div>
    );
  }

  // Final result message
  if (parsedMessage.type === 'result') {
    const isSuccess = !parsedMessage.is_error;
    
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className={`max-w-2xl rounded-2xl px-4 py-3 shadow-sm border ${
          isSuccess 
            ? 'bg-green-50 border-green-200' 
            : 'bg-red-50 border-red-200'
        }`}>
          <div className={`text-sm font-medium ${
            isSuccess ? 'text-green-800' : 'text-red-800'
          }`}>
            {isSuccess ? (
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Changes applied
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Unable to complete request
              </span>
            )}
          </div>
          {parsedMessage.duration_ms && (
            <div className="text-xs text-neutral-600 mt-2">
              Completed in {(parsedMessage.duration_ms / 1000).toFixed(1)}s
            </div>
          )}
        </div>
      </div>
    );
  }

  // Fallback for unknown message types
  return (
    <div className="mb-4 animate-in fade-in-0 duration-300">
      <div className="max-w-3xl bg-yellow-50 border border-yellow-200 rounded-2xl px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-yellow-800 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            Unexpected message format
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
            className="h-7 px-3 text-yellow-700 hover:text-yellow-800 rounded-lg hover:bg-yellow-100 transition-colors"
          >
            {showTechnicalDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            <span className="text-sm ml-1">Details</span>
          </Button>
        </div>
        {showTechnicalDetails && (
          <div className="relative animate-in fade-in-0 duration-200">
            <Button
              variant="ghost"
              size="sm" 
              onClick={() => copyToClipboard(JSON.stringify(parsedMessage, null, 2))}
              className="absolute top-2 right-2 h-7 px-3 text-yellow-700 hover:text-yellow-800 rounded-lg hover:bg-yellow-200 transition-colors"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <pre className="text-xs text-yellow-800 overflow-x-hidden whitespace-pre-wrap break-words max-w-full bg-yellow-100 p-4 rounded-xl border border-yellow-200">
              {JSON.stringify(parsedMessage, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}