'use client';

import { CustomerMessage } from '../v5';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bot, User, Package, FileText, Brain, Edit3, Send, X, Check } from 'lucide-react';

interface MessageDetailsProps {
  message: CustomerMessage;
  onEditAction: (message: CustomerMessage) => void;
  onPrimaryAction: (message: CustomerMessage) => void;
  onSecondaryAction: (message: CustomerMessage) => void;
  isProcessing?: boolean;
}

export function MessageDetails({
  message,
  onEditAction,
  onPrimaryAction,
  onSecondaryAction,
  isProcessing = false
}: MessageDetailsProps) {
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

  const getContextDisplay = (contextInfo?: CustomerMessage['contextInfo']) => {
    if (!contextInfo) return null;
    
    const Icon = getContextIcon(contextInfo.type);
    
    switch(contextInfo.type) {
      case 'order':
        return {
          icon: Icon,
          label: contextInfo.value,
          color: 'bg-blue-50 text-blue-700 border-blue-200'
        };
      case 'policy':
        return {
          icon: Icon,
          label: contextInfo.value,
          color: 'bg-green-50 text-green-700 border-green-200'
        };
      case 'account':
        return {
          icon: Icon,
          label: 'Account Info',
          color: 'bg-purple-50 text-purple-700 border-purple-200'
        };
      default:
        return {
          icon: Icon,
          label: 'Unknown Context',
          color: 'bg-gray-50 text-gray-700 border-gray-200'
        };
    }
  };

  const triage = getTriageDisplay(message.aiTriage);
  const context = getContextDisplay(message.contextInfo);
  const isAIReady = message.aiTriage === 'auto';

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-blue-100 text-blue-700">
                {message.customer.split(' ').map(n => n[0]).join('')}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="font-semibold text-lg text-gray-900">{message.customer}</h2>
              <p className="text-sm text-gray-500">{message.timestamp}</p>
            </div>
          </div>
          <Badge className={`${getPriorityColor(message.priority)} text-sm`}>
            {message.priority}
          </Badge>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="text-sm">
            {message.category}
          </Badge>
          <div className={`flex items-center gap-2 text-sm font-medium ${triage.color}`}>
            <triage.icon className="h-4 w-4" />
            <span>{triage.label}</span>
          </div>
          {context && (
            <div className={`flex items-center gap-2 px-3 py-1 rounded-md border text-sm ${context.color}`}>
              <context.icon className="h-4 w-4" />
              <span>{context.label}</span>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Customer Message */}
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium text-gray-900 mb-2">Customer Message</h3>
            <p className="text-gray-700 leading-relaxed">{message.message}</p>
          </CardContent>
        </Card>

        {/* AI Analysis */}
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <h3 className="font-medium text-blue-900 mb-2">AI Analysis</h3>
            <p className="text-blue-800 text-sm leading-relaxed">{message.aiReasoning}</p>
          </CardContent>
        </Card>

        {/* AI Suggested Action */}
        {message.aiAction && (
          <Card className="bg-emerald-50 border-emerald-200">
            <CardContent className="p-4">
              <h3 className="font-medium text-emerald-900 mb-2">Suggested Action</h3>
              <p className="text-emerald-800 text-sm leading-relaxed">{message.aiAction}</p>
            </CardContent>
          </Card>
        )}

        {/* Context Information */}
        {message.contextInfo && message.contextInfo.details && (
          <Card className="bg-gray-50 border-gray-200">
            <CardContent className="p-4">
              <h3 className="font-medium text-gray-900 mb-2">Context Details</h3>
              <p className="text-gray-700 text-sm">{message.contextInfo.details}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Actions */}
      <div className="p-6 border-t border-gray-200 bg-white">
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onSecondaryAction(message)}
            disabled={isProcessing}
          >
            <X className="h-4 w-4 mr-2" />
            {isAIReady ? 'Skip' : 'Skip'}
          </Button>
          
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onEditAction(message)}
            disabled={isProcessing}
          >
            <Edit3 className="h-4 w-4 mr-2" />
            {isAIReady ? 'Edit Response' : 'Handle It'}
          </Button>
          
          <Button
            className={`flex-1 text-white ${
              isAIReady
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
            onClick={() => onPrimaryAction(message)}
            disabled={isProcessing}
          >
            {isAIReady ? (
              <>
                <Send className="h-4 w-4 mr-2" />
                Send Response
              </>
            ) : (
              <>
                <User className="h-4 w-4 mr-2" />
                Take Over
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}