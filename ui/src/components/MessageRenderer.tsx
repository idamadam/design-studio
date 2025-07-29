'use client';

import React from 'react';
import { Clock, User, Bot, Terminal, CheckCircle, AlertCircle } from 'lucide-react';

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
      input?: any;
      content?: any; // For tool_result type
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
  // Try to parse as JSON
  let parsedMessage: ClaudeMessage;
  try {
    parsedMessage = JSON.parse(rawMessage);
  } catch {
    // Not JSON, render as plain text
    return (
      <div className="text-green-400 font-mono text-xs whitespace-pre-wrap">
        {rawMessage}
      </div>
    );
  }

  // System initialization message
  if (parsedMessage.type === 'system' && parsedMessage.subtype === 'init') {
    return (
      <div className="bg-blue-900/20 border border-blue-600/30 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 mb-2">
          <Terminal className="h-4 w-4 text-blue-400" />
          <span className="text-blue-300 font-medium text-sm">System Initialized</span>
        </div>
        <div className="text-xs text-blue-200 space-y-1">
          <div>Model: <span className="text-blue-100">{parsedMessage.model}</span></div>
          <div>Working Directory: <span className="text-blue-100 font-mono">{parsedMessage.cwd}</span></div>
          <div>Tools Available: <span className="text-blue-100">{parsedMessage.tools?.length || 0}</span></div>
        </div>
      </div>
    );
  }

  // Assistant message
  if (parsedMessage.type === 'assistant' && parsedMessage.message) {
    const content = parsedMessage.message.content || [];
    const usage = parsedMessage.message.usage;
    
    return (
      <div className="bg-green-900/20 border border-green-600/30 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 mb-2">
          <Bot className="h-4 w-4 text-green-400" />
          <span className="text-green-300 font-medium text-sm">Claude</span>
          {usage && (
            <span className="text-green-200 text-xs">
              ({usage.input_tokens}→{usage.output_tokens} tokens)
            </span>
          )}
        </div>
        
        {content.map((item, index) => {
          if (item.type === 'text' && item.text) {
            return (
              <div key={index} className="text-green-100 text-sm mb-2">
                {item.text}
              </div>
            );
          }
          
          if (item.type === 'tool_use') {
            return (
              <div key={index} className="bg-yellow-900/20 border border-yellow-600/30 rounded p-2 mb-2">
                <div className="flex items-center gap-2 mb-1">
                  <Terminal className="h-3 w-3 text-yellow-400" />
                  <span className="text-yellow-300 text-xs font-medium">{item.name}</span>
                </div>
                {item.input && (
                  <pre className="text-yellow-100 text-xs overflow-auto">
                    {JSON.stringify(item.input, null, 1)}
                  </pre>
                )}
              </div>
            );
          }
          
          return null;
        })}
      </div>
    );
  }

  // User/Tool result message
  if (parsedMessage.type === 'user' && parsedMessage.message?.content) {
    return (
      <div className="bg-purple-900/20 border border-purple-600/30 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 mb-2">
          <User className="h-4 w-4 text-purple-400" />
          <span className="text-purple-300 font-medium text-sm">Tool Result</span>
        </div>
        
        {parsedMessage.message.content.map((item, index) => {
          if (item.type === 'tool_result') {
            return (
              <div key={index} className="bg-gray-800/50 rounded p-2">
                <div className="text-purple-200 text-xs font-mono whitespace-pre-wrap">
                  {typeof item.content === 'string' ? item.content : JSON.stringify(item.content, null, 2)}
                </div>
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  }

  // Final result message
  if (parsedMessage.type === 'result') {
    return (
      <div className="bg-emerald-900/20 border border-emerald-600/30 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle className="h-4 w-4 text-emerald-400" />
          <span className="text-emerald-300 font-medium text-sm">
            {parsedMessage.is_error ? 'Failed' : 'Completed'}
          </span>
          {parsedMessage.duration_ms && (
            <span className="text-emerald-200 text-xs flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {(parsedMessage.duration_ms / 1000).toFixed(1)}s
            </span>
          )}
        </div>
        
        {parsedMessage.result && (
          <div className="text-emerald-100 text-sm mb-2">
            {parsedMessage.result}
          </div>
        )}
        
        {parsedMessage.total_cost_usd && (
          <div className="text-emerald-200 text-xs">
            Cost: ${parsedMessage.total_cost_usd.toFixed(4)}
          </div>
        )}
      </div>
    );
  }

  // Fallback: render as formatted JSON for unrecognized types
  return (
    <div className="bg-gray-800/50 border border-gray-600/30 rounded-lg p-3 mb-2">
      <div className="flex items-center gap-2 mb-2">
        <AlertCircle className="h-4 w-4 text-gray-400" />
        <span className="text-gray-300 font-medium text-sm">Raw Message ({parsedMessage.type})</span>
      </div>
      <pre className="text-gray-100 text-xs overflow-auto whitespace-pre-wrap">
        {JSON.stringify(parsedMessage, null, 2)}
      </pre>
    </div>
  );
}