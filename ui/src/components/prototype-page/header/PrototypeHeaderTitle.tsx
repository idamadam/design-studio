import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { PrototypeData } from '@/lib/simple-api-client';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

interface PrototypeHeaderTitleProps {
  router: AppRouterInstance;
  isCreating: boolean;
  creationIdea: string;
  prototype: PrototypeData | null;
}

export default function PrototypeHeaderTitle({
  router,
  isCreating,
  creationIdea,
  prototype
}: PrototypeHeaderTitleProps) {
  return (
    <div className="flex items-center space-x-4 min-w-0 flex-1">
      {/* Title */}
      <div className="flex flex-col min-w-0">
        <h1 className="text-2xl font-bold text-neutral-900 leading-tight truncate">
          {isCreating ? 'Creating Prototype...' : prototype?.title}
        </h1>
        {isCreating ? (
          <p className="text-base text-neutral-600 mt-1 leading-relaxed truncate font-light">
            {creationIdea}
          </p>
        ) : prototype?.description && (
          <p className="text-base text-neutral-600 mt-1 leading-relaxed truncate font-light">
            {prototype.description}
          </p>
        )}
      </div>
    </div>
  );
}