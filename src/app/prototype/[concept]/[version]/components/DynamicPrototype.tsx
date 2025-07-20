'use client';

import dynamic from 'next/dynamic';
import { ViewportSize } from '@/components/ViewportControls';
import { ComponentType } from 'react';
import PrototypeErrorBoundary from '@/components/PrototypeErrorBoundary';

interface DynamicPrototypeProps {
  conceptId: string;
  version: string;
  viewport?: ViewportSize;
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

interface PrototypeComponentProps {
  viewport?: ViewportSize;
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function DynamicPrototype({ conceptId, version, viewport, activeState, stateProps }: DynamicPrototypeProps) {
  const PrototypeComponent = dynamic(
    () => import(`../../../../../../prototypes/${conceptId}/${version}.tsx`)
      .then(mod => mod.default as ComponentType<PrototypeComponentProps>)
      .catch(() => {
        // Return a fallback component if the import fails
        const FallbackComponent = () => (
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold text-neutral-900 mb-4">
              Prototype Component Not Found
            </h2>
            <p className="text-neutral-600 mb-6">
              The prototype component for &quot;{conceptId}/{version}&quot; could not be loaded.
            </p>
          </div>
        );
        FallbackComponent.displayName = 'PrototypeFallback';
        return FallbackComponent as ComponentType<PrototypeComponentProps>;
      }),
    {
      loading: () => (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
        </div>
      ),
      ssr: false
    }
  );

  return (
    <PrototypeErrorBoundary conceptId={conceptId} version={version}>
      <PrototypeComponent 
        viewport={viewport} 
        activeState={activeState}
        stateProps={stateProps}
      />
    </PrototypeErrorBoundary>
  );
}