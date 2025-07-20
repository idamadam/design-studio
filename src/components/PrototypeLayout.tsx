"use client";

import { ReactNode } from "react";
import Toolbar from "./Toolbar";
import { ViewportSize } from "./ViewportControls";

interface PrototypeLayoutProps {
  children: ReactNode;
  onViewportChange?: (viewport: ViewportSize) => void;
  currentViewport?: ViewportSize;
  onFullscreenToggle?: () => void;
  isFullscreen?: boolean;
}

export default function PrototypeLayout({ 
  children, 
  onViewportChange, 
  currentViewport, 
  onFullscreenToggle, 
  isFullscreen 
}: PrototypeLayoutProps) {
  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <Toolbar 
        onViewportChange={onViewportChange} 
        currentViewport={currentViewport}
        onFullscreenToggle={onFullscreenToggle}
        isFullscreen={isFullscreen}
      />
      <main className="flex-1 mx-auto max-w-7xl px-4 py-8">
        {children}
      </main>
    </div>
  );
}