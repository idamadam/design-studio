'use client';

import React, { useState } from 'react';
import { ViewportSize } from '@/components/ViewportControls';

interface IframePrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
  refreshTrigger?: number;
}

export default function IframePrototype({ prototypeId, viewport, refreshTrigger }: IframePrototypeProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const handleLoad = () => {
    setLoading(false);
    setError(false);
  };

  const handleError = () => {
    setLoading(false);
    setError(true);
  };

  // Get viewport dimensions
  const getViewportStyle = () => {
    if (!viewport) return { width: '100%', height: '600px' };
    
    const viewportSizes = {
      mobile: { width: 375, height: 667 },
      tablet: { width: 768, height: 1024 },
      desktop: { width: 1024, height: 768 },
      large: { width: 2560, height: 1080 }
    };
    
    const dimensions = viewportSizes[viewport as keyof typeof viewportSizes];
    
    if (!dimensions) return { width: '100%', height: '600px' };
    
    return {
      width: `${dimensions.width}px`,
      height: `${dimensions.height}px`,
      maxWidth: '100%',
      maxHeight: '100%',
    };
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-4">
      <div className="relative" style={getViewportStyle()}>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white rounded-lg">
            <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-white rounded-lg">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-red-600 mb-2">
                Failed to Load Prototype
              </h3>
              <p className="text-gray-600">
                There was an error rendering the prototype.
              </p>
            </div>
          </div>
        )}

        <iframe
          key={refreshTrigger}
          src={`/api/prototype-preview/${prototypeId}?t=${refreshTrigger || 0}`}
          className="w-full h-full border rounded-lg shadow-lg transition-all duration-300 ease-in-out"
          sandbox="allow-scripts"
          onLoad={handleLoad}
          onError={handleError}
          title={`Prototype ${prototypeId}`}
        />
      </div>
    </div>
  );
}