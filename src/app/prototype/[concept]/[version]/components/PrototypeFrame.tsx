"use client";

import { ReactNode } from "react";
import { ViewportSize, viewportSizes } from "@/components/ViewportControls";

interface PrototypeFrameProps {
  children: ReactNode;
  viewport: ViewportSize;
  isResponsive: boolean;
  defaultSize?: { width: number; height: number };
}

export default function PrototypeFrame({ 
  children, 
  viewport, 
  isResponsive, 
  defaultSize 
}: PrototypeFrameProps) {
  if (!isResponsive) {
    // Fixed prototype - use default size or natural size
    const frameStyle = defaultSize 
      ? { width: defaultSize.width, height: defaultSize.height }
      : {};
    
    return (
      <div className="flex justify-center">
        <div 
          className="border border-neutral-200 rounded-lg overflow-hidden bg-white shadow-sm"
          style={frameStyle}
        >
          {children}
        </div>
      </div>
    );
  }

  // Responsive prototype - use viewport size
  const size = viewportSizes[viewport];
  
  return (
    <div className="flex justify-center">
      <div 
        className="border border-neutral-200 rounded-lg overflow-hidden bg-white shadow-sm transition-all duration-300 ease-in-out"
        style={{ width: size.width, height: size.height }}
      >
        <div style={{ width: '100%', height: '100%' }}>
          {children}
        </div>
      </div>
    </div>
  );
}