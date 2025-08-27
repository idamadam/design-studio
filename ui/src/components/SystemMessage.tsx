'use client';

import React from 'react';

interface SystemMessageProps {
  message: string;
  isLastMessage?: boolean;
  isLastToolCall?: boolean;
}

export default function SystemMessage({ message, isLastMessage = false, isLastToolCall = false }: SystemMessageProps) {
  // Apply shimmer if this is the last tool call (SystemMessage = tool calls, compilation, etc.)
  const shouldShimmer = isLastToolCall;
  
  return (
    <div className="mb-4 animate-in fade-in-0 duration-300">
      <div className={`max-w-3xl bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 ${shouldShimmer ? 'shimmer' : ''}`}>
        <div className="text-sm text-neutral-700 leading-relaxed">
          {message}
        </div>
      </div>
    </div>
  );
}