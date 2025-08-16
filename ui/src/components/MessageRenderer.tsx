'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle, AlertCircle, ChevronDown, ChevronRight, Copy, ListTodo } from 'lucide-react';
import { Button } from './ui/button';
import { useTodoContext } from '@/contexts/TodoContext';

interface MessageContent {
  type: string;
  text?: string;
  tool_use_id?: string;
  name?: string;
  input?: Record<string, unknown>;
  content?: unknown; // For tool_result type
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

interface CompilationMessage {
  type: 'compilation_working' | 'compilation_fixing' | 'compilation_retry' | 'compilation_success';
  message?: string;
  userMessage?: string;
  technicalDetails?: {
    phase?: string;
    message?: string;
    file?: string;
    line?: number;
    column?: number;
    text?: string;
  };
}

interface MessageRendererProps {
  rawMessage: string | object;
}

export default function MessageRenderer({ rawMessage }: MessageRendererProps) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const { updateTodos, hasTodos } = useTodoContext();
  
  // Stable parsing using useMemo
  const { parsedMessage, isJsonMessage } = useMemo(() => {
    try {
      // Handle case where rawMessage might already be an object
      if (typeof rawMessage === 'object' && rawMessage !== null) {
        return { parsedMessage: rawMessage, isJsonMessage: true };
      } else {
        return { parsedMessage: JSON.parse(rawMessage), isJsonMessage: true };
      }
    } catch {
      // Not JSON, handle as string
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

        return {
          todos,
          completedCount: todos.filter(todo => todo.status === 'completed').length,
          inProgressCount: todos.filter(todo => todo.status === 'in_progress').length,
          totalCount: todos.length,
        };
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

  // Handle our custom compilation message types first (if JSON was parsed)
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
    
    // Check if it's a compilation message
    if (messageType === 'compilation_working' || messageType === 'compilation_fixing' || 
        messageType === 'compilation_retry' || messageType === 'compilation_success') {
      const typedMessage = parsedMessage as CompilationMessage;
      
      if (typedMessage.type === 'compilation_working') {
      const { userMessage, message, technicalDetails } = typedMessage;
      const phase = technicalDetails?.phase || 'analysis';
      const fileName = technicalDetails?.file ? technicalDetails.file.split('/').pop() : null;
      
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-4xl bg-blue-50 border border-blue-200 rounded-xl px-4 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"></div>
              </div>
              
              <div className="flex-1 space-y-2">
                <div className="text-sm text-blue-900 font-medium">
                  {userMessage || message}
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-xs text-blue-700 bg-blue-100 px-2 py-1 rounded-full">
                    {phase === 'javascript' ? 'Analyzing JavaScript' : 
                     phase === 'css' ? 'Processing Styles' : 
                     phase === 'typescript' ? 'Checking Types' :
                     'Analyzing Components'}
                  </div>
                  {fileName && (
                    <div className="text-xs text-blue-600 font-mono">
                      {fileName}
                      {technicalDetails?.line && `:${technicalDetails.line}`}
                    </div>
                  )}
                </div>
                
                {technicalDetails && (
                  <details className="mt-3 group">
                    <summary className="text-xs text-blue-700 cursor-pointer hover:text-blue-800 select-none flex items-center gap-1 [&_svg]:open:rotate-90">
                      <ChevronRight className="h-3 w-3 transition-transform duration-200" />
                      View technical details
                    </summary>
                    <div className="mt-2 p-3 bg-blue-100 rounded-lg border border-blue-200">
                      <div className="text-xs font-mono text-blue-800 space-y-1">
                        {technicalDetails.message && (
                          <div><span className="font-semibold">Issue:</span> {technicalDetails.message}</div>
                        )}
                        {technicalDetails.file && (
                          <div><span className="font-semibold">File:</span> {technicalDetails.file}</div>
                        )}
                        {technicalDetails.line && (
                          <div><span className="font-semibold">Location:</span> Line {technicalDetails.line}{technicalDetails.column ? `, Column ${technicalDetails.column}` : ''}</div>
                        )}
                        {technicalDetails.text && (
                          <div><span className="font-semibold">Context:</span> {technicalDetails.text}</div>
                        )}
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    if (typedMessage.type === 'compilation_fixing') {
      const { userMessage, message, technicalDetails } = typedMessage;
      const fileName = technicalDetails?.file ? technicalDetails.file.split('/').pop() : null;
      
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-4xl bg-amber-50 border border-amber-200 rounded-xl px-4 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <div className="w-4 h-4 rounded-full border-2 border-amber-500 border-t-transparent animate-spin"></div>
              </div>
              
              <div className="flex-1 space-y-2">
                <div className="text-sm text-amber-900 font-medium">
                  {userMessage || message}
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-xs text-amber-700 bg-amber-100 px-2 py-1 rounded-full">
                    Applying Fix
                  </div>
                  {fileName && (
                    <div className="text-xs text-amber-600 font-mono">
                      {fileName}
                      {technicalDetails?.line && `:${technicalDetails.line}`}
                    </div>
                  )}
                </div>
                
                {technicalDetails && (
                  <details className="mt-3 group">
                    <summary className="text-xs text-amber-700 cursor-pointer hover:text-amber-800 select-none flex items-center gap-1 [&_svg]:open:rotate-90">
                      <ChevronRight className="h-3 w-3 transition-transform duration-200" />
                      View technical details
                    </summary>
                    <div className="mt-2 p-3 bg-amber-100 rounded-lg border border-amber-200">
                      <div className="text-xs font-mono text-amber-800 space-y-1">
                        {technicalDetails.message && (
                          <div><span className="font-semibold">Fixing:</span> {technicalDetails.message}</div>
                        )}
                        {technicalDetails.file && (
                          <div><span className="font-semibold">File:</span> {technicalDetails.file}</div>
                        )}
                        {technicalDetails.line && (
                          <div><span className="font-semibold">Location:</span> Line {technicalDetails.line}{technicalDetails.column ? `, Column ${technicalDetails.column}` : ''}</div>
                        )}
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    if (typedMessage.type === 'compilation_retry') {
      const { userMessage, message, technicalDetails } = typedMessage;
      const fileName = technicalDetails?.file ? technicalDetails.file.split('/').pop() : null;
      
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-4xl bg-purple-50 border border-purple-200 rounded-xl px-4 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <div className="w-4 h-4 rounded-full border-2 border-purple-500 border-t-transparent animate-spin"></div>
              </div>
              
              <div className="flex-1 space-y-2">
                <div className="text-sm text-purple-900 font-medium">
                  {userMessage || message}
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-xs text-purple-700 bg-purple-100 px-2 py-1 rounded-full">
                    Verifying Fix
                  </div>
                  {fileName && (
                    <div className="text-xs text-purple-600 font-mono">
                      {fileName}
                      {technicalDetails?.line && `:${technicalDetails.line}`}
                    </div>
                  )}
                </div>
                
                {technicalDetails && (
                  <details className="mt-3 group">
                    <summary className="text-xs text-purple-700 cursor-pointer hover:text-purple-800 select-none flex items-center gap-1 [&_svg]:open:rotate-90">
                      <ChevronRight className="h-3 w-3 transition-transform duration-200" />
                      View technical details
                    </summary>
                    <div className="mt-2 p-3 bg-purple-100 rounded-lg border border-purple-200">
                      <div className="text-xs font-mono text-purple-800 space-y-1">
                        {technicalDetails.message && (
                          <div><span className="font-semibold">Verifying:</span> {technicalDetails.message}</div>
                        )}
                        {technicalDetails.file && (
                          <div><span className="font-semibold">File:</span> {technicalDetails.file}</div>
                        )}
                        {technicalDetails.line && (
                          <div><span className="font-semibold">Location:</span> Line {technicalDetails.line}{technicalDetails.column ? `, Column ${technicalDetails.column}` : ''}</div>
                        )}
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    if (typedMessage.type === 'compilation_success') {
      const { userMessage, message, technicalDetails } = typedMessage;
      
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-4xl bg-green-50 border border-green-200 rounded-xl px-4 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <CheckCircle className="h-4 w-4 text-green-600" />
              </div>
              
              <div className="flex-1 space-y-2">
                <div className="text-sm text-green-900 font-medium">
                  {userMessage || message}
                </div>
                
                <div className="text-xs text-green-700 bg-green-100 px-2 py-1 rounded-full inline-block">
                  Compilation Complete
                </div>
                
                {technicalDetails && (
                  <details className="mt-3 group">
                    <summary className="text-xs text-green-700 cursor-pointer hover:text-green-800 select-none flex items-center gap-1 [&_svg]:open:rotate-90">
                      <ChevronRight className="h-3 w-3 transition-transform duration-200" />
                      View summary
                    </summary>
                    <div className="mt-2 p-3 bg-green-100 rounded-lg border border-green-200">
                      <div className="text-xs text-green-800 space-y-1">
                        <div>✓ Components compiled successfully</div>
                        <div>✓ Styles processed and optimized</div>
                        <div>✓ Ready for preview</div>
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }
    }
  }
  
  // Handle string messages (including Claude SDK messages that couldn't be parsed)
  if (!isJsonMessage && typeof rawMessage === 'string') {
    // Working states - show with progress indicator
    if (rawMessage.includes('Resolving') || 
        rawMessage.includes('Applying automatic') ||
        rawMessage.includes('Analyzing') ||
        rawMessage.includes('Fix applied, verifying')) {
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-3xl bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-neutral-400 border-t-transparent animate-spin"></div>
              <div className="text-sm text-neutral-700 font-medium">
                {rawMessage}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    // Success states - show with checkmark
    if (rawMessage.includes('Compilation successful') || 
        rawMessage.includes('Error resolved successfully')) {
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-3xl bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-4 w-4 text-neutral-600" />
              <div className="text-sm text-neutral-700 font-medium">
                {rawMessage}
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    // Error states - show with alert styling
    if (rawMessage.startsWith('Error:') || 
        rawMessage.includes('Build failed:') ||
        rawMessage.includes('Failed to') ||
        rawMessage.includes('Unable to resolve')) {
      return (
        <div className="mb-4 animate-in fade-in-0 duration-300">
          <div className="max-w-3xl bg-neutral-50 border border-neutral-300 rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-4 w-4 text-neutral-600" />
              <div className="text-sm text-neutral-800 leading-relaxed">
                {rawMessage}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Fallback for plain text messages
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className="max-w-3xl bg-neutral-50 rounded-xl px-4 py-3 border border-neutral-100">
          <div className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">
            {rawMessage}
          </div>
        </div>
      </div>
    );
  }
  
  // Handle parsed JSON messages (Claude SDK messages)
  if (isJsonMessage && parsedMessage && typeof parsedMessage === 'object' && 'type' in parsedMessage) {
    const assistantMessage = parsedMessage as AssistantMessage;
    // Helper function to copy message to clipboard
    const copyToClipboard = (text: string) => {
      navigator.clipboard.writeText(text);
    };

    // System initialization message
    if (assistantMessage.type === 'system' && assistantMessage.subtype === 'init') {
    return (
      <div className="text-center py-3 mb-4 animate-in fade-in-0 duration-300">
        <div className="text-xs text-neutral-500 bg-neutral-50 px-4 py-2 rounded-full border border-neutral-200 inline-block">
          Ready to assist
        </div>
      </div>
    );
  }

  // Assistant message
  if (assistantMessage.type === 'assistant' && assistantMessage.message) {
    const content = assistantMessage.message.content || [];
    const textContent = content.find((item) => item.type === 'text')?.text || '';
    const toolUses = content.filter((item) => item.type === 'tool_use');
    
    // Check for TodoWrite tool calls
    const todoWriteTools = toolUses.filter((tool) => tool.name === 'TodoWrite');
    const otherTools = toolUses.filter((tool) => tool.name !== 'TodoWrite');
    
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
          
          {/* Handle TodoWrite tools with simplified notifications */}
          {todoWriteTools.length > 0 && todosFromMessage && (
            <div className="mb-4 animate-in fade-in-0 duration-300">
              <div className="max-w-3xl bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 border-l-4 border-l-blue-500">
                <div className="flex items-center gap-3">
                  <ListTodo className="h-4 w-4 text-blue-600 flex-shrink-0" />
                  <div className="flex-1">
                    {!hasTodos ? (
                      <div className="text-sm text-blue-900 font-medium">
                        📋 Task list created
                      </div>
                    ) : (
                      <div className="text-sm text-blue-900 font-medium">
                        ✓ Tasks updated
                      </div>
                    )}
                    <div className="text-xs text-blue-700 mt-1">
                      View progress below
                    </div>
                  </div>
                </div>
              </div>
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
  if (assistantMessage.type === 'user' && assistantMessage.message?.content) {
    // Only show if technical details are requested
    if (!showTechnicalDetails) return null;
    
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className="max-w-3xl bg-neutral-50 rounded-2xl px-4 py-3 border border-neutral-200">
          <div className="text-xs text-neutral-600 font-medium mb-3">System Response</div>
          {assistantMessage.message.content.map((item, index) => {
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
  if (assistantMessage.type === 'result') {
    const isSuccess = !assistantMessage.is_error;
    
    return (
      <div className="mb-4 animate-in fade-in-0 duration-300">
        <div className={`max-w-2xl rounded-2xl px-4 py-3 border ${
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
          {assistantMessage.duration_ms && (
            <div className="text-xs text-neutral-600 mt-2">
              Completed in {(assistantMessage.duration_ms / 1000).toFixed(1)}s
            </div>
          )}
        </div>
      </div>
    );
  }

  // Fallback for unknown message types
  return (
    <div className="mb-4 animate-in fade-in-0 duration-300">
      <div className="max-w-3xl bg-yellow-50 border border-yellow-200 rounded-2xl px-4 py-3">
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
              onClick={() => copyToClipboard(JSON.stringify(assistantMessage, null, 2))}
              className="absolute top-2 right-2 h-7 px-3 text-yellow-700 hover:text-yellow-800 rounded-lg hover:bg-yellow-200 transition-colors"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <pre className="text-xs text-yellow-800 overflow-x-hidden whitespace-pre-wrap break-words max-w-full bg-yellow-100 p-4 rounded-xl border border-yellow-200">
              {JSON.stringify(assistantMessage, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
  }
  
  // Fallback for any remaining cases
  return (
    <div className="mb-4 animate-in fade-in-0 duration-300">
      <div className="max-w-3xl bg-neutral-50 rounded-xl px-4 py-3 border border-neutral-100">
        <div className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">
          {typeof rawMessage === 'string' ? rawMessage : JSON.stringify(rawMessage)}
        </div>
      </div>
    </div>
  );
}