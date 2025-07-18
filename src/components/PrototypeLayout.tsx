"use client";

import { ReactNode } from "react";
import Toolbar from "./Toolbar";
import { ViewportSize } from "./ViewportControls";

interface PrototypeLayoutProps {
  children: ReactNode;
  onViewportChange?: (viewport: ViewportSize) => void;
  currentViewport?: ViewportSize;
}

export default function PrototypeLayout({ children, onViewportChange, currentViewport }: PrototypeLayoutProps) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Toolbar onViewportChange={onViewportChange} currentViewport={currentViewport} />
      <main className="mx-auto max-w-7xl px-4 py-8">
        {children}
      </main>
    </div>
  );
}