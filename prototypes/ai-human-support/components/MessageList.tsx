'use client';

import { CustomerMessage } from '../v5';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Bot, User, Package, FileText, Brain } from 'lucide-react';

interface MessageListProps {
  messages: CustomerMessage[];
  selectedMessage?: CustomerMessage;
  onSelectMessage: (message: CustomerMessage) => void;
  currentQueue: 'quick' | 'deep';
  quickWinCount: number;
  deepWorkCount: number;
  onQueueChange: (queue: 'quick' | 'deep') => void;
}

export function MessageList({
  messages,
  selectedMessage,
  onSelectMessage,
  currentQueue,
  quickWinCount,
  deepWorkCount,
  onQueueChange
}: MessageListProps) {
  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getTriageDisplay = (aiTriage: string) => {
    return aiTriage === 'auto' 
      ? { color: 'text-emerald-600', label: 'AI ready', icon: Bot }
      : { color: 'text-amber-600', label: 'You needed', icon: User };
  };

  const getContextIcon = (type: string) => {
    switch(type) {
      case 'order': return Package;
      case 'policy': return FileText;
      case 'account': return User;
      default: return Brain;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Queue Selector */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex rounded-lg border border-gray-200 p-1">
          <button
            onClick={() => onQueueChange('quick')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md transition-colors ${
              currentQueue === 'quick'
                ? 'bg-emerald-50 text-emerald-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Bot className="h-4 w-4" />
            <span className="text-sm font-medium">Quick Wins</span>
            {quickWinCount > 0 && (
              <span className="bg-emerald-500 text-white text-xs rounded-full px-2 py-0.5">
                {quickWinCount}
              </span>
            )}
          </button>
          <button
            onClick={() => onQueueChange('deep')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md transition-colors ${
              currentQueue === 'deep'
                ? 'bg-amber-50 text-amber-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <User className="h-4 w-4" />
            <span className="text-sm font-medium">Deep Work</span>
            {deepWorkCount > 0 && (
              <span className="bg-amber-500 text-white text-xs rounded-full px-2 py-0.5">
                {deepWorkCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-gray-400 mb-2">
              {currentQueue === 'quick' ? <Bot className="h-8 w-8 mx-auto" /> : <User className="h-8 w-8 mx-auto" />}
            </div>
            <p className="text-sm text-gray-500">
              No {currentQueue === 'quick' ? 'quick wins' : 'deep work'} messages
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const triage = getTriageDisplay(message.aiTriage);
            const ContextIcon = getContextIcon(message.contextInfo?.type || 'unknown');
            const isSelected = selectedMessage?.id === message.id;
            
            return (
              <Card
                key={message.id}
                className={`cursor-pointer transition-all duration-200 hover:shadow-md ${
                  isSelected ? 'ring-2 ring-blue-500 shadow-md' : ''
                }`}
                onClick={() => onSelectMessage(message)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarFallback className="bg-blue-100 text-blue-700 text-xs">
                        {message.customer.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-sm text-gray-900 truncate">
                          {message.customer}
                        </p>
                        <Badge className={`${getPriorityColor(message.priority)} text-xs flex-shrink-0`}>
                          {message.priority}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500 mb-2">{message.timestamp}</p>
                      <p className="text-sm text-gray-700 line-clamp-2 mb-2">
                        {message.message}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {message.category}
                        </Badge>
                        <div className={`flex items-center gap-1 text-xs ${triage.color}`}>
                          <triage.icon className="h-3 w-3" />
                          <span>{triage.label}</span>
                        </div>
                        {message.contextInfo && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <ContextIcon className="h-3 w-3" />
                            <span className="truncate">{message.contextInfo.value || 'Context'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}