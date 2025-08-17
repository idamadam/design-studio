'use client';

import PrototypeHeaderTitle from './header/PrototypeHeaderTitle';
import PrototypeHeaderControls from './header/PrototypeHeaderControls';
import { PrototypeData } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';

interface PrototypeHeaderProps {
  isCreating: boolean;
  prototype: PrototypeData | null;
  viewport: ViewportSize;
  setViewport: (viewport: ViewportSize) => void;
}

export default function PrototypeHeader({
  isCreating,
  prototype,
  viewport,
  setViewport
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
            prototype={prototype}
            viewport={viewport}
            setViewport={setViewport}
          />
        </div>
      </div>
    </div>
  );
}