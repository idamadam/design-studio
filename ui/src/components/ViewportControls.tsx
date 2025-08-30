"use client";

import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Smartphone, Tablet, Monitor } from "lucide-react";

interface ViewportControlsProps {
  onViewportChange: (viewport: ViewportSize) => void;
  initialViewport?: ViewportSize;
  currentViewport?: ViewportSize;
}

export type ViewportSize = 'mobile' | 'tablet' | 'desktop';

const viewportSizes = {
  mobile: { width: 375, height: 667 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1024, height: 768 },
};

const viewportConfig = {
  mobile: {
    icon: Smartphone,
    label: 'Mobile',
    dimensions: '375×667'
  },
  tablet: {
    icon: Tablet,
    label: 'Tablet',
    dimensions: '768×1024'
  },
  desktop: {
    icon: Monitor,
    label: 'Desktop',
    dimensions: '1024×768'
  }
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
      {(Object.keys(viewportConfig) as ViewportSize[]).map((viewport) => {
        const config = viewportConfig[viewport];
        const Icon = config.icon;
        const isActive = activeViewport === viewport;
        
        return (
          <Button
            key={viewport}
            variant={isActive ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => handleViewportChange(viewport)}
            title={`${config.label} (${config.dimensions})`}
            aria-label={`Switch to ${config.label} viewport (${config.dimensions})`}
            aria-pressed={isActive}
          >
            <Icon className="h-4 w-4" />
            <span className="text-xs font-medium">{config.label}</span>
          </Button>
        );
      })}
    </div>
  );
}

export { viewportSizes };