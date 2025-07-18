'use client';

import { useState, useEffect } from 'react';
import { ViewportSize } from '@/components/ViewportControls';

const VIEWPORT_STORAGE_KEY = 'design-studio-viewport';

export function useViewportPersistence(defaultViewport: ViewportSize = 'desktop') {
  const [viewport, setViewport] = useState<ViewportSize>(defaultViewport);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // Load viewport preference from localStorage
    const savedViewport = localStorage.getItem(VIEWPORT_STORAGE_KEY);
    if (savedViewport && (savedViewport === 'mobile' || savedViewport === 'desktop' || savedViewport === 'large')) {
      setViewport(savedViewport as ViewportSize);
    }
    setIsInitialized(true);
  }, []);

  const updateViewport = (newViewport: ViewportSize) => {
    setViewport(newViewport);
    localStorage.setItem(VIEWPORT_STORAGE_KEY, newViewport);
  };

  return {
    viewport,
    setViewport: updateViewport,
    isInitialized
  };
}