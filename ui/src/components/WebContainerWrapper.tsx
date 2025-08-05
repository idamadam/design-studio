'use client';

import dynamic from 'next/dynamic';
import { ViewportSize } from '@/components/ViewportControls';

// Modern ESM-based renderer (default)
const ModernPrototypeRenderer = dynamic(
  () => import('@/components/ModernPrototypeRenderer'),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center space-y-6">
            <div className="relative">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-sm">
                <div className="animate-spin h-8 w-8 border-2 border-white/30 border-t-white rounded-full" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-xl font-semibold text-neutral-900">Modern renderer loading</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                ⚡ Instant loading with ESM modules
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }
);

// Legacy WebContainer renderer (fallback)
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
              <h2 className="text-xl font-semibold text-neutral-900">Preparing workspace</h2>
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
  // Feature flag: Use modern renderer by default
  // Can be controlled via environment variable or user preference
  const useModernRenderer = process.env.NEXT_PUBLIC_USE_MODERN_RENDERER !== 'false';
  
  // Future: Add fallback logic if modern renderer fails
  // For now, always use modern renderer
  if (useModernRenderer) {
    return <ModernPrototypeRenderer {...props} />;
  }
  
  // Fallback to WebContainer (legacy)
  return <WebContainerPrototype {...props} />;
}