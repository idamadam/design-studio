"use client";

import { useState, useEffect } from "react";
import { Button } from "./ui/button";

interface ViewportControlsProps {
  onViewportChange: (viewport: ViewportSize) => void;
  initialViewport?: ViewportSize;
  currentViewport?: ViewportSize;
}

export type ViewportSize = 'mobile' | 'desktop' | 'large';

const viewportSizes = {
  mobile: { width: 375, height: 667 },
  desktop: { width: 1024, height: 768 },
  large: { width: 2560, height: 1080 }
};

export default function ViewportControls({ onViewportChange, initialViewport = 'desktop', currentViewport }: ViewportControlsProps) {
  const [activeViewport, setActiveViewport] = useState<ViewportSize>(currentViewport || initialViewport);

  useEffect(() => {
    if (currentViewport) {
      setActiveViewport(currentViewport);
    }
  }, [currentViewport]);

  const handleViewportChange = (viewport: ViewportSize) => {
    setActiveViewport(viewport);
    onViewportChange(viewport);
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        variant={activeViewport === 'mobile' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => handleViewportChange('mobile')}
        className="p-2 h-8 w-8"
      >
        📱
      </Button>
      <Button
        variant={activeViewport === 'desktop' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => handleViewportChange('desktop')}
        className="p-2 h-8 w-8"
      >
        💻
      </Button>
      <Button
        variant={activeViewport === 'large' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => handleViewportChange('large')}
        className="p-2 h-8 w-8"
      >
        🖥️
      </Button>
    </div>
  );
}

export { viewportSizes };