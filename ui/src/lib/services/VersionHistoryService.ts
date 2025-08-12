import { apiClient, VersionMetadata, HistoryMetadata, PrototypeData } from '@/lib/simple-api-client';
import { VersionSwitchResult } from './types/service-types';
import { toast } from 'sonner';

export class VersionHistoryService {
  /**
   * Switch to a specific version of a prototype
   */
  async switchToVersion(
    prototypeId: string,
    versionId: string,
    versionMetadata?: VersionMetadata
  ): Promise<VersionSwitchResult> {
    try {
      // Validate that version exists (optional check)
      try {
        await apiClient.getPrototypeFiles(versionId);
      } catch {
        throw new Error('Version data is not available');
      }

      // Return success with version metadata
      const resultMetadata = versionMetadata || {
        id: versionId,
        version_number: 0, // Will be updated when metadata loads
        prompt: 'Loading...',
        created_at: new Date().toISOString(),
        is_current: false
      };

      return {
        success: true,
        versionMetadata: resultMetadata
      };
    } catch (error) {
      console.error('Failed to switch to version:', error);
      
      let errorType: 'not_found' | 'network' | 'unknown' = 'unknown';
      let errorMessage = 'Failed to load version. Please try again.';

      if (error instanceof Error) {
        if (error.message.includes('not found') || error.message.includes('not available')) {
          errorType = 'not_found';
          errorMessage = 'This version is no longer available.';
        } else if (error.message.includes('Failed to fetch')) {
          errorType = 'network';
          errorMessage = 'Unable to load version. Please check your connection and try again.';
        }
      }
      
      return {
        success: false,
        error: {
          type: errorType,
          message: errorMessage
        }
      };
    }
  }

  /**
   * Return to the current version from history mode
   */
  async returnToCurrent(prototype: PrototypeData | null): Promise<VersionSwitchResult> {
    if (!prototype) {
      return {
        success: false,
        error: {
          type: 'unknown',
          message: 'No prototype data available'
        }
      };
    }

    try {
      // Exit history mode - no API call needed, just UI state change
      return {
        success: true,
        versionMetadata: {
          id: prototype.current_version_id,
          version_number: prototype.version_count || 1,
          prompt: 'Current version',
          created_at: new Date().toISOString(),
          is_current: true
        }
      };
    } catch (error) {
      console.error('Failed to return to current version:', error);
      return {
        success: false,
        error: {
          type: 'unknown',
          message: 'Failed to return to current version. Please refresh the page.'
        }
      };
    }
  }

  /**
   * Load history metadata for a prototype
   */
  async loadHistoryMetadata(prototypeId: string): Promise<HistoryMetadata | null> {
    try {
      const metadata = await apiClient.getPrototypeHistoryMetadata(prototypeId);
      return metadata;
    } catch (error) {
      console.error('Failed to load history metadata:', error);
      // Don't throw - this is not critical functionality
      return null;
    }
  }

  /**
   * Check if switching to a version should exit history mode (return to current)
   */
  shouldReturnToCurrent(prototype: PrototypeData | null, versionId: string): boolean {
    return prototype !== null && versionId === prototype.current_version_id;
  }

  /**
   * Show appropriate user feedback for version operations
   */
  showVersionFeedback(operation: 'switch' | 'return', versionNumber?: number | string) {
    if (operation === 'switch') {
      const versionDisplay = versionNumber || 'historical';
      toast.success(`Switched to version ${versionDisplay}`);
      return `Switched to version ${versionDisplay}. Now viewing historical version.`;
    } else if (operation === 'return') {
      toast.success('Returned to current version');
      return 'Returned to current version. Now viewing the latest version.';
    }
    return '';
  }

  /**
   * Show error feedback for version operations
   */
  showErrorFeedback(error: { type: string; message: string }) {
    toast.error(error.message);
  }
}