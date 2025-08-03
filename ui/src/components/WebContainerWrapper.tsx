'use client';

import dynamic from 'next/dynamic';
import { ViewportSize } from '@/components/ViewportControls';

// Dynamically import WebContainer with no SSR
const WebContainerPrototype = dynamic(
  () => import('@/components/WebContainerPrototype'),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center space-y-4">
            <div className="relative">
              <div className="animate-spin h-12 w-12 border-3 border-neutral-200 border-t-neutral-900 rounded-full" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-6 w-6 bg-neutral-900 rounded-full animate-pulse" />
              </div>
            </div>
            <h2 className="text-xl font-semibold text-neutral-900">Loading WebContainer</h2>
            <p className="text-sm text-neutral-600 text-center">
              Initializing browser-based development environment...
            </p>
          </div>
        </div>
      </div>
    )
  }
);

interface WebContainerWrapperProps {
  prototypeId: string;
  viewport?: ViewportSize;
  onWebContainerReady?: (writeFile: (filePath: string, content: string) => Promise<void>) => void;
  onRuntimeError?: (errorMessage: string, suggestedFix?: string) => void;
}

export default function WebContainerWrapper(props: WebContainerWrapperProps) {
  return <WebContainerPrototype {...props} />;
}