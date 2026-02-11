'use client';

import React from 'react';
import { type LucideIcon } from 'lucide-react';

interface SystemMessageProps {
  message: string;
  isLastMessage?: boolean;
  isLastToolCall?: boolean;
  icon?: LucideIcon;
  iconClassName?: string;
}

export default function SystemMessage({ 
  message, 
  isLastMessage: _isLastMessage = false, 
  isLastToolCall = false,
  icon: Icon,
  iconClassName = 'text-neutral-500'
}: SystemMessageProps) {
  // Apply shimmer if this is the last tool call (SystemMessage = tool calls, compilation, etc.)
  const shouldShimmer = isLastToolCall;
  
  return (
    <div className="mb-3 animate-in fade-in-0 duration-300">
      <div className="flex items-center gap-2 max-w-3xl">
        {Icon && <Icon className={`w-4 h-4 flex-shrink-0 ${iconClassName}`} />}
        <div className={`text-sm text-semibold text-neutral-600 leading-relaxed ${shouldShimmer ? 'shimmer' : ''}`}>
          {message}
        </div>
      </div>
    </div>
  );
}