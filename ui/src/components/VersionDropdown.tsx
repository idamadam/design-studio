'use client';

import React, { useState, useEffect } from 'react';
import { apiClient, VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ChevronDown, FileText } from 'lucide-react';

interface VersionDropdownProps {
  prototypeId: string;
  onVersionSelect?: (versionId: string) => void;
  refreshTrigger?: number; // Increment this to force refresh
}

export default function VersionDropdown({ prototypeId, onVersionSelect, refreshTrigger }: VersionDropdownProps) {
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

  const handleVersionSelect = (versionId: string) => {
    if (onVersionSelect) {
      onVersionSelect(versionId);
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
          className="flex items-center space-x-2 text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 px-3 py-2 rounded-lg transition-all duration-200"
        >
          <FileText className="h-4 w-4" />
          <span className="text-sm font-medium">v{currentVersionNumber}</span>
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <div className="px-3 py-2 text-xs font-medium text-neutral-500 border-b">
          Version History ({historyMetadata.total_count} total)
        </div>
        {historyMetadata.versions.slice(0, 10).map((version) => (
          <DropdownMenuItem
            key={version.id}
            onClick={() => handleVersionSelect(version.id)}
            className="flex flex-col items-start p-3 cursor-pointer hover:bg-neutral-50"
          >
            <div className="flex items-center justify-between w-full mb-1">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-neutral-900">
                  v{version.version_number}
                </span>
                {version.is_current && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    Current
                  </span>
                )}
              </div>
              <span className="text-xs text-neutral-500">
                {getRelativeTime(version.created_at)}
              </span>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed w-full text-left">
              {generateSmartLabel(version.prompt)}
            </p>
          </DropdownMenuItem>
        ))}
        {historyMetadata.total_count > 10 && (
          <div className="px-3 py-2 text-xs text-neutral-500 border-t bg-neutral-50">
            Showing {Math.min(historyMetadata.versions.length, 10)} of {historyMetadata.total_count} versions
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}