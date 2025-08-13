'use client';

import { Loader2 } from 'lucide-react';

interface RuntimeErrorDisplayProps {
  runtimeError: Record<string, unknown>;
  modifying: boolean;
  onFixRequest: () => void;
  onDismiss: () => void;
  isHistoricalVersion?: boolean;
}

export default function RuntimeErrorDisplay({ 
  runtimeError, 
  modifying, 
  onFixRequest,
  onDismiss,
  isHistoricalVersion = false
}: RuntimeErrorDisplayProps) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-2xl space-y-6 p-8">
        <div className="flex justify-center">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
            runtimeError.fixing 
              ? 'bg-neutral-100' 
              : runtimeError.error === true 
                ? 'bg-red-100'
                : 'bg-orange-100'
          }`}>
            {runtimeError.fixing ? (
              <Loader2 className="h-5 w-5 text-neutral-600 animate-spin" />
            ) : (
              <svg className={`h-5 w-5 ${runtimeError.error === true ? 'text-red-600' : 'text-orange-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            )}
          </div>
        </div>

        <div className="text-center space-y-4">
          <h2 className="text-xl font-semibold text-neutral-900">
            {runtimeError.fixing 
              ? 'Working...' 
              : runtimeError.error === true 
                ? "Couldn't fix this automatically"
                : 'Something went wrong'
            }
          </h2>
          
          <div className="text-sm text-neutral-600 space-y-2">
            <p className="font-medium">
              {runtimeError.fixing 
                ? ''
                : runtimeError.error === true 
                  ? 'You can try adjusting it manually'
                  : String(runtimeError.message || runtimeError.userMessage || 'Runtime error').substring(0, 60) + (String(runtimeError.message || runtimeError.userMessage || '').length > 60 ? '...' : '')
              }
            </p>
          </div>
        </div>

        {!runtimeError.fixing && runtimeError.error !== true && !isHistoricalVersion && (
          <div className="flex justify-center space-x-3">
            <button
              onClick={onFixRequest}
              disabled={modifying}
              className="px-6 py-3 bg-orange-600 text-white text-sm rounded-full hover:bg-orange-700 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md disabled:opacity-50"
            >
              {modifying ? (
                <span className="flex items-center space-x-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Fixing...</span>
                </span>
              ) : (
                'Fix it'
              )}
            </button>
          </div>
        )}

        {runtimeError.error === true && (
          <div className="flex justify-center space-x-3">
            <button
              onClick={onDismiss}
              className="px-6 py-3 bg-neutral-900 text-white text-sm rounded-full hover:bg-neutral-800 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md"
            >
              Got it
            </button>
          </div>
        )}
      </div>
    </div>
  );
}