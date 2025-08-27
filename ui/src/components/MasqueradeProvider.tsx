"use client";

import React, { createContext, useContext, useCallback, ReactNode } from 'react';

interface MasqueradeContextType {
  onMasqueradeChange: (userId: string | null) => void;
}

const MasqueradeContext = createContext<MasqueradeContextType | undefined>(undefined);

export function useMasqueradeContext() {
  const context = useContext(MasqueradeContext);
  if (context === undefined) {
    throw new Error('useMasqueradeContext must be used within a MasqueradeProvider');
  }
  return context;
}

interface MasqueradeProviderProps {
  children: ReactNode;
}

export function MasqueradeProvider({ children }: MasqueradeProviderProps) {
  const handleMasqueradeChange = useCallback((userId: string | null) => {
    console.log(`🎭 Masquerade changed to: ${userId || 'none'}`);
    
    // Refresh the page to reload all data with new user context
    // This is simpler than managing state across all components
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  return (
    <MasqueradeContext.Provider value={{ onMasqueradeChange: handleMasqueradeChange }}>
      {children}
    </MasqueradeContext.Provider>
  );
}