import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import { PrototypeData } from '@/lib/simple-api-client';

interface PrototypeHeaderControlsProps {
  isCreating: boolean;
  prototype: PrototypeData | null;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
}

export default function PrototypeHeaderControls({
  isCreating,
  prototype,
  viewport,
  setViewport
}: PrototypeHeaderControlsProps) {
  return (
    <div className="flex items-center space-x-4 flex-shrink-0">
      {!isCreating && (
        <div className="flex items-center space-x-3 bg-white border border-neutral-200 px-4 py-2 rounded-lg">
          <ViewportControls 
            onViewportChange={setViewport}
            currentViewport={viewport}
          />
        </div>
      )}
      {isCreating && (
        <div className="text-sm text-neutral-700 font-medium bg-neutral-100 border border-neutral-200 px-4 py-2 rounded-lg">
          Creating...
        </div>
      )}
    </div>
  );
}