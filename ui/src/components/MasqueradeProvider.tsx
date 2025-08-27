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
    
    // For now, just update local storage and let components handle the refresh
    // You could add a more sophisticated state management system here if needed
    if (typeof window !== 'undefined') {
      // Give components a moment to update before reloading
      setTimeout(() => {
        window.location.reload();
      }, 100);
    }
  }, []);

  return (
    <MasqueradeContext.Provider value={{ onMasqueradeChange: handleMasqueradeChange }}>
      {children}
    </MasqueradeContext.Provider>
  );
}