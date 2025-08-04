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
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 bg-gradient-to-br from-neutral-500 to-neutral-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm">
          <Bot className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1 bg-white rounded-2xl p-6 shadow-sm border border-neutral-200/50 hover:shadow-md transition-all duration-200">
          <div className="text-base text-neutral-900 whitespace-pre-wrap leading-relaxed">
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
      <div className="flex items-center justify-center py-4">
        <div className="text-sm text-neutral-600 bg-blue-50 px-6 py-3 rounded-full border border-blue-200/50 shadow-sm">
          AI assistant is ready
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
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm">
          <Bot className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1">
          {textContent && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-200/50 mb-3 hover:shadow-md transition-all duration-200">
              <div className="text-base text-neutral-900 leading-relaxed whitespace-pre-wrap">
                {textContent}
              </div>
            </div>
          )}
          
          {/* Render TodoWrite tools as TodoList components */}
          {/* TODO: Future enhancement - implement TodoProvider context to merge todo updates across messages */}
          {todoWriteTools.length > 0 && (
            <div className="mb-2">
              {todoWriteTools.map((tool, index) => {
                const todos = (tool.input?.todos || []) as Array<{
                  id: string;
                  content: string;
                  status: 'pending' | 'in_progress' | 'completed';
                  priority: 'high' | 'medium' | 'low';
                }>;
                return (
                  <div key={`todo-${tool.tool_use_id || index}`} className="mb-2">
                    <TodoList todos={todos} />
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Render other tools as before */}
          {otherTools.length > 0 && (
            <div className="text-sm text-neutral-600 mb-3">
              <button 
                onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
                className="flex items-center gap-2 hover:text-neutral-800 transition-all duration-200 px-4 py-2 rounded-full hover:bg-neutral-100"
              >
                {showTechnicalDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                {otherTools.length === 1 
                  ? `Used ${otherTools[0].name}`
                  : `Used ${otherTools.length} tools`
                }
              </button>
              
              {showTechnicalDetails && (
                <div className="mt-4 space-y-3">
                  {otherTools.map((tool, index) => (
                    <div key={index} className="bg-neutral-50 rounded-2xl p-4 border border-neutral-200/50">
                      <div className="font-semibold text-neutral-800 mb-2 text-sm">{tool.name}</div>
                      {tool.input && (
                        <pre className="text-xs text-neutral-700 overflow-x-hidden font-mono bg-white p-3 rounded-xl border border-neutral-200 whitespace-pre-wrap break-words max-w-full">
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
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 bg-gradient-to-br from-neutral-400 to-neutral-500 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm">
          <Terminal className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1 bg-neutral-50 rounded-2xl p-6 border border-neutral-200/50">
          <div className="text-sm text-neutral-700 font-semibold mb-3">System Response</div>
          {parsedMessage.message.content.map((item, index) => {
            if (item.type === 'tool_result') {
              return (
                <div key={index} className="text-sm text-neutral-800 font-mono whitespace-pre-wrap break-words max-w-full overflow-x-hidden bg-white p-4 rounded-xl border border-neutral-200">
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
      <div className="flex items-start gap-4">
        <div className={`w-8 h-8 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm ${
          isSuccess 
            ? 'bg-gradient-to-br from-green-500 to-green-600' 
            : 'bg-gradient-to-br from-red-500 to-red-600'
        }`}>
          {isSuccess ? (
            <CheckCircle className="h-4 w-4 text-white" />
          ) : (
            <AlertCircle className="h-4 w-4 text-white" />
          )}
        </div>
        <div className={`flex-1 rounded-2xl p-6 shadow-sm border hover:shadow-md transition-all duration-200 ${
          isSuccess 
            ? 'bg-green-50 border-green-200/50' 
            : 'bg-red-50 border-red-200/50'
        }`}>
          <div className={`text-base font-medium leading-relaxed ${
            isSuccess ? 'text-green-900' : 'text-red-900'
          }`}>
            {isSuccess ? 'Changes applied successfully!' : 'Something went wrong'}
          </div>
          {parsedMessage.duration_ms && (
            <div className="text-sm text-neutral-600 mt-2">
              Completed in {(parsedMessage.duration_ms / 1000).toFixed(1)}s
            </div>
          )}
        </div>
      </div>
    );
  }

  // Fallback for unknown message types
  return (
    <div className="flex items-start gap-4">
      <div className="w-8 h-8 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm">
        <AlertCircle className="h-4 w-4 text-white" />
      </div>
      <div className="flex-1">
        <div className="bg-yellow-50 border border-yellow-200/50 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-base font-semibold text-yellow-900">
              Unknown message type: {parsedMessage.type}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="h-8 px-4 text-yellow-800 hover:text-yellow-900 rounded-full hover:bg-yellow-100 transition-all duration-200"
            >
              {showTechnicalDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              Details
            </Button>
          </div>
          {showTechnicalDetails && (
            <div className="relative">
              <Button
                variant="ghost"
                size="sm" 
                onClick={() => copyToClipboard(JSON.stringify(parsedMessage, null, 2))}
                className="absolute top-3 right-3 h-8 px-3 text-yellow-700 hover:text-yellow-800 rounded-full hover:bg-yellow-200 transition-all duration-200"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <pre className="text-sm text-yellow-800 overflow-x-hidden whitespace-pre-wrap break-words max-w-full bg-yellow-100 p-4 rounded-xl border border-yellow-200">
                {JSON.stringify(parsedMessage, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}