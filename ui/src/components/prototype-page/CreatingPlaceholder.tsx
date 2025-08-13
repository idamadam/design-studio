'use client';

import { Loader2 } from 'lucide-react';

interface CreatingPlaceholderProps {
  creationIdea: string;
}

export default function CreatingPlaceholder({ creationIdea }: CreatingPlaceholderProps) {
  return (
    <div className="w-full h-full flex items-center justify-center border border-neutral-200 rounded-lg bg-neutral-50">
      <div className="text-center max-w-md space-y-4">
        <div className="w-10 h-10 mx-auto mb-4 border border-neutral-300 rounded-full flex items-center justify-center">
          <Loader2 className="h-5 w-5 text-neutral-600 animate-spin" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-medium text-neutral-900">
            Building Prototype
          </h3>
          <p className="text-sm text-neutral-600 leading-relaxed">
            {creationIdea}
          </p>
        </div>
        <div className="text-xs text-neutral-500">
          Progress updates in chat →
        </div>
      </div>
    </div>
  );
}