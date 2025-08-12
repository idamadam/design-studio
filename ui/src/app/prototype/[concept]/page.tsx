'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SignedIn, SignedOut } from '@clerk/nextjs';
import { apiClient, PrototypeData, StreamEvent, VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import { useAuthReady } from '@/components/AuthenticatedApiProvider';
import PrototypeIframe from '@/components/PrototypeIframe';
import { ViewportSize } from '@/components/ViewportControls';
import HistoricalContextCard from '@/components/HistoricalContextCard';
import { toast } from 'sonner';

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
  const [command, setCommand] = useState('');
  const [modifying, setModifying] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Creation mode state
  const isCreating = prototypeId === 'creating';
  const creationIdea = searchParams.get('idea') || '';
  const [creating, setCreating] = useState(isCreating);
  const [viewport, setViewport] = useState<ViewportSize>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('prototype-viewport');
      return (saved as ViewportSize) || 'desktop';
    }
    return 'desktop';
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [reloadPrototype, setReloadPrototype] = useState<(() => Promise<void>) | null>(null);
  const [versionRefreshTrigger, setVersionRefreshTrigger] = useState(0);
  
  // History mode state
  const [isInHistoryMode, setIsInHistoryMode] = useState(false);
  const [viewingVersionId, setViewingVersionId] = useState<string | null>(null);
  const [viewingVersionData, setViewingVersionData] = useState<VersionMetadata | null>(null);
  const [versionSwitching, setVersionSwitching] = useState(false);
  const [historyMetadataForCard, setHistoryMetadataForCard] = useState<HistoryMetadata | null>(null);
  
  // Toast notifications using Sonner
  
  // Live region for screen reader announcements
  const [liveMessage, setLiveMessage] = useState('');
  
  // Runtime error handling - integrated into chat flow
  
  // Track last error for fix functionality (compilation or runtime)
  const [lastError, setLastError] = useState<Record<string, unknown> | null>(null);
  const [lastErrorType, setLastErrorType] = useState<'compilation' | 'runtime' | null>(null);
  
  // Debouncing for version switching
  const lastSwitchTime = useRef(0);

  // Callback when prototype iframe is ready
  const handlePrototypeReady = useCallback((reloadFunc: () => Promise<void>) => {
    console.log('PrototypeIframe ready, reload function received:', typeof reloadFunc);
    setReloadPrototype(() => reloadFunc);
  }, []);
  const creationStartedRef = useRef(false);

  const loadPrototype = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getPrototype(prototypeId as string);
      setPrototype(data);
    } catch (err) {
      console.error('Failed to load prototype:', err);
      setError(err instanceof Error ? err.message : 'Failed to load prototype');
    } finally {
      setLoading(false);
    }
  }, [prototypeId]);

  const startCreation = useCallback(async () => {
    if (!creationIdea) {
      setError('No creation idea provided');
      return;
    }

    setCreating(true);
    setMessages([]);

    try {
      await apiClient.createPrototype(creationIdea, (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          setMessages(prev => [...prev, event.message!]);
        } else if (event.type === 'error' && event.message) {
          setMessages(prev => [...prev, `ERROR: ${event.message}`]);
        } else if (event.type === 'compilation_error') {
          // Handle compilation errors during creation - show in chat
          setLastError(event as unknown as Record<string, unknown>); // Store for potential fixing
          setLastErrorType('compilation');
          setMessages(prev => [
            ...prev, 
            `❌ Build failed: ${event.technicalDetails?.message || 'Compilation error'}`,
            `🔧 I can try to fix this automatically. Should I attempt a fix?`
          ]);
          setCreating(false);
        } else if (event.type === 'complete' && event.id) {
          // Clear errors and navigate to the actual prototype page
          setLastError(null);
          setLastErrorType(null);
          router.replace(`/prototype/${event.id}`);
        } else if (event.type === 'failed') {
          setMessages(prev => [...prev, `❌ Failed to create prototype: ${event.error || 'Unknown error'}`]);
          setCreating(false);
        }
      });
    } catch (error) {
      console.error('Failed to create prototype:', error);
      setMessages(prev => [...prev, `❌ Error: ${error instanceof Error ? error.message : 'Failed to create prototype'}`]);
      setCreating(false);
    }
  }, [creationIdea, router]);

  useEffect(() => {
    // Wait for authentication to be ready before making API calls
    if (!isAuthReady) return;
    
    if (prototypeId && !isCreating) {
      loadPrototype();
    } else if (isCreating && !creationStartedRef.current) {
      creationStartedRef.current = true;
      setLoading(false);
      startCreation();
    }
  }, [prototypeId, isCreating, loadPrototype, startCreation, isAuthReady]);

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
  }, [messages.length, modifying]);

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!command.trim() || modifying || !prototypeId) {
      return;
    }

      setModifying(true);

    try {
      await apiClient.modifyPrototype(prototypeId as string, command.trim(), async (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Show status messages
          setMessages(prev => [...prev, event.message!]);
        } else if (event.type === 'error' && event.message) {
          setMessages(prev => [...prev, `ERROR: ${event.message}`]);
        } else if (event.type === 'compilation_error') {
          // Handle compilation errors during modification - show in chat
          setLastError(event as unknown as Record<string, unknown>); // Store for potential fixing
          setLastErrorType('compilation');
          setMessages(prev => [
            ...prev, 
            `❌ Build failed: ${event.technicalDetails?.message || 'Compilation error'}`,
            `🔧 I can try to fix this automatically. Would you like me to attempt a fix?`
          ]);
          setModifying(false);
        } else if (event.type === 'complete') {
          try {
            // Clear errors on successful modification
            setRuntimeError(null);
            setLastError(null);
            setLastErrorType(null);
            
            // Small delay to ensure database transaction is committed
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Reload the prototype to get fresh data
            const updatedPrototype = await apiClient.getPrototype(prototypeId as string);
            setPrototype(updatedPrototype);
            
            // Reload the prototype iframe
            if (reloadPrototype) {
              try {
                await reloadPrototype();
                console.log('Prototype iframe reloaded successfully');
              } catch (error) {
                console.error('Failed to reload prototype iframe:', error);
              }
            }
            
          } catch (error) {
            console.error('Failed to reload prototype:', error);
          }
          
          // Trigger version dropdown refresh
          setVersionRefreshTrigger(prev => prev + 1);
          
          setCommand(''); // Clear command on success
        } else if (event.type === 'failed') {
          setMessages(prev => [...prev, `❌ Failed to modify prototype: ${event.error || 'Unknown error'}`]);
        }
      });
    } catch (error) {
      console.error('Failed to modify prototype:', error);
      setMessages(prev => [...prev, `❌ Error: ${error instanceof Error ? error.message : 'Failed to modify prototype'}`]);
    } finally {
      setModifying(false);
    }
  };

  const handleCloseOutput = () => {
    setMessages([]);
    setCommand('');
  };

  const handleVersionSwitch = async (versionId: string, versionMetadata?: VersionMetadata) => {

    // Debounce rapid clicking (500ms minimum between switches)
    const now = Date.now();
    if (now - lastSwitchTime.current < 500) {
      return;
    }
    lastSwitchTime.current = now;

    // Clear runtime errors when switching versions
    setRuntimeError(null);
    setVersionSwitching(true);
    
    try {
      // If switching to current version, exit history mode
      if (prototype && versionId === prototype.current_version_id) {
        await returnToCurrent();
        return;
      }

      // Validate that version exists (optional check)
      try {
        await apiClient.getPrototypeFiles(versionId);
      } catch {
        throw new Error('Version data is not available');
      }

      // Set history mode state - PrototypeIframe will handle the data loading
      setIsInHistoryMode(true);
      setViewingVersionId(versionId);
      setViewingVersionData(versionMetadata || {
        id: versionId,
        version_number: 0, // Will be updated when metadata loads
        prompt: 'Loading...',
        created_at: new Date().toISOString(),
        is_current: false
      });

      // Load history metadata for the context card
      if (!historyMetadataForCard) {
        try {
          const metadata = await apiClient.getPrototypeHistoryMetadata(prototypeId as string);
          setHistoryMetadataForCard(metadata);
        } catch (error) {
          console.error('Failed to load history metadata for context card:', error);
          // Don't show toast for this as it's not critical and happens in background
        }
      }

      // Show success message and announce to screen readers
      const versionNumber = versionMetadata?.version_number || 'historical';
      toast.success(`Switched to version ${versionNumber}`);
      setLiveMessage(`Switched to version ${versionNumber}. Now viewing historical version.`);
      setTimeout(() => setLiveMessage(''), 3000);

    } catch (error) {
      console.error('Failed to switch to version:', error);
      
      // Show user-friendly error message based on error type
      if (error instanceof Error) {
        if (error.message.includes('not found') || error.message.includes('not available')) {
          toast.error('This version is no longer available.');
        } else if (error.message.includes('Failed to fetch')) {
          toast.error('Unable to load version. Please check your connection and try again.');
        } else {
          toast.error('Failed to load version. Please try again.');
        }
      } else {
        toast.error('An unexpected error occurred. Please try again.');
      }
    } finally {
      setVersionSwitching(false);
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
    if (!lastError || !prototypeId) return;
    
    setModifying(true);
    
    // For runtime errors, show simple "fixing" state in overlay
    if (lastErrorType === 'runtime') {
      setRuntimeError({ fixing: true });
    }
    
    // ALL streaming output goes to chat regardless of error type
    setMessages(prev => [...prev, `🔧 Attempting to fix the ${lastErrorType} error...`]);
    
    try {
      await apiClient.retryWithError(prototypeId as string, lastError, (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          // Unified: ALL streaming output goes to chat
          setMessages(prev => [...prev, event.message!]);
        } else if (event.type === 'complete') {
          // Clear all error states
          setRuntimeError(null);
          setLastError(null);
          setLastErrorType(null);
          
          // Add success message to chat for all error types
          setMessages(prev => [...prev, '✅ Fixed! Your prototype should work now.']);
          
          // Reload the prototype after fix (same as regular modification flow)
          setTimeout(async () => {
            try {
              // Small delay to ensure database transaction is committed
              await new Promise(resolve => setTimeout(resolve, 500));
              
              // Reload the prototype to get fresh data
              const updatedPrototype = await apiClient.getPrototype(prototypeId as string);
              setPrototype(updatedPrototype);
              
              // Reload the prototype iframe
              if (reloadPrototype) {
                try {
                  await reloadPrototype();
                  console.log('Prototype iframe reloaded after fix');
                } catch (error) {
                  console.error('Failed to reload prototype iframe after fix:', error);
                }
              }
              
              // Trigger version dropdown refresh
              setVersionRefreshTrigger(prev => prev + 1);
              
            } catch (error) {
              console.error('Failed to reload prototype after fix:', error);
            }
          }, 0);
        } else if (event.type === 'error' || event.type === 'failed') {
          const errorMessage = `❌ Unable to auto-fix: ${event.message || event.error || 'Please try describing the change differently.'}`;
          
          // Add error to chat for all error types
          setMessages(prev => [...prev, errorMessage]);
          
          // For runtime errors, also show in overlay for immediate visual feedback
          if (lastErrorType === 'runtime') {
            setRuntimeError({ error: true, message: errorMessage.replace('❌ ', '') });
          }
        }
      });
    } catch (error) {
      console.error('Failed to fix error:', error);
      const errorMessage = 'Fix attempt failed. Please try again.';
      
      // Add to chat for all error types
      setMessages(prev => [...prev, `❌ ${errorMessage}`]);
      
      // For runtime errors, also show in overlay
      if (lastErrorType === 'runtime') {
        setRuntimeError({ error: true, message: errorMessage });
      }
    } finally {
      setModifying(false);
    }
  };

  const returnToCurrent = async () => {
    if (!prototype) {
      return;
    }

    // Clear runtime errors when returning to current version
    setRuntimeError(null);
    setVersionSwitching(true);

    try {
      // Exit history mode - PrototypeIframe will handle loading current version
      setIsInHistoryMode(false);
      setViewingVersionId(null);
      setViewingVersionData(null);

      // Show success message and announce to screen readers
      toast.success('Returned to current version');
      setLiveMessage('Returned to current version. Now viewing the latest version.');
      setTimeout(() => setLiveMessage(''), 3000);

    } catch (error) {
      console.error('Failed to return to current version:', error);
      toast.error('Failed to return to current version. Please refresh the page.');
    } finally {
      setVersionSwitching(false);
    }
  };


  if (loading || !isAuthReady) {
    return <PrototypeLoadingDisplay />;
  }

  if (error || (!prototype && !isCreating)) {
    return (
      <PrototypeErrorDisplay 
        error={error}
        prototypeId={prototypeId}
        prototype={prototype}
        isCreating={isCreating}
        router={router}
      />
    );
  }

  return (
    <div className="h-screen bg-white flex flex-col">
      {/* History Mode Header Strip */}
      {isInHistoryMode && viewingVersionData && (
        <HistoryModeHeader
          viewingVersionData={viewingVersionData}
          prototype={prototype}
          versionSwitching={versionSwitching}
          onReturnToCurrent={returnToCurrent}
        />
      )}
      
      {/* Header - Seamless chrome style */}
      <PrototypeHeader
        router={router}
        isCreating={isCreating}
        creationIdea={creationIdea}
        prototype={prototype}
        prototypeId={prototypeId}
        viewport={viewport}
        setViewport={setViewport}
        versionRefreshTrigger={versionRefreshTrigger}
        viewingVersionId={viewingVersionId}
        handleVersionSwitch={handleVersionSwitch}
      />

      {/* Main Content - Seamless chrome layout */}
      <div className="flex-1 flex bg-neutral-50/50 h-0">
        {/* Prototype Preview - Natural integration */}
        <div className="flex-1 overflow-auto relative">
          <div className="h-full min-h-[600px] flex items-center justify-center p-8">
            {isCreating ? (
              <CreatingPlaceholder creationIdea={creationIdea} />
            ) : runtimeError ? (
              <RuntimeErrorDisplay 
                runtimeError={runtimeError}
                modifying={modifying}
                onFixRequest={handleFixRequest}
                onDismiss={() => setRuntimeError(null)}
              />
            ) : (
              <PrototypeIframe 
                prototypeId={prototypeId as string}
                viewingVersionId={viewingVersionId}
                viewport={viewport}
                onReady={handlePrototypeReady}
                onRuntimeError={handleRuntimeError}
              />
            )}
          </div>
        </div>

        {/* Command Panel / Historical Context Card */}
        {isInHistoryMode && viewingVersionData ? (
          <HistoricalContextCard
            viewingVersionData={viewingVersionData}
            historyMetadata={historyMetadataForCard || undefined}
            totalVersions={prototype?.version_count || 1}
            onReturnToCurrent={returnToCurrent}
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
          />
        )}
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