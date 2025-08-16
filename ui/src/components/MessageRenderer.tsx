'use client';

import React, { useEffect, useMemo } from 'react';
import { useTodoContext } from '@/contexts/TodoContext';
import SystemMessage from './SystemMessage';
import { getToolLabelWithFile } from '@/lib/tool-labels';

interface MessageContent {
  type: string;
  text?: string;
  tool_use_id?: string;
  name?: string;
  input?: Record<string, unknown>;
  content?: unknown;
}

interface AssistantMessage {
  type: string;
  subtype?: string;
  message?: {
    id?: string;
    content?: MessageContent[];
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
  rawMessage: string | object;
  isLastMessage?: boolean;
}

export default function MessageRenderer({ rawMessage, isLastMessage = false }: MessageRendererProps) {
  const { updateTodos } = useTodoContext();
  
  // Stable parsing using useMemo
  const { parsedMessage, isJsonMessage } = useMemo(() => {
    try {
      if (typeof rawMessage === 'object' && rawMessage !== null) {
        return { parsedMessage: rawMessage, isJsonMessage: true };
      } else {
        return { parsedMessage: JSON.parse(rawMessage), isJsonMessage: true };
      }
    } catch {
      return { parsedMessage: null, isJsonMessage: false };
    }
  }, [rawMessage]);

  // Extract todos data using useMemo for stability
  const todosFromMessage = useMemo(() => {
    if (!isJsonMessage || !parsedMessage || typeof parsedMessage !== 'object' || !('type' in parsedMessage)) {
      return null;
    }

    const assistantMessage = parsedMessage as AssistantMessage;
    if (assistantMessage.type === 'assistant' && assistantMessage.message) {
      const content = assistantMessage.message.content || [];
      const toolUses = content.filter((item) => item.type === 'tool_use');
      const todoWriteTools = toolUses.filter((tool) => tool.name === 'TodoWrite');
      
      if (todoWriteTools.length > 0) {
        const latestTodoTool = todoWriteTools[todoWriteTools.length - 1];
        const todos = (latestTodoTool.input?.todos || []) as Array<{
          id: string;
          content: string;
          status: 'pending' | 'in_progress' | 'completed';
          priority: 'high' | 'medium' | 'low';
        }>;

        return { todos };
      }
    }
    return null;
  }, [isJsonMessage, parsedMessage]);

  // Update todos only once when message changes and contains todos
  useEffect(() => {
    if (todosFromMessage) {
      updateTodos(todosFromMessage.todos);
    }
  }, [todosFromMessage, updateTodos]);

  // Handle string messages first
  if (!isJsonMessage && typeof rawMessage === 'string') {
    return <SystemMessage message={rawMessage} isLastMessage={isLastMessage} />;
  }

  // Handle JSON messages
  if (isJsonMessage && parsedMessage && typeof parsedMessage === 'object' && 'type' in parsedMessage) {
    const messageType = (parsedMessage as { type: string }).type;
    
    // Handle user command messages
    if (messageType === 'user_command') {
      const userMessage = parsedMessage as { type: string; command: string; timestamp: string };
      
      return (
        <div className="mb-3 animate-in fade-in-0 duration-300">
          <div className="flex justify-end">
            <div className="max-w-[80%] bg-neutral-900 text-white rounded-2xl px-4 py-3">
              <div className="text-sm leading-relaxed">
                {userMessage.command}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    // Handle all compilation messages as system messages
    if (messageType.startsWith('compilation_')) {
      const typedMessage = parsedMessage as Record<string, unknown>;
      const message = (typedMessage.userMessage as string) || (typedMessage.message as string) || 'Processing...';
      
      return <SystemMessage message={message} isLastMessage={isLastMessage} />;
    }

    const assistantMessage = parsedMessage as AssistantMessage;

    // System initialization message
    if (assistantMessage.type === 'system' && assistantMessage.subtype === 'init') {
      return <SystemMessage message="Ready to assist" isLastMessage={isLastMessage} />;
    }

    // Assistant message
    if (assistantMessage.type === 'assistant' && assistantMessage.message) {
      const content = assistantMessage.message.content || [];
      const textContent = content.find((item) => item.type === 'text')?.text || '';
      const toolUses = content.filter((item) => item.type === 'tool_use');
      
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="space-y-3">
            {textContent && (
              <div className="max-w-4xl bg-white rounded-2xl px-5 py-4 border border-neutral-100">
                <div className="text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap">
                  {textContent}
                </div>
              </div>
            )}
            
            {/* Show simplified tool usage with file-aware labels */}
            {toolUses.length > 0 && (
              <div className="space-y-3">
                {toolUses.map((tool, index) => (
                  <SystemMessage 
                    key={index}
                    message={getToolLabelWithFile(tool.name || 'Unknown', tool.input)}
                    isLastMessage={isLastMessage}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // Tool result message - now hidden since we removed technical details
    if (assistantMessage.type === 'user' && assistantMessage.message?.content) {
      return null; // Hide tool results to keep UI clean
    }

    // Final result message
    if (assistantMessage.type === 'result') {
      const isSuccess = !assistantMessage.is_error;
      const message = isSuccess ? 'Changes applied' : 'Unable to complete request';
      
      return <SystemMessage message={message} isLastMessage={isLastMessage} />;
    }

    // Fallback for unknown message types
    return <SystemMessage message="Unexpected message format" isLastMessage={isLastMessage} />;
  }
  
  // Final fallback
  return <SystemMessage message={typeof rawMessage === 'string' ? rawMessage : JSON.stringify(rawMessage)} isLastMessage={isLastMessage} />;
}