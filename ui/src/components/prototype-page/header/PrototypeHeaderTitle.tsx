import { PrototypeData } from '@/lib/simple-api-client';

interface PrototypeHeaderTitleProps {
  isCreating: boolean;
  prototype: PrototypeData | null;
}

export default function PrototypeHeaderTitle({
  isCreating,
  prototype
}: PrototypeHeaderTitleProps) {
  return (
    <div className="flex items-center min-w-0 flex-1">
      <h1 className="text-sm font-semibold text-neutral-900 leading-tight truncate">
        {isCreating ? 'Creating Prototype...' : prototype?.title}
      </h1>
    </div>
  );
}