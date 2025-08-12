import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import VersionDropdown from '@/components/VersionDropdown';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';

interface PrototypeHeaderControlsProps {
  isCreating: boolean;
  prototype: PrototypeData | null;
  prototypeId: string | string[] | undefined;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
  versionRefreshTrigger: number;
  viewingVersionId: string | null;
  handleVersionSwitch: (versionId: string, versionMetadata?: VersionMetadata) => void;
}

export default function PrototypeHeaderControls({
  isCreating,
  prototype,
  prototypeId,
  viewport,
  setViewport,
  versionRefreshTrigger,
  viewingVersionId,
  handleVersionSwitch
}: PrototypeHeaderControlsProps) {
  return (
    <div className="flex items-center space-x-4 flex-shrink-0">
      {!isCreating && (
        <>
          <div className="flex items-center space-x-3 bg-white border border-neutral-200 px-4 py-2 rounded-lg">
            {/* Version Dropdown - grouped with other prototype controls */}
            {prototype && (
              <>
                <VersionDropdown 
                  prototypeId={prototypeId as string}
                  refreshTrigger={versionRefreshTrigger}
                  currentVersionId={prototype.current_version_id}
                  viewingVersionId={viewingVersionId}
                  onVersionSelect={(versionId, versionMetadata) => {
                    handleVersionSwitch(versionId, versionMetadata);
                  }}
                />
                <div className="h-4 w-px bg-neutral-300" />
              </>
            )}
            <ViewportControls 
              onViewportChange={setViewport}
              currentViewport={viewport}
            />
            <div className="h-4 w-px bg-neutral-300" />
            <div className="text-sm text-neutral-600 font-medium">
              Updated {new Date(prototype!.updated_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              })}
            </div>
          </div>
        </>
      )}
      {isCreating && (
        <div className="text-sm text-neutral-700 font-medium bg-neutral-100 border border-neutral-200 px-4 py-2 rounded-lg">
          Creating...
        </div>
      )}
    </div>
  );
}