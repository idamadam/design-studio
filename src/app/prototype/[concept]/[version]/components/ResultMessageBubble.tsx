"use client";

import { CheckCircle, XCircle } from "lucide-react";
import { MetadataBadges } from "./MetadataBadges";
import { ParsedClaudeMessage } from "./MessageParser";

interface ResultMessageBubbleProps {
  message: ParsedClaudeMessage;
  formatTime: (date: Date) => string;
}

export function ResultMessageBubble({ message, formatTime }: ResultMessageBubbleProps) {
  const isError = message.metadata?.is_error || message.metadata?.subtype === 'error';
  
  return (
    <div className="flex items-start space-x-3">
      <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
        isError ? 'bg-red-100' : 'bg-green-100'
      }`}>
        {isError ? (
          <XCircle className="h-3 w-3 text-red-600" />
        ) : (
          <CheckCircle className="h-3 w-3 text-green-600" />
        )}
      </div>
      
      <div className="flex-1 min-w-0 max-w-[calc(100%-2rem)]">
        <div className={`inline-block p-3 rounded-lg text-sm ${
          isError 
            ? 'bg-red-50 text-red-900 border border-red-200' 
            : 'bg-neutral-100 text-neutral-900'
        }`}>
          {/* Message content with proper text wrapping */}
          <div className="prose prose-sm max-w-none">
            <p className="whitespace-pre-wrap break-words leading-relaxed m-0 overflow-wrap-anywhere">
              {message.content}
            </p>
          </div>
          
          {/* Metadata badges */}
          {message.metadata && (
            <div className="mt-3 pt-2 border-t border-neutral-200">
              <MetadataBadges metadata={message.metadata} compact />
            </div>
          )}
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