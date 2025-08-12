'use client';

import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import VersionDropdown from '@/components/VersionDropdown';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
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
          {/* Left: Navigation, Title, and Version Dropdown */}
          <div className="flex items-center space-x-4 min-w-0 flex-1">
            {/* Back Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/studio')}
              className="flex items-center space-x-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 px-4 py-2 rounded-lg transition-colors flex-shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="text-sm font-medium">Gallery</span>
            </Button>
            
            <div className="h-5 w-px bg-neutral-300 flex-shrink-0" />
            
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

          {/* Right: Controls and Metadata - Clean grouped controls */}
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
        </div>
      </div>
    </div>
  );
}