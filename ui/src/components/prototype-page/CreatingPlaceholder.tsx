'use client';

import LoadingState from '@/components/ui/loading-state';

interface CreatingPlaceholderProps {
  creationIdea: string;
}

export default function CreatingPlaceholder({ creationIdea }: CreatingPlaceholderProps) {
  return (
    <div className="w-full h-full border border-neutral-200 rounded-lg bg-neutral-50">
      <LoadingState
        title="Building prototype"
        description={creationIdea}
      />
    </div>
  );
}