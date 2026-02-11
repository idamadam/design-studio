'use client';

import { useState, useCallback, useRef } from 'react';
import { apiClient, VersionMetadata, HistoryMetadata, PrototypeData } from '@/lib/simple-api-client';
import { toast } from 'sonner';

export function useVersionHistory() {
  const [isInHistoryMode, setIsInHistoryMode] = useState(false);
  const [viewingVersionId, setViewingVersionId] = useState<string | null>(null);
  const [viewingVersionData, setViewingVersionData] = useState<VersionMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [historyMetadata, setHistoryMetadata] = useState<HistoryMetadata | null>(null);
  const [liveMessage, setLiveMessage] = useState('');

  const lastSwitchTime = useRef(0);

  const switchToVersion = useCallback(async (
    prototypeId: string,
    versionId: string,
    prototype: PrototypeData | null,
    versionMetadata?: VersionMetadata
  ) => {
    // Debounce rapid clicks
    const now = Date.now();
    if (now - lastSwitchTime.current < 500) return;
    lastSwitchTime.current = now;

    // If switching to current version, exit history mode
    if (prototype && versionId === prototype.current_version_id) {
      await returnToCurrent(prototype);
      return;
    }

    setIsLoading(true);
    try {
      // Validate version exists
      await apiClient.getPrototypeFiles(versionId);

      const metadata = versionMetadata || {
        id: versionId,
        version_number: 0,
        prompt: 'Loading...',
        created_at: new Date().toISOString(),
        is_current: false,
      };

      setIsInHistoryMode(true);
      setViewingVersionId(versionId);
      setViewingVersionData(metadata);

      // Load history metadata if not cached
      if (!historyMetadata) {
        try {
          const meta = await apiClient.getPrototypeHistoryMetadata(prototypeId);
          setHistoryMetadata(meta);
        } catch { /* non-critical */ }
      }

      toast.success(`Switched to version ${metadata.version_number || 'historical'}`);
      const msg = `Switched to version ${metadata.version_number || 'historical'}. Now viewing historical version.`;
      setLiveMessage(msg);
      setTimeout(() => setLiveMessage(''), 3000);
    } catch (error) {
      console.error('Failed to switch version:', error);
      const message = error instanceof Error && error.message.includes('not found')
        ? 'This version is no longer available.'
        : 'Failed to load version. Please try again.';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyMetadata]);

  const returnToCurrent = useCallback(async (prototype: PrototypeData | null) => {
    if (!prototype) return;
    setIsInHistoryMode(false);
    setViewingVersionId(null);
    setViewingVersionData(null);
    toast.success('Returned to current version');
    setLiveMessage('Returned to current version. Now viewing the latest version.');
    setTimeout(() => setLiveMessage(''), 3000);
  }, []);

  return {
    isInHistoryMode,
    viewingVersionId,
    viewingVersionData,
    isLoading,
    historyMetadata,
    liveMessage,
    switchToVersion,
    returnToCurrent,
  };
}
