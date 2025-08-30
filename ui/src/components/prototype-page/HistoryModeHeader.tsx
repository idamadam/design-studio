'use client';

import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import Spinner from '@/components/ui/spinner';
import { VersionMetadata } from '@/lib/simple-api-client';

interface HistoryModeHeaderProps {
  viewingVersionData: VersionMetadata;
  prototype: { version_count: number } | null;
  versionSwitching: boolean;
  onReturnToCurrent: () => void;
}

export default function HistoryModeHeader({ 
  viewingVersionData, 
  prototype,
  versionSwitching,
  onReturnToCurrent
}: HistoryModeHeaderProps) {
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <span className="text-sm font-medium text-amber-800">
            History Mode - Viewing v{viewingVersionData.version_number}
            {prototype && ` of ${prototype.version_count}`}
          </span>
        </div>
        <Button
          onClick={onReturnToCurrent}
          disabled={versionSwitching}
          size="sm"
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 h-8 text-sm font-medium rounded-lg transition-colors"
        >
          {versionSwitching ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Switching...
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4 mr-2" />
              Return to Current
            </>
          )}
        </Button>
      </div>
    </div>
  );
}