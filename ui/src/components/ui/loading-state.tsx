'use client';

import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  title: string;
  description?: string;
  showSpinner?: boolean;
  children?: React.ReactNode;
}

export default function LoadingState({ 
  title, 
  description, 
  showSpinner = true, 
  children 
}: LoadingStateProps) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-md space-y-4 p-8 text-center">
        {showSpinner && (
          <div className="flex justify-center mb-4">
            <div className="w-10 h-10 border border-neutral-300 rounded-full flex items-center justify-center">
              <Loader2 className="h-5 w-5 text-neutral-600 animate-spin" />
            </div>
          </div>
        )}
        
        <div className="space-y-2">
          <h3 className="text-lg font-medium text-neutral-900">
            {title}
          </h3>
          {description && (
            <p className="text-sm text-neutral-600 leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {children}
      </div>
    </div>
  );
}