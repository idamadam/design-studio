'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import { Calendar, RotateCcw, FileText } from 'lucide-react';

interface HistoricalContextCardProps {
  viewingVersionData: VersionMetadata;
  historyMetadata?: HistoryMetadata;
  totalVersions: number;
  onReturnToCurrent: () => void;
  onVersionSelect?: (versionId: string, versionMetadata: VersionMetadata) => void;
  isReturning?: boolean;
}

export default function HistoricalContextCard({ 
  viewingVersionData, 
  historyMetadata,
  totalVersions,
  onReturnToCurrent, 
  onVersionSelect,
  isReturning = false
}: HistoricalContextCardProps) {
  
  function generateSmartLabel(prompt: string): string {
    if (prompt === 'Initial version') return 'Initial version';
    
    if (prompt.length <= 40) return prompt;
    
    const truncated = prompt.substring(0, 37);
    const lastSpace = truncated.lastIndexOf(' ');
    return (lastSpace > 20 ? truncated.substring(0, lastSpace) : truncated) + '...';
  }

  function getRelativeTime(timestamp: string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours === 1 ? '' : 's'} ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays} day${diffInDays === 1 ? '' : 's'} ago`;
    }
  }

  return (
    <aside 
      className="w-96 bg-white border-l border-neutral-200 flex flex-col shadow-sm min-h-0"
      role="complementary"
      aria-label="Historical context and version navigation"
    >
      {/* Header */}
      <div className="p-6 border-b border-neutral-200">
        <h2 className="text-lg font-semibold text-neutral-900 flex items-center">
          <Calendar className="h-5 w-5 mr-2 text-amber-600" aria-hidden="true" />
          Historical Context
        </h2>
        <p className="text-sm text-neutral-600 mt-2">
          You&apos;re viewing a historical version of this prototype
        </p>
      </div>

      <div className="flex-1 flex flex-col min-h-0 p-6 space-y-6">
        {/* Version Info Card */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-amber-900">
              📅 Version {viewingVersionData.version_number} of {totalVersions}
            </span>
          </div>
          
          <div className="space-y-2 text-sm">
            <div className="text-amber-800">
              <span className="font-medium">Created:</span> {getRelativeTime(viewingVersionData.created_at)}
            </div>
            <div className="text-amber-800">
              <span className="font-medium">Prompt:</span> &ldquo;{generateSmartLabel(viewingVersionData.prompt)}&rdquo;
            </div>
          </div>
        </div>

        {/* Return to Current Button */}
        <Button
          onClick={onReturnToCurrent}
          disabled={isReturning}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 h-auto rounded-2xl font-medium"
          aria-label="Return to the current version of this prototype"
        >
          {isReturning ? (
            <div className="flex items-center justify-center">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
              Returning to Current...
            </div>
          ) : (
            <div className="flex items-center justify-center">
              <RotateCcw className="h-4 w-4 mr-2" />
              Return to Current Version
            </div>
          )}
        </Button>

        {/* Recent Versions List */}
        {historyMetadata && (
          <div className="flex-1 min-h-0">
            <h3 className="text-sm font-medium text-neutral-900 mb-3 flex items-center">
              <FileText className="h-4 w-4 mr-2" aria-hidden="true" />
              📖 Recent Versions
            </h3>
            
            <div 
              className="space-y-2 max-h-60 overflow-y-auto"
              role="list"
              aria-label="Recent version history"
            >
              {historyMetadata.versions.slice(0, 5).map((version) => {
                const isCurrentlyViewing = version.id === viewingVersionData.id;
                const isCurrent = version.is_current;
                
                return (
                  <button
                    key={version.id}
                    onClick={() => onVersionSelect?.(version.id, version)}
                    disabled={isCurrentlyViewing}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      isCurrentlyViewing 
                        ? 'bg-blue-50 border border-blue-200 cursor-default' 
                        : 'hover:bg-neutral-50 border border-neutral-200'
                    }`}
                    role="listitem"
                    aria-label={`Switch to version ${version.version_number}. ${generateSmartLabel(version.prompt)}. Created ${getRelativeTime(version.created_at)}.${isCurrent ? ' Current version.' : ''}${isCurrentlyViewing ? ' Currently viewing.' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2">
                        <span className={`text-xs font-medium ${
                          isCurrentlyViewing ? 'text-blue-900' : 'text-neutral-900'
                        }`}>
                          v{version.version_number}
                        </span>
                        {isCurrent && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                            Current
                          </span>
                        )}
                        {isCurrentlyViewing && (
                          <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                            Viewing ←
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-neutral-500">
                        {getRelativeTime(version.created_at)}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${
                      isCurrentlyViewing ? 'text-blue-700' : 'text-neutral-600'
                    }`}>
                      {generateSmartLabel(version.prompt)}
                    </p>
                  </button>
                );
              })}
              
              {historyMetadata.total_count > 5 && (
                <div className="text-xs text-neutral-500 text-center py-2">
                  {historyMetadata.total_count - 5} more versions available in dropdown
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}