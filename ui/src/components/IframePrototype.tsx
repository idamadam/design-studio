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
    
    return {
      width: viewport.width === 'auto' ? '100%' : `${viewport.width}px`,
      height: viewport.height === 'auto' ? '600px' : `${viewport.height}px`,
      maxWidth: '100%',
    };
  };

  return (
    <div className="w-full h-full relative">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white">
          <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
        </div>
      )}
      
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-white">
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
        key={refreshTrigger} // Force iframe reload when refreshTrigger changes
        src={`/api/prototype-preview/${prototypeId}?t=${refreshTrigger || 0}`}
        style={getViewportStyle()}
        className="border rounded-lg"
        sandbox="allow-scripts"
        onLoad={handleLoad}
        onError={handleError}
        title={`Prototype ${prototypeId}`}
      />
    </div>
  );
}