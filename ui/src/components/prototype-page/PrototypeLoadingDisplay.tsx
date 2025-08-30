'use client';

import LoadingState from '@/components/ui/loading-state';

export default function PrototypeLoadingDisplay() {
  return (
    <div className="min-h-screen bg-white">
      <LoadingState
        title="Loading prototype"
      />
    </div>
  );
}