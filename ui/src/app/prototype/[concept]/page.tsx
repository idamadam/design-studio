'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SignedIn, SignedOut } from '@clerk/nextjs';
import { apiClient, PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { useAuthReady } from '@/components/AuthenticatedApiProvider';
import PrototypeIframe from '@/components/PrototypeIframe';
import { ViewportSize } from '@/components/ViewportControls';
import HistoricalContextCard from '@/components/HistoricalContextCard';
import { usePrototypeModification, useErrorRecovery, usePrototypeCreation, useVersionHistory } from '@/hooks';

import UnauthenticatedPrototypePage from '@/components/prototype-page/UnauthenticatedPrototypePage';
import PrototypeErrorDisplay from '@/components/prototype-page/PrototypeErrorDisplay';
import PrototypeLoadingDisplay from '@/components/prototype-page/PrototypeLoadingDisplay';
import CreatingPlaceholder from '@/components/prototype-page/CreatingPlaceholder';
import RuntimeErrorDisplay from '@/components/prototype-page/RuntimeErrorDisplay';
import HistoryModeHeader from '@/components/prototype-page/HistoryModeHeader';
import PrototypeHeader from '@/components/prototype-page/PrototypeHeader';
import CommandPanel from '@/components/prototype-page/CommandPanel';

// Authenticated Prototype Page Component
function AuthenticatedPrototypePage() {
  const { concept: prototypeId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthReady } = useAuthReady();
  const [prototype, setPrototype] = useState<PrototypeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Use the new modification hook for prototype modifications
  const {
    modify,
    isModifying: hookModifying,
    messages: hookMessages,
    command,
    setCommand,
    clearMessages,
    textareaRef,
    messagesEndRef
  } = usePrototypeModification();
  
  // Use the error recovery hook
  const {
    attemptFix,
    isRecovering,
    recoveryMessages
  } = useErrorRecovery();
  
  // Use the new creation hook
  const {
    isCreating: hookCreating,
    messages: creationMessages,
    createPrototype
  } = usePrototypeCreation();
  
  // Use the version history hook
  const {
    isInHistoryMode,
    viewingVersionId,
    viewingVersionData,
    isLoading: versionSwitching,
    historyMetadata: historyMetadataForCard,
    liveMessage,
    switchToVersion,
    returnToCurrent
  } = useVersionHistory();
  
  // State declarations first
  const [viewport, setViewport] = useState<ViewportSize>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('prototype-viewport');
      return (saved as ViewportSize) || 'desktop';
    }
    return 'desktop';
  });
  const [reloadPrototype, setReloadPrototype] = useState<(() => Promise<void>) | null>(null);
  const [versionRefreshTrigger, setVersionRefreshTrigger] = useState(0);
  const [iframeRefreshKey, setIframeRefreshKey] = useState(0);
  const [actualPrototypeId, setActualPrototypeId] = useState<string | null>(null);
  
  // Unified state getters that combine hook states
  const messages = hookMessages.length > 0 ? hookMessages : 
                   recoveryMessages.length > 0 ? recoveryMessages : 
                   creationMessages;
  const modifying = hookModifying || isRecovering;
  
  // Creation mode state
  const isCreating = prototypeId === 'creating' && !actualPrototypeId;
  const creationIdea = searchParams.get('idea') || '';
  const creating = hookCreating;
  
  // Use actualPrototypeId if we have it (after creation), otherwise use the URL parameter
  // Ensure we return a string, not string[]
  const effectivePrototypeId = actualPrototypeId || 
    (prototypeId !== 'creating' ? (Array.isArray(prototypeId) ? prototypeId[0] : prototypeId) : null);
  
  // Runtime error handling - integrated into chat flow
  
  // Track last error for fix functionality (compilation or runtime)
  const [lastError, setLastError] = useState<Record<string, unknown> | null>(null);
  const [lastErrorType, setLastErrorType] = useState<'compilation' | 'runtime' | null>(null);

  // Callback when prototype iframe is ready
  const handlePrototypeReady = useCallback((reloadFunc: () => Promise<void>) => {
    console.log('PrototypeIframe ready, reload function received:', typeof reloadFunc);
    setReloadPrototype(() => reloadFunc);
  }, []);

  const loadPrototype = useCallback(async () => {
    const targetId = effectivePrototypeId;
    if (!targetId) return;
    
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getPrototype(targetId);
      setPrototype(data);
    } catch (err) {
      console.error('Failed to load prototype:', err);
      setError(err instanceof Error ? err.message : 'Failed to load prototype');
    } finally {
      setLoading(false);
    }
  }, [effectivePrototypeId]);

  const startCreation = useCallback(async () => {
    if (!creationIdea) {
      setError('No creation idea provided');
      return;
    }

    await createPrototype(creationIdea, async (result) => {
      if (result.success && result.prototypeId) {
        // Clear errors and smoothly transition to the new prototype
        setLastError(null);
        setLastErrorType(null);
        
        // Update URL without navigation
        window.history.replaceState(null, '', `/prototype/${result.prototypeId}`);
        
        // Set the actual prototype ID to exit creation mode
        setActualPrototypeId(result.prototypeId);
        
        // Load the new prototype data
        try {
          const newPrototype = await apiClient.getPrototype(result.prototypeId);
          setPrototype(newPrototype);
          
          // Trigger iframe refresh to load the new prototype
          setIframeRefreshKey(prev => prev + 1);
        } catch (error) {
          console.error('Failed to load new prototype after creation:', error);
          // Fallback to navigation if smooth transition fails
          router.replace(`/prototype/${result.prototypeId}`);
        }
      } else if (result.error && result.error.type === 'compilation') {
        // Handle compilation errors during creation - store for potential fixing
        setLastError(result.error.technicalDetails || null);
        setLastErrorType('compilation');
      }
    });
  }, [creationIdea, router, createPrototype]);

  useEffect(() => {
    // Wait for authentication to be ready before making API calls
    if (!isAuthReady) return;
    
    if (effectivePrototypeId && !isCreating) {
      loadPrototype();
    } else if (isCreating) {
      setLoading(false);
      startCreation();
    }
  }, [effectivePrototypeId, isCreating, loadPrototype, startCreation, isAuthReady]);

  // Save viewport preference to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('prototype-viewport', viewport);
    }
  }, [viewport]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current && (messages.length > 0 || modifying)) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, modifying, messagesEndRef]);

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!effectivePrototypeId) return;
    
    await modify(effectivePrototypeId, command, async (result) => {
      if (result.success) {
        // Backend has already compiled and saved to database
        // Handle all UI updates immediately
        
        // 1. Clear errors and UI state
        setRuntimeError(null);
        setLastError(null);
        setLastErrorType(null);
        
        // 2. Fetch fresh prototype data and update version dropdown
        try {
          const updatedPrototype = await apiClient.getPrototype(effectivePrototypeId);
          setPrototype(updatedPrototype);
          setVersionRefreshTrigger(prev => prev + 1);
          
          // 3. Trigger smooth iframe refresh (compilation is already complete)
          setIframeRefreshKey(prev => prev + 1);
          console.log('Prototype iframe refreshed smoothly');
        } catch (error) {
          console.error('Failed to fetch updated prototype data:', error);
          // Fallback to manual reload if needed
          if (reloadPrototype) {
            await reloadPrototype();
          }
        }
      } else if (result.error?.type === 'compilation') {
        // Store compilation error for potential fixing
        setLastError(result.error.technicalDetails || null);
        setLastErrorType('compilation');
      }
    });
  };

  const handleCloseOutput = () => {
    clearMessages(); // Clear hook messages
    setCommand('');
  };

  const handleVersionSwitch = async (versionId: string, versionMetadata?: VersionMetadata) => {
    // Clear runtime errors when switching versions
    setRuntimeError(null);
    
    // Use the hook method to switch to version
    if (effectivePrototypeId) {
      await switchToVersion(effectivePrototypeId, versionId, prototype, versionMetadata);
    }
  };

  // Runtime error state for central viewer display
  const [runtimeError, setRuntimeError] = useState<Record<string, unknown> | null>(null);

  const handleRuntimeError = (errorInfo: Record<string, unknown>) => {
    // Show runtime error in central prototype viewer, not chat
    if (errorInfo.userMessage || errorInfo.message) {
      setRuntimeError(errorInfo);
      setLastError(errorInfo);
      setLastErrorType('runtime');
    }
  };

  // Handle fix requests for compilation or runtime errors
  const handleFixRequest = async () => {
    if (!lastError || !effectivePrototypeId || !lastErrorType) return;
    
    // For runtime errors, show simple "fixing" state in overlay
    if (lastErrorType === 'runtime') {
      setRuntimeError({ fixing: true });
    }
    
    await attemptFix(effectivePrototypeId, lastError, lastErrorType, async (result) => {
      if (result.success) {
        // Backend has already compiled and saved to database
        // Handle all UI updates immediately
        
        // 1. Clear all error states
        setRuntimeError(null);
        setLastError(null);
        setLastErrorType(null);
        
        // 2. Fetch fresh prototype data and update version dropdown
        try {
          const updatedPrototype = await apiClient.getPrototype(effectivePrototypeId);
          setPrototype(updatedPrototype);
          setVersionRefreshTrigger(prev => prev + 1);
          
          // 3. Trigger smooth iframe refresh (compilation is already complete)
          setIframeRefreshKey(prev => prev + 1);
          console.log('Prototype iframe refreshed smoothly after fix');
        } catch (error) {
          console.error('Failed to fetch updated prototype data after fix:', error);
          // Fallback to manual reload if needed
          if (reloadPrototype) {
            await reloadPrototype();
          }
        }
        
      } else if (result.error && lastErrorType === 'runtime') {
        // For runtime errors, also show in overlay for immediate visual feedback
        setRuntimeError({ 
          error: true, 
          message: result.error.message.replace('❌ ', '') 
        });
      }
    });
  };

  const handleReturnToCurrent = async () => {
    // Clear runtime errors when returning to current version
    setRuntimeError(null);
    
    // Use the hook method to return to current version
    await returnToCurrent(prototype);
  };


  if (loading || !isAuthReady) {
    return <PrototypeLoadingDisplay />;
  }

  if (error || (!prototype && !isCreating)) {
    return (
      <PrototypeErrorDisplay 
        error={error}
        prototypeId={effectivePrototypeId || prototypeId}
        prototype={prototype}
        isCreating={isCreating}
        router={router}
      />
    );
  }

  return (
    <div className="bg-white flex flex-col" style={{ height: 'calc(100vh - 4rem)' }}>
      {/* History Mode Header Strip */}
      {isInHistoryMode && viewingVersionData && (
        <HistoryModeHeader
          viewingVersionData={viewingVersionData}
          prototype={prototype}
          versionSwitching={versionSwitching}
          onReturnToCurrent={handleReturnToCurrent}
        />
      )}
      
      {/* Header - Seamless chrome style */}
      <PrototypeHeader
        isCreating={isCreating}
        prototype={prototype}
        viewport={viewport}
        setViewport={setViewport}
      />

      {/* Main Content - Seamless chrome layout */}
      <div className="flex-1 flex bg-neutral-50/50 h-0">
        {/* Command Panel / Historical Context Card */}
        {isInHistoryMode && viewingVersionData ? (
          <HistoricalContextCard
            viewingVersionData={viewingVersionData}
            historyMetadata={historyMetadataForCard || undefined}
            totalVersions={prototype?.version_count || 1}
            onReturnToCurrent={handleReturnToCurrent}
            onVersionSelect={(versionId, versionMetadata) => {
              handleVersionSwitch(versionId, versionMetadata);
            }}
            isReturning={versionSwitching}
          />
        ) : (
          <CommandPanel
            messages={messages}
            modifying={modifying}
            creating={creating}
            isCreating={isCreating}
            command={command}
            setCommand={setCommand}
            handleModify={handleModify}
            handleCloseOutput={handleCloseOutput}
            handleFixRequest={handleFixRequest}
            lastError={lastError}
            lastErrorType={lastErrorType}
            textareaRef={textareaRef}
            messagesEndRef={messagesEndRef}
            prototypeId={effectivePrototypeId || null}
            onVersionSwitch={(versionId: string) => {
              if (effectivePrototypeId) {
                switchToVersion(effectivePrototypeId, versionId, prototype);
              }
            }}
          />
        )}

        {/* Prototype Preview - Natural integration */}
        <div className="flex-1 overflow-auto relative">
          <div className="h-full min-h-[600px] flex items-center justify-center p-4">
            {isCreating ? (
              <CreatingPlaceholder creationIdea={creationIdea} />
            ) : runtimeError ? (
              <RuntimeErrorDisplay 
                runtimeError={runtimeError}
                modifying={modifying}
                onFixRequest={handleFixRequest}
                onDismiss={() => setRuntimeError(null)}
                isHistoricalVersion={isInHistoryMode}
              />
            ) : (
              <PrototypeIframe 
                prototypeId={effectivePrototypeId as string}
                viewingVersionId={viewingVersionId}
                viewport={viewport}
                refreshKey={iframeRefreshKey}
                onReady={handlePrototypeReady}
                onRuntimeError={handleRuntimeError}
              />
            )}
          </div>
        </div>
      </div>
      
      {/* Live region for screen reader announcements */}
      <div 
        aria-live="polite" 
        aria-atomic="true"
        className="sr-only"
      >
        {liveMessage}
      </div>
    </div>
  );
}

// Main Component with Authentication Guards
export default function PrototypePage() {
  const router = useRouter();

  return (
    <>
      <SignedOut>
        <UnauthenticatedPrototypePage router={router} />
      </SignedOut>
      <SignedIn>
        <AuthenticatedPrototypePage />
      </SignedIn>
    </>
  );
}