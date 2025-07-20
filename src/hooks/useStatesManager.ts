'use client';

import { useState, useEffect, useCallback } from 'react';
import { PrototypeState } from '@/lib/prototypes';

export interface StatesManagerState {
  activeState: string | null;
  isLeftSidebarOpen: boolean;
  isInitialized: boolean;
}

export function useStatesManager(conceptId: string, version: string, availableStates?: PrototypeState[]) {
  const [activeState, setActiveState] = useState<string | null>(null);
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);

  const storageKey = `design-studio-states-${conceptId}-${version}`;
  const sidebarKey = `design-studio-left-sidebar`;

  // Initialize from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      const sidebarState = localStorage.getItem(sidebarKey);
      
      if (stored) {
        const parsed = JSON.parse(stored);
        // Only set active state if it exists in available states
        if (availableStates?.some(state => state.id === parsed.activeState)) {
          setActiveState(parsed.activeState);
        }
      }
      
      if (sidebarState) {
        setIsLeftSidebarOpen(JSON.parse(sidebarState));
      }
      
      setIsInitialized(true);
    } catch (error) {
      console.warn('Failed to load states from localStorage:', error);
      setIsInitialized(true);
    }
  }, [storageKey, sidebarKey, availableStates]);

  // Persist to localStorage
  useEffect(() => {
    if (!isInitialized) return;
    
    try {
      localStorage.setItem(storageKey, JSON.stringify({ activeState }));
      localStorage.setItem(sidebarKey, JSON.stringify(isLeftSidebarOpen));
    } catch (error) {
      console.warn('Failed to save states to localStorage:', error);
    }
  }, [storageKey, sidebarKey, activeState, isLeftSidebarOpen, isInitialized]);

  const setActiveStateWithValidation = useCallback((stateId: string | null) => {
    if (stateId === null || availableStates?.some(state => state.id === stateId)) {
      setActiveState(stateId);
    }
  }, [availableStates]);

  const toggleLeftSidebar = useCallback(() => {
    setIsLeftSidebarOpen(prev => !prev);
  }, []);

  const getActiveStateProps = useCallback(() => {
    if (!activeState || !availableStates) return undefined;
    const state = availableStates.find(s => s.id === activeState);
    return state?.props;
  }, [activeState, availableStates]);

  return {
    activeState,
    setActiveState: setActiveStateWithValidation,
    isLeftSidebarOpen,
    setIsLeftSidebarOpen,
    toggleLeftSidebar,
    getActiveStateProps,
    isInitialized,
    hasStates: Boolean(availableStates?.length)
  };
}