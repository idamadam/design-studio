'use client';

import LoadingState from '@/components/ui/loading-state';
import Spinner from '@/components/ui/spinner';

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
  const getTitle = () => {
    if (runtimeError.fixing) return 'Working...';
    if (runtimeError.error === true) return "Couldn't fix this automatically";
    return 'Something went wrong';
  };

  const getDescription = () => {
    if (runtimeError.fixing) return '';
    if (runtimeError.error === true) return 'You can try adjusting it manually';
    
    const message = String(runtimeError.message || runtimeError.userMessage || 'Runtime error');
    return message.length > 60 ? message.substring(0, 60) + '...' : message;
  };

  return (
    <LoadingState
      title={getTitle()}
      description={getDescription()}
      showSpinner={!!runtimeError.fixing}
    >
      {!runtimeError.fixing && runtimeError.error !== true && !isHistoricalVersion && (
        <div className="flex justify-center mt-6">
          <button
            onClick={onFixRequest}
            disabled={modifying}
            className="px-6 py-3 bg-orange-600 text-white text-sm rounded-full hover:bg-orange-700 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md disabled:opacity-50"
          >
            {modifying ? (
              <span className="flex items-center space-x-2">
                <Spinner size="sm" />
                <span>Fixing...</span>
              </span>
            ) : (
              'Fix it'
            )}
          </button>
        </div>
      )}

      {runtimeError.error === true && (
        <div className="flex justify-center mt-6">
          <button
            onClick={onDismiss}
            className="px-6 py-3 bg-neutral-900 text-white text-sm rounded-full hover:bg-neutral-800 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md"
          >
            Got it
          </button>
        </div>
      )}
    </LoadingState>
  );
}