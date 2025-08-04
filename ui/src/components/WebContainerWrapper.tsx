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
          <div className="flex flex-col items-center space-y-6">
            <div className="relative">
              <div className="w-16 h-16 bg-neutral-100/80 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-sm border border-neutral-200/50">
                <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-xl font-semibold text-neutral-900">Preparing your workspace</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Setting up your creative environment
              </p>
            </div>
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