'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Bot, Settings, Code, FileEdit, Eye } from 'lucide-react';

export type MessageRole = 'user' | 'ai' | 'plan' | 'tool' | 'working';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  isComplete?: boolean;
  toolName?: string;
}

interface ChatSidebarProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
}

function WorkingIndicator({ toolName, isComplete }: { toolName?: string; isComplete?: boolean }) {
  const getToolIcon = (tool?: string) => {
    switch (tool) {
      case 'edit': return FileEdit;
      case 'analyze': return Eye;
      case 'configure': return Settings;
      default: return Code;
    }
  };

  const Icon = getToolIcon(toolName);

  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
      isComplete 
        ? 'bg-green-50 text-green-700 border border-green-200' 
        : 'bg-blue-50 text-blue-700 border border-blue-200'
    }`}>
      <Icon className={`w-4 h-4 ${!isComplete ? 'animate-pulse' : ''}`} />
      <span className={`font-medium ${!isComplete ? 'animate-pulse' : ''}`}>
        {isComplete ? '✓ ' : ''}
        {toolName ? `${toolName}: ` : ''}
        <span className="font-normal">applying changes...</span>
      </span>
      {!isComplete && (
        <div className="flex gap-1">
          <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce"></div>
          <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
          <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
        </div>
      )}
    </div>
  );
}

export function ChatSidebar({ messages, onSendMessage }: ChatSidebarProps) {
  const [inputValue, setInputValue] = useState('');

  const handleSend = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue.trim());
      setInputValue('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  const isUserMessage = (role: MessageRole) => role === 'user';
  const isSystemMessage = (role: MessageRole) => role === 'plan' || role === 'tool';
  const isWorkingMessage = (role: MessageRole) => role === 'working';

  return (
    <div className="w-80 h-full flex flex-col bg-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
          <Bot className="w-4 h-4 text-gray-600" />
          AI Assistant
        </div>
      </div>
      
      {/* Messages */}
      <ScrollArea className="flex-1 px-4 py-2">
        <div className="space-y-3">
          {messages.map((message) => (
            <div key={message.id} className="group">
              {isWorkingMessage(message.role) ? (
                <WorkingIndicator 
                  toolName={message.toolName} 
                  isComplete={message.isComplete}
                />
              ) : isSystemMessage(message.role) ? (
                <div className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded text-center">
                  {message.role === 'plan' ? 'Planning...' : 'Using tool'}
                </div>
              ) : (
                <div className={`flex ${isUserMessage(message.role) ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm ${
                      isUserMessage(message.role)
                        ? 'bg-blue-500 text-white rounded-br-md'
                        : 'bg-gray-100 text-gray-900 rounded-bl-md'
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-4">
        <div className="flex gap-2 items-end">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message..."
            className="flex-1 border-gray-200 rounded-full px-4 py-2 focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
          <Button 
            onClick={handleSend} 
            size="sm" 
            className="rounded-full w-8 h-8 p-0 bg-blue-500 hover:bg-blue-600"
            disabled={!inputValue.trim()}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}