'use client';

import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import LoadingState from '@/components/ui/loading-state';

interface PrototypeErrorDisplayProps {
  error: string | null;
  prototypeId: string | string[] | undefined;
  prototype: { version_count?: number } | null;
  isCreating: boolean;
  router: AppRouterInstance;
}

export default function PrototypeErrorDisplay({ 
  error, 
  prototypeId, 
  prototype, 
  isCreating, 
  router 
}: PrototypeErrorDisplayProps) {
  const isNetworkError = error?.includes('Failed to fetch') || error?.includes('Network');
  const isNotFound = error?.includes('404') || (!error && !prototype && !isCreating);

  const getTitle = () => {
    if (isNetworkError) return 'Connection Issue';
    if (isNotFound) return 'Prototype Not Found';
    return 'Unable to Load';
  };

  const getDescription = () => {
    if (isNetworkError) return 'Having trouble connecting to the server. Please check your connection and try again.';
    if (isNotFound) return `The prototype "${prototypeId}" doesn't exist or may have been removed.`;
    return error || 'An error occurred while loading the prototype.';
  };

  return (
    <div className="min-h-screen bg-white">
      <LoadingState
        title={getTitle()}
        description={getDescription()}
        showSpinner={isNetworkError}
      >
        <div className="flex flex-col gap-3 mt-6">
          {isNetworkError && (
            <Button 
              onClick={() => window.location.reload()}
              className="flex items-center justify-center space-x-2 bg-neutral-900 hover:bg-neutral-800 px-6 py-3 rounded-full hover:scale-105 transition-all duration-200 shadow-sm hover:shadow-lg hover:shadow-neutral-900/20"
            >
              <span>Try Again</span>
            </Button>
          )}
          <Button 
            variant={isNetworkError ? "outline" : "default"}
            onClick={() => router.push('/studio')}
            className="flex items-center justify-center space-x-2 px-6 py-3 rounded-full hover:scale-105 transition-all duration-200"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Back to Gallery</span>
          </Button>
        </div>
      </LoadingState>
    </div>
  );
}