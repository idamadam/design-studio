import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import VersionDropdown from '@/components/VersionDropdown';
import ShareButton from '@/components/ShareButton';
import { VersionMetadata } from '@/lib/simple-api-client';

interface PrototypeHeaderControlsProps {
  isCreating: boolean;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
  prototypeId?: string | null;
  currentVersionId?: string;
  viewingVersionId?: string | null;
  refreshTrigger?: number;
  onVersionSelect?: (versionId: string, versionMetadata?: VersionMetadata) => void;
}

export default function PrototypeHeaderControls({
  isCreating,
  viewport,
  setViewport,
  prototypeId,
  currentVersionId,
  viewingVersionId,
  refreshTrigger,
  onVersionSelect
}: PrototypeHeaderControlsProps) {
  return (
    <div className="flex items-center space-x-4 flex-shrink-0">
      {!isCreating && prototypeId && (
        <>
          <VersionDropdown
            prototypeId={prototypeId}
            onVersionSelect={onVersionSelect}
            refreshTrigger={refreshTrigger}
            currentVersionId={currentVersionId}
            viewingVersionId={viewingVersionId}
          />
          <ShareButton 
            prototypeId={prototypeId}
            size="md"
            variant="default"
          />
        </>
      )}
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