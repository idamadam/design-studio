'use client';

import React, { useState, useEffect } from 'react';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';
import IframePrototype from '@/components/IframePrototype';

interface DatabasePrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
  refreshTrigger?: number;
}

export default function DatabasePrototype({ prototypeId, viewport, refreshTrigger }: DatabasePrototypeProps) {
  const [prototype, setPrototype] = useState<PrototypeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        
        const prototypeData = await apiClient.getPrototype(prototypeId);
        setPrototype(prototypeData);
      } catch (err) {
        console.error('Failed to load prototype:', err);
        setError(err instanceof Error ? err.message : 'Failed to load prototype');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [prototypeId]); // Remove refreshTrigger from dependencies since we're not reloading data

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
      </div>
    );
  }

  if (error || !prototype) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-neutral-900 mb-4">
          {!prototype ? 'Prototype Not Found' : 'Failed to Load Prototype'}
        </h2>
        <p className="text-neutral-600 mb-6">
          {!prototype ? 'No prototype found with this ID' : `Could not load prototype "${prototypeId}"`}
        </p>
        {error && (
          <p className="text-sm text-red-600 bg-red-50 p-4 rounded">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[600px]">
      <IframePrototype prototypeId={prototypeId} viewport={viewport} refreshTrigger={refreshTrigger} />
    </div>
  );
}