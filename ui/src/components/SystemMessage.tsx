'use client';

import React from 'react';

interface SystemMessageProps {
  message: string;
  isLastMessage?: boolean;
}

export default function SystemMessage({ message, isLastMessage = false }: SystemMessageProps) {
  return (
    <div className="mb-4 animate-in fade-in-0 duration-300">
      <div className={`max-w-3xl bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 ${isLastMessage ? 'shimmer' : ''}`}>
        <div className="text-sm text-neutral-700 leading-relaxed">
          {message}
        </div>
      </div>
    </div>
  );
}