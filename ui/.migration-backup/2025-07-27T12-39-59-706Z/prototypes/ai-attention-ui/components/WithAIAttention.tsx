'use client';

import React, { ReactNode } from 'react';
import { useAIFocus, AIFocusState } from './AIFocusProvider';

interface WithAIAttentionProps {
  id: string;
  children: (state: AIFocusState) => ReactNode;
}

export function WithAIAttention({ id, children }: WithAIAttentionProps) {
  const { aiFocus } = useAIFocus();
  const state = aiFocus[id] || { status: 'initial', message: '' };

  return (
    <div className="relative group">
      {/* Glowing border when modifying */}
      {state.status === 'modifying' && (
        <div className="absolute -inset-1 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg blur-sm opacity-75 animate-pulse" />
      )}
      
      {/* Tooltip for current AI action */}
      {state.status === 'modifying' && state.message && (
        <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 z-50">
          <div className="bg-black text-white text-xs px-3 py-1 rounded-md whitespace-nowrap shadow-lg">
            {state.message}
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-black" />
          </div>
        </div>
      )}
      
      {/* Main content with state-aware styling */}
      <div className={`relative ${state.status === 'modifying' ? 'border-2 border-dashed border-purple-300' : ''}`}>
        {children(state)}
      </div>
    </div>
  );
}