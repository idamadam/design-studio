'use client';

import PrototypeHeaderTitle from './header/PrototypeHeaderTitle';
import PrototypeHeaderControls from './header/PrototypeHeaderControls';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

interface PrototypeHeaderProps {
  router: AppRouterInstance;
  isCreating: boolean;
  creationIdea: string;
  prototype: PrototypeData | null;
  prototypeId: string | string[] | undefined;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
  versionRefreshTrigger: number;
  viewingVersionId: string | null;
  handleVersionSwitch: (versionId: string, versionMetadata?: VersionMetadata) => void;
}

export default function PrototypeHeader({
  router,
  isCreating,
  creationIdea,
  prototype,
  prototypeId,
  viewport,
  setViewport,
  versionRefreshTrigger,
  viewingVersionId,
  handleVersionSwitch
}: PrototypeHeaderProps) {
  return (
    <div className="bg-neutral-50/50">
      <div className="w-full px-8 py-4">
        <div className="flex items-center justify-between">
          <PrototypeHeaderTitle
            router={router}
            isCreating={isCreating}
            creationIdea={creationIdea}
            prototype={prototype}
          />

          <PrototypeHeaderControls
            isCreating={isCreating}
            prototype={prototype}
            prototypeId={prototypeId}
            viewport={viewport}
            setViewport={setViewport}
            versionRefreshTrigger={versionRefreshTrigger}
            viewingVersionId={viewingVersionId}
            handleVersionSwitch={handleVersionSwitch}
          />
        </div>
      </div>
    </div>
  );
}