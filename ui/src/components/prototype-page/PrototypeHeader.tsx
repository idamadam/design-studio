'use client';

import PrototypeHeaderTitle from './header/PrototypeHeaderTitle';
import PrototypeHeaderControls from './header/PrototypeHeaderControls';
import { PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';
import { Button } from '@/components/ui/button';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { UserButton } from '@clerk/nextjs';
import MasqueradeDropdown from '@/components/MasqueradeDropdown';
import { useUserUsage } from '@/hooks/useUserUsage';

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
  const { usage } = useUserUsage();

  return (
    <div className="border-b border-neutral-200 bg-white">
      <div className="w-full px-4 py-2">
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
              </Button>
            )}

            <a href="/studio" className="text-sm font-medium text-neutral-500 hover:text-neutral-900 transition-colors flex-shrink-0">
              &larr;
            </a>

            <PrototypeHeaderTitle
              isCreating={isCreating}
              prototype={prototype}
            />
          </div>

          <div className="flex items-center gap-2">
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

            {usage && (
              <div className="text-xs text-neutral-500 font-medium flex-shrink-0">
                ${usage.totalSpentToday.toFixed(2)} · ${usage.totalSpentMonth.toFixed(2)}
              </div>
            )}

            <MasqueradeDropdown />
            <UserButton />
          </div>
        </div>
      </div>
    </div>
  );
}