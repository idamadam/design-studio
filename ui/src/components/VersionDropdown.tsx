'use client';

import React, { useState, useEffect } from 'react';
import { apiClient, VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ChevronDown, FileText } from 'lucide-react';

interface VersionDropdownProps {
  prototypeId: string;
  onVersionSelect?: (versionId: string, versionMetadata?: VersionMetadata) => void;
  refreshTrigger?: number; // Increment this to force refresh
  currentVersionId?: string; // ID of the current version
  viewingVersionId?: string | null; // ID of the version being viewed (null if viewing current)
}

export default function VersionDropdown({ prototypeId, onVersionSelect, refreshTrigger, currentVersionId, viewingVersionId }: VersionDropdownProps) {
  const [historyMetadata, setHistoryMetadata] = useState<HistoryMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadHistoryMetadata() {
      try {
        setLoading(true);
        setError(null);
        const metadata = await apiClient.getPrototypeHistoryMetadata(prototypeId);
        setHistoryMetadata(metadata);
      } catch (err) {
        console.error('Failed to load history metadata:', err);
        setError(err instanceof Error ? err.message : 'Failed to load history');
      } finally {
        setLoading(false);
      }
    }

    if (prototypeId) {
      loadHistoryMetadata();
    }
  }, [prototypeId, refreshTrigger]);

  // Progressive disclosure: only show dropdown if prototype has multiple versions
  if (loading || error || !historyMetadata || historyMetadata.total_count <= 1) {
    return null;
  }

  const currentVersion = historyMetadata.versions.find(v => v.is_current);
  const currentVersionNumber = currentVersion ? currentVersion.version_number : 1;
  
  // Determine what version we're currently viewing
  const viewingVersion = viewingVersionId 
    ? historyMetadata.versions.find(v => v.id === viewingVersionId)
    : currentVersion;
  
  const displayVersionNumber = viewingVersion ? viewingVersion.version_number : currentVersionNumber;
  const isViewingHistorical = viewingVersionId && viewingVersionId !== currentVersionId;

  const handleVersionSelect = (version: VersionMetadata) => {
    if (onVersionSelect) {
      onVersionSelect(version.id, version);
    }
  };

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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-all duration-200 ${
            isViewingHistorical 
              ? 'text-amber-700 hover:text-amber-900 hover:bg-amber-50 bg-amber-50' 
              : 'text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
          aria-label={
            isViewingHistorical
              ? `Version history. Currently viewing version ${displayVersionNumber} of ${historyMetadata.total_count}. Click to select a different version.`
              : `Version history. Currently viewing version ${displayVersionNumber}. Click to select a different version.`
          }
          aria-expanded={false}
          aria-haspopup="menu"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span className="text-sm font-medium">
            {isViewingHistorical 
              ? `v${displayVersionNumber} of ${historyMetadata.total_count}`
              : `v${displayVersionNumber}`
            }
          </span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        className="w-80"
        role="menu"
        aria-label="Version history menu"
      >
        <div 
          className="px-3 py-2 text-xs font-medium text-neutral-500 border-b"
          role="presentation"
        >
          Version History ({historyMetadata.total_count} total)
        </div>
        {historyMetadata.versions.slice(0, 10).map((version) => {
          const isViewing = viewingVersionId === version.id || (!viewingVersionId && version.is_current);
          
          return (
            <DropdownMenuItem
              key={version.id}
              onClick={() => handleVersionSelect(version)}
              className={`flex flex-col items-start p-3 cursor-pointer transition-colors ${
                isViewing 
                  ? 'bg-blue-50 hover:bg-blue-100 border-l-2 border-blue-500' 
                  : 'hover:bg-neutral-50'
              }`}
              role="menuitem"
              aria-label={`Switch to version ${version.version_number}. ${generateSmartLabel(version.prompt)}. Created ${getRelativeTime(version.created_at)}.${version.is_current ? ' Current version.' : ''}${isViewing ? ' Currently viewing.' : ''}`}
            >
              <div className="flex items-center justify-between w-full mb-1">
                <div className="flex items-center space-x-2">
                  <span className={`text-sm font-medium ${isViewing ? 'text-blue-900' : 'text-neutral-900'}`}>
                    v{version.version_number}
                  </span>
                  {version.is_current && (
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                      Current
                    </span>
                  )}
                  {isViewing && !version.is_current && (
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                      Viewing
                    </span>
                  )}
                </div>
                <span className="text-xs text-neutral-500">
                  {getRelativeTime(version.created_at)}
                </span>
              </div>
              <p className={`text-xs leading-relaxed w-full text-left ${
                isViewing ? 'text-blue-700' : 'text-neutral-600'
              }`}>
                {generateSmartLabel(version.prompt)}
              </p>
            </DropdownMenuItem>
          );
        })}
        {historyMetadata.total_count > 10 && (
          <div className="px-3 py-2 text-xs text-neutral-500 border-t bg-neutral-50">
            Showing {Math.min(historyMetadata.versions.length, 10)} of {historyMetadata.total_count} versions
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}