'use client';

import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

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

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="text-center max-w-lg mx-auto p-8">
        <div className="mb-6">
          {isNetworkError ? (
            <div className="w-12 h-12 mx-auto mb-4 bg-yellow-100 rounded-full flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="w-12 h-12 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
              <span className="text-red-600 text-xl">!</span>
            </div>
          )}
        </div>

        <h1 className="text-2xl font-bold text-neutral-900 mb-3">
          {isNetworkError ? 'Connection Issue' : isNotFound ? 'Prototype Not Found' : 'Unable to Load'}
        </h1>

        <p className="text-neutral-600 mb-8 text-base leading-relaxed">
          {isNetworkError
            ? 'Having trouble connecting to the server. Please check your connection and try again.'
            : isNotFound
            ? `The prototype "${prototypeId}" doesn't exist or may have been removed.`
            : error || 'An error occurred while loading the prototype.'
          }
        </p>

        <div className="flex flex-col gap-3">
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
      </div>
    </div>
  );
}