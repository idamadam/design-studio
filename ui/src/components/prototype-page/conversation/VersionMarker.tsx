import { Button } from '@/components/ui/button';
import { formatDistanceToNow } from 'date-fns';
import { CheckCircle, XCircle, Clock } from 'lucide-react';

interface VersionMarkerProps {
  versionNumber: number;
  prompt: string;
  finalResponse: string | null;
  createdAt: string;
  isCurrent: boolean;
  success: boolean;
  onViewVersion: () => void;
  hasFallback?: boolean;
}

export default function VersionMarker({
  versionNumber,
  prompt,
  finalResponse,
  createdAt,
  isCurrent,
  success,
  onViewVersion,
  hasFallback = false
}: VersionMarkerProps) {
  const formatTime = (timestamp: string) => {
    try {
      const date = new Date(timestamp);
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return 'Unknown time';
    }
  };

  const getStatusIcon = () => {
    if (success) {
      return <CheckCircle className="w-4 h-4 text-green-600" />;
    } else {
      return <XCircle className="w-4 h-4 text-red-600" />;
    }
  };

  const getStatusText = () => {
    if (hasFallback) {
      return 'Legacy version';
    }
    return success ? 'Success' : 'Failed';
  };

  const getResponseContent = () => {
    if (finalResponse) {
      return finalResponse;
    }
    
    if (hasFallback) {
      return `Version ${versionNumber} - No description available`;
    }
    
    return 'Response not available';
  };

  return (
    <div className="space-y-4 mb-6">
      {/* User Message - Right Aligned */}
      <div className="flex justify-end">
        <div className="max-w-3xl">
          <div className="bg-neutral-900 text-white rounded-lg px-4 py-3 shadow-sm">
            <div className="text-sm font-medium mb-1 text-neutral-300">User:</div>
            <div className="text-sm leading-relaxed">{prompt}</div>
          </div>
        </div>
      </div>

      {/* AI Response - Left Aligned */}
      <div className="flex justify-start">
        <div className="max-w-4xl">
          <div className="bg-white border border-neutral-200 rounded-lg px-4 py-3 shadow-sm">
            <div className="text-sm font-medium mb-2 text-neutral-700">Assistant:</div>
            <div className="text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap">
              {getResponseContent()}
            </div>
          </div>
        </div>
      </div>

      {/* Version Marker Separator */}
      <div className="border-t border-neutral-200 pt-4 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 text-sm text-neutral-600">
            <div className="flex items-center space-x-2">
              {getStatusIcon()}
              <span className="font-medium">
                Version {versionNumber} {isCurrent && '(Current)'}
              </span>
              <span>•</span>
              <span>{formatTime(createdAt)}</span>
              <span>•</span>
              <span className={success ? 'text-green-600' : 'text-red-600'}>
                {getStatusText()}
              </span>
            </div>
          </div>
          
          {!isCurrent && (
            <Button
              variant="outline"
              size="sm"
              onClick={onViewVersion}
              className="text-xs px-3 py-1 h-7 border-neutral-300 hover:bg-neutral-50"
            >
              View this version
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}