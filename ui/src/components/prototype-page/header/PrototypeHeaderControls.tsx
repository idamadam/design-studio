import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import VersionDropdown from '@/components/VersionDropdown';
import SharePopover from '@/components/SharePopover';
import { Badge } from '@/components/ui/badge';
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
    <div className="flex items-center justify-between gap-4 flex-shrink-0 min-h-8">
      {/* Secondary Controls Group */}
      <div className="flex items-center gap-2">
        {!isCreating && prototypeId && (
          <VersionDropdown
            prototypeId={prototypeId}
            onVersionSelect={onVersionSelect}
            refreshTrigger={refreshTrigger}
            currentVersionId={currentVersionId}
            viewingVersionId={viewingVersionId}
          />
        )}
        
        
        {!isCreating && (
          <ViewportControls 
            onViewportChange={setViewport}
            currentViewport={viewport}
          />
        )}
      </div>

      {/* Primary Action / Status */}
      {!isCreating && prototypeId && (
        <SharePopover
          prototypeId={prototypeId}
          size="sm"
          variant="outline"
        />
      )}
      
      {isCreating && (
        <Badge 
          variant="secondary"
          aria-label="Prototype is being created"
        >
          Creating...
        </Badge>
      )}
    </div>
  );
}