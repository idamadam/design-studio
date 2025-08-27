'use client';

import PrototypeHeaderTitle from './header/PrototypeHeaderTitle';
import PrototypeHeaderControls from './header/PrototypeHeaderControls';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';

interface PrototypeHeaderProps {
  isCreating: boolean;
  prototype: PrototypeData | null;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
  prototypeId?: string | null;
  currentVersionId?: string;
  viewingVersionId?: string | null;
  refreshTrigger?: number;
  onVersionSelect?: (versionId: string, versionMetadata?: VersionMetadata) => void;
}

export default function PrototypeHeader({
  isCreating,
  prototype,
  viewport,
  setViewport,
  prototypeId,
  currentVersionId,
  viewingVersionId,
  refreshTrigger,
  onVersionSelect
}: PrototypeHeaderProps) {
  return (
    <div className="bg-neutral-50/50">
      <div className="w-full px-8 py-4">
        <div className="flex items-center justify-between">
          <PrototypeHeaderTitle
            isCreating={isCreating}
            prototype={prototype}
          />

          <PrototypeHeaderControls
            isCreating={isCreating}
            viewport={viewport}
            setViewport={setViewport}
            prototypeId={prototypeId}
            currentVersionId={currentVersionId}
            viewingVersionId={viewingVersionId}
            refreshTrigger={refreshTrigger}
            onVersionSelect={onVersionSelect}
          />
        </div>
      </div>
    </div>
  );
}