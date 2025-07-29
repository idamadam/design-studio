"use client";

import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Smartphone, Tablet, Monitor, MonitorSpeaker } from "lucide-react";

interface ViewportControlsProps {
  onViewportChange: (viewport: ViewportSize) => void;
  initialViewport?: ViewportSize;
  currentViewport?: ViewportSize;
}

export type ViewportSize = 'mobile' | 'tablet' | 'desktop' | 'large';

const viewportSizes = {
  mobile: { width: 375, height: 667 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1024, height: 768 },
  large: { width: 2560, height: 1080 }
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
  },
  large: {
    icon: MonitorSpeaker,
    label: 'Large',
    dimensions: '2560×1080'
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
            variant={isActive ? 'default' : 'ghost'}
            size="sm"
            onClick={() => handleViewportChange(viewport)}
            className={`
              flex items-center gap-1 px-3 h-8 transition-all duration-200
              ${isActive 
                ? 'bg-blue-600 text-white shadow-sm border-blue-600' 
                : 'hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900'
              }
            `}
            title={`${config.label} (${config.dimensions})`}
          >
            <Icon className="h-3 w-3" />
            <span className="text-xs font-medium">{config.label}</span>
          </Button>
        );
      })}
      
      {/* Current Viewport Indicator */}
      <div className="ml-2 text-xs text-neutral-500 font-mono">
        {viewportConfig[activeViewport].dimensions}
      </div>
    </div>
  );
}

export { viewportSizes };