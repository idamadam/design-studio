'use client';

import React, { useState } from 'react';
import { Bot, Terminal, CheckCircle, AlertCircle, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { Button } from './ui/button';
import TodoList from './TodoList';

interface ClaudeMessage {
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
  let parsedMessage: ClaudeMessage;
  try {
    parsedMessage = JSON.parse(rawMessage);
  } catch {
    // Not JSON, render as plain text message
    return (
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-neutral-200 rounded-full flex items-center justify-center flex-shrink-0">
          <Bot className="h-4 w-4 text-neutral-600" />
        </div>
        <div className="flex-1 bg-white rounded-lg p-3 shadow-sm border border-neutral-200">
          <div className="text-sm text-neutral-900 whitespace-pre-wrap">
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
      <div className="flex items-center justify-center py-2">
        <div className="text-xs text-neutral-500 bg-neutral-100 px-3 py-1 rounded-full">
          Claude is ready to help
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
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
          <Bot className="h-4 w-4 text-blue-600" />
        </div>
        <div className="flex-1">
          {textContent && (
            <div className="bg-white rounded-lg p-3 shadow-sm border border-neutral-200 mb-2">
              <div className="text-sm text-neutral-900 leading-relaxed whitespace-pre-wrap">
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
            <div className="text-xs text-neutral-500 mb-2">
              <button 
                onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
                className="flex items-center gap-1 hover:text-neutral-700 transition-colors"
              >
                {showTechnicalDetails ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                {otherTools.length === 1 
                  ? `Claude used ${otherTools[0].name}`
                  : `Claude used ${otherTools.length} tools`
                }
              </button>
              
              {showTechnicalDetails && (
                <div className="mt-2 space-y-2">
                  {otherTools.map((tool, index) => (
                    <div key={index} className="bg-neutral-50 rounded p-2 border border-neutral-200">
                      <div className="font-medium text-neutral-700 mb-1">{tool.name}</div>
                      {tool.input && (
                        <pre className="text-xs text-neutral-600 overflow-auto">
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
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 bg-neutral-100 rounded-full flex items-center justify-center flex-shrink-0">
          <Terminal className="h-4 w-4 text-neutral-500" />
        </div>
        <div className="flex-1 bg-neutral-50 rounded-lg p-3 border border-neutral-200">
          <div className="text-xs text-neutral-600 font-medium mb-2">System Response</div>
          {parsedMessage.message.content.map((item, index) => {
            if (item.type === 'tool_result') {
              return (
                <div key={index} className="text-xs text-neutral-700 font-mono whitespace-pre-wrap">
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
      <div className="flex items-center justify-center py-2">
        <div className={`text-xs px-3 py-1 rounded-full flex items-center gap-2 ${
          isSuccess 
            ? 'text-green-700 bg-green-100' 
            : 'text-red-700 bg-red-100'
        }`}>
          {isSuccess ? (
            <CheckCircle className="h-3 w-3" />
          ) : (
            <AlertCircle className="h-3 w-3" />
          )}
          {isSuccess ? '✅ Changes applied successfully!' : '❌ Something went wrong'}
          {parsedMessage.duration_ms && (
            <span className="text-neutral-500">
              • {(parsedMessage.duration_ms / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </div>
    );
  }

  // Fallback for unknown message types
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0">
        <AlertCircle className="h-4 w-4 text-yellow-600" />
      </div>
      <div className="flex-1">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-yellow-800">
              Unknown message type: {parsedMessage.type}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="h-6 px-2 text-yellow-700 hover:text-yellow-800"
            >
              {showTechnicalDetails ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              Details
            </Button>
          </div>
          {showTechnicalDetails && (
            <div className="relative">
              <Button
                variant="ghost"
                size="sm" 
                onClick={() => copyToClipboard(JSON.stringify(parsedMessage, null, 2))}
                className="absolute top-2 right-2 h-6 px-2 text-yellow-600 hover:text-yellow-700"
              >
                <Copy className="h-3 w-3" />
              </Button>
              <pre className="text-xs text-yellow-700 overflow-auto whitespace-pre-wrap bg-yellow-100 p-2 rounded border">
                {JSON.stringify(parsedMessage, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}