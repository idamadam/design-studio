"use client";

import { ReactNode, useRef, useEffect } from "react";
import { ViewportSize, viewportSizes } from "@/components/ViewportControls";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface PrototypeFrameProps {
  children: ReactNode;
  viewport: ViewportSize;
  isResponsive: boolean;
  defaultSize?: { width: number; height: number };
  isFullscreen?: boolean;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  onExitFullscreen?: () => void;
  compareMode?: boolean;
}

export default function PrototypeFrame({ 
  children, 
  viewport, 
  isResponsive, 
  defaultSize,
  isFullscreen,
  onFullscreenChange,
  onExitFullscreen,
  compareMode = false
}: PrototypeFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      onFullscreenChange?.(isCurrentlyFullscreen);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [onFullscreenChange]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.fullscreenElement) {
        document.exitFullscreen();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
  if (!isResponsive) {
    // Fixed prototype - use default size or natural size
    const frameStyle = defaultSize 
      ? { width: defaultSize.width, height: defaultSize.height }
      : {};
    
    const frameClasses = isFullscreen 
      ? "fixed inset-0 z-50 bg-white flex items-center justify-center"
      : "flex justify-center";
    
    const innerClasses = isFullscreen 
      ? "w-full h-full bg-white flex items-center justify-center"
      : "border border-neutral-200 rounded-lg overflow-hidden bg-white shadow-sm";
    
    return (
      <div className={frameClasses}>
        {isFullscreen && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onExitFullscreen}
            className="fixed top-4 right-4 z-60 p-2 h-10 w-10 bg-white/90 hover:bg-white shadow-lg border"
            title="Exit fullscreen"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
        <div 
          ref={frameRef}
          className={innerClasses}
          style={isFullscreen ? {} : frameStyle}
        >
          <div style={{ width: '100%', height: '100%', overflow: 'auto' }}>
            {children}
          </div>
        </div>
      </div>
    );
  }

  // Responsive prototype - use viewport size
  const size = viewportSizes[viewport];
  
  const frameClasses = isFullscreen 
    ? "fixed inset-0 z-50 bg-white flex items-center justify-center"
    : viewport === 'large' && !compareMode
    ? "w-full h-full flex items-center justify-center"
    : "flex justify-center";
  
  const innerClasses = isFullscreen 
    ? "w-full h-full bg-white"
    : viewport === 'large' && !compareMode
    ? "border border-neutral-200 rounded-lg overflow-hidden bg-white shadow-sm transition-all duration-300 ease-in-out w-full h-full"
    : "border border-neutral-200 rounded-lg overflow-hidden bg-white shadow-sm transition-all duration-300 ease-in-out";
  
  const innerStyle = isFullscreen 
    ? { width: '100%', height: '100%' }
    : compareMode 
    ? { width: '100%', height: '500px' } // Fixed height for compare mode
    : viewport === 'large'
    ? { 
        width: 'calc(100vw - 40rem - 12rem - 2rem)', // Full viewport width minus sidebars (40rem) + content padding (12rem) + card margin (2rem)
        height: 'calc(100vh - 8rem)' // Full height minus combined top elements
      }
    : { width: size.width, height: size.height };
  
  return (
    <div className={frameClasses}>
      {isFullscreen && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onExitFullscreen}
          className="fixed top-4 right-4 z-60 p-2 h-10 w-10 bg-white/90 hover:bg-white shadow-lg border"
          title="Exit fullscreen"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
      <div 
        ref={frameRef}
        className={innerClasses}
        style={innerStyle}
      >
        <div 
          style={{ 
            width: '100%', 
            height: '100%', 
            overflow: 'auto',
            transform: compareMode ? 'scale(0.8)' : 'none',
            transformOrigin: 'top left'
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}