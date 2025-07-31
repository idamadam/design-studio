'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

export type AIFocusStatus = 'initial' | 'modifying' | 'done';

export interface AIFocusState {
  status: AIFocusStatus;
  message: string;
}

export interface AIFocusContextType {
  aiFocus: Record<string, AIFocusState>;
  setFocus: (id: string, state: AIFocusState) => void;
  resetFocus: (id: string) => void;
}

const AIFocusContext = createContext<AIFocusContextType | undefined>(undefined);

export function useAIFocus() {
  const context = useContext(AIFocusContext);
  if (!context) {
    throw new Error('useAIFocus must be used within an AIFocusProvider');
  }
  return context;
}

interface AIFocusProviderProps {
  children: ReactNode;
}

export function AIFocusProvider({ children }: AIFocusProviderProps) {
  const [aiFocus, setAIFocus] = useState<Record<string, AIFocusState>>({});

  const setFocus = (id: string, state: AIFocusState) => {
    setAIFocus(prev => ({
      ...prev,
      [id]: state
    }));
  };

  const resetFocus = (id: string) => {
    setAIFocus(prev => ({
      ...prev,
      [id]: { status: 'initial', message: '' }
    }));
  };

  return (
    <AIFocusContext.Provider value={{ aiFocus, setFocus, resetFocus }}>
      {children}
    </AIFocusContext.Provider>
  );
}