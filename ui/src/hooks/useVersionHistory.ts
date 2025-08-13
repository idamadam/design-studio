import { useState, useCallback, useRef } from 'react';
import { VersionHistoryService } from '@/lib/services/VersionHistoryService';
import { VersionMetadata, HistoryMetadata, PrototypeData } from '@/lib/simple-api-client';

const versionHistoryService = new VersionHistoryService();

export interface VersionHistoryState {
  isInHistoryMode: boolean;
  viewingVersionId: string | null;
  viewingVersionData: VersionMetadata | null;
  isLoading: boolean;
  historyMetadata: HistoryMetadata | null;
}

export function useVersionHistory() {
  const [isInHistoryMode, setIsInHistoryMode] = useState(false);
  const [viewingVersionId, setViewingVersionId] = useState<string | null>(null);
  const [viewingVersionData, setViewingVersionData] = useState<VersionMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [historyMetadata, setHistoryMetadata] = useState<HistoryMetadata | null>(null);

  // Debouncing for version switching
  const lastSwitchTime = useRef(0);
  // Track live message for accessibility
  const [liveMessage, setLiveMessage] = useState('');

  const switchToVersion = useCallback(async (
    prototypeId: string,
    versionId: string,
    prototype: PrototypeData | null,
    versionMetadata?: VersionMetadata
  ) => {
    // Debounce rapid clicking (500ms minimum between switches)
    const now = Date.now();
    if (now - lastSwitchTime.current < 500) {
      return;
    }
    lastSwitchTime.current = now;

    setIsLoading(true);
    
    try {
      // Check if switching to current version should exit history mode
      if (versionHistoryService.shouldReturnToCurrent(prototype, versionId)) {
        await returnToCurrent(prototype);
        return;
      }

      // Attempt to switch to the specified version
      const result = await versionHistoryService.switchToVersion(prototypeId, versionId, versionMetadata);

      if (result.success && result.versionMetadata) {
        // Set history mode state
        setIsInHistoryMode(true);
        setViewingVersionId(versionId);
        setViewingVersionData(result.versionMetadata);

        // Load history metadata if not already loaded
        if (!historyMetadata) {
          const metadata = await versionHistoryService.loadHistoryMetadata(prototypeId);
          setHistoryMetadata(metadata);
        }

        // Show success feedback and announce to screen readers
        const message = versionHistoryService.showVersionFeedback('switch', result.versionMetadata.version_number);
        setLiveMessage(message);
        setTimeout(() => setLiveMessage(''), 3000);

      } else if (result.error) {
        // Show error feedback
        versionHistoryService.showErrorFeedback(result.error);
      }
    } catch (error) {
      console.error('Version switch hook error:', error);
      versionHistoryService.showErrorFeedback({
        type: 'unknown',
        message: 'An unexpected error occurred. Please try again.'
      });
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyMetadata]);

  const returnToCurrent = useCallback(async (prototype: PrototypeData | null) => {
    setIsLoading(true);

    try {
      const result = await versionHistoryService.returnToCurrent(prototype);

      if (result.success) {
        // Exit history mode
        setIsInHistoryMode(false);
        setViewingVersionId(null);
        setViewingVersionData(null);

        // Show success feedback and announce to screen readers
        const message = versionHistoryService.showVersionFeedback('return');
        setLiveMessage(message);
        setTimeout(() => setLiveMessage(''), 3000);

      } else if (result.error) {
        versionHistoryService.showErrorFeedback(result.error);
      }
    } catch (error) {
      console.error('Return to current hook error:', error);
      versionHistoryService.showErrorFeedback({
        type: 'unknown',
        message: 'Failed to return to current version. Please refresh the page.'
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadHistoryMetadataIfNeeded = useCallback(async (prototypeId: string) => {
    if (!historyMetadata) {
      const metadata = await versionHistoryService.loadHistoryMetadata(prototypeId);
      setHistoryMetadata(metadata);
    }
  }, [historyMetadata]);

  const clearHistoryState = useCallback(() => {
    setIsInHistoryMode(false);
    setViewingVersionId(null);
    setViewingVersionData(null);
    setHistoryMetadata(null);
    setLiveMessage('');
  }, []);

  return {
    // State
    isInHistoryMode,
    viewingVersionId,
    viewingVersionData,
    isLoading,
    historyMetadata,
    liveMessage,
    
    // Actions
    switchToVersion,
    returnToCurrent,
    loadHistoryMetadataIfNeeded,
    clearHistoryState
  };
}