'use client';

import PrototypeHeaderTitle from './header/PrototypeHeaderTitle';
import PrototypeHeaderControls from './header/PrototypeHeaderControls';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';
import { Button } from '@/components/ui/button';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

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
  isPanelOpen?: boolean;
  onTogglePanel?: () => void;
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
  onVersionSelect,
  isPanelOpen,
  onTogglePanel
}: PrototypeHeaderProps) {
  return (
    <div className="bg-neutral-50/50">
      <div className="w-full px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-h-8">
            {!isCreating && onTogglePanel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onTogglePanel}
                title={`${isPanelOpen ? 'Hide' : 'Show'} chat (⌘B)`}
                aria-label={`${isPanelOpen ? 'Hide' : 'Show'} chat panel`}
                className="flex-shrink-0"
              >
                {isPanelOpen ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" />
                )}
                <span className="text-xs font-medium">
                  Chat
                </span>
              </Button>
            )}
            
            <PrototypeHeaderTitle
              isCreating={isCreating}
              prototype={prototype}
            />
          </div>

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