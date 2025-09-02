'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SignedIn, SignedOut } from '@clerk/nextjs';
import { apiClient, PrototypeData, VersionMetadata } from '@/lib/simple-api-client';
import { useAuthReady } from '@/components/AuthenticatedApiProvider';
import PrototypeIframe from '@/components/PrototypeIframe';
import { ViewportSize } from '@/components/ViewportControls';
import { usePrototypeModification, useErrorRecovery, usePrototypeCreation, useVersionHistory } from '@/hooks';

import UnauthenticatedPrototypePage from '@/components/prototype-page/UnauthenticatedPrototypePage';
import PrototypeErrorDisplay from '@/components/prototype-page/PrototypeErrorDisplay';
import PrototypeLoadingDisplay from '@/components/prototype-page/PrototypeLoadingDisplay';
import CreatingPlaceholder from '@/components/prototype-page/CreatingPlaceholder';
import RuntimeErrorDisplay from '@/components/prototype-page/RuntimeErrorDisplay';
import PrototypeHeader from '@/components/prototype-page/PrototypeHeader';
import CommandPanel from '@/components/prototype-page/CommandPanel';
import TimelineBar from '@/components/prototype-page/TimelineBar';
import { useTodoContext, TodoProvider } from '@/contexts/TodoContext';
import { OutputPanelRef } from '@/components/prototype-page/command-panel/OutputPanel';

// Authenticated Prototype Page Component
function AuthenticatedPrototypePage() {
  const { concept: prototypeId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthReady } = useAuthReady();
  const [prototype, setPrototype] = useState<PrototypeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  
  // Refs for component communication
  const outputPanelRef = useRef<OutputPanelRef>(null);
  const { clearTodos } = useTodoContext();
  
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
    createPrototype,
    clearMessages: clearCreationMessages
  } = usePrototypeCreation();
  
  // Use the version history hook
  const {
    isInHistoryMode,
    viewingVersionId,
    viewingVersionData,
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
  
  // Panel state with smart defaults - auto-collapse on tablets
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('prototype-panel-open');
      if (saved !== null) {
        return JSON.parse(saved);
      }
      // Smart default: open on desktop (>= 1024px), closed on tablets
      return window.innerWidth >= 1024;
    }
    return true; // Default to open on server
  });
  
  const [reloadPrototype, setReloadPrototype] = useState<(() => Promise<void>) | null>(null);
  const [iframeRefreshKey, setIframeRefreshKey] = useState(0);
  const [actualPrototypeId, setActualPrototypeId] = useState<string | null>(null);
  const [prototypeIframe, setPrototypeIframe] = useState<HTMLIFrameElement | null>(null);
  
  // Panel toggle function with persistence
  const togglePanel = useCallback(() => {
    setIsPanelOpen(prev => {
      const newState = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('prototype-panel-open', JSON.stringify(newState));
      }
      // Focus management: focus input when opening, return focus when closing
      setTimeout(() => {
        if (newState && textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 300); // Wait for transition to complete
      return newState;
    });
  }, [textareaRef]);
  
  // Unified state getters that combine hook states
  const messages = hookMessages.length > 0 ? hookMessages : 
                   recoveryMessages.length > 0 ? recoveryMessages : 
                   creationMessages;
  const modifying = hookModifying || isRecovering;
  
  // Creation mode state
  const isCreating = prototypeId === 'creating' && !actualPrototypeId;
  const creationIdea = searchParams.get('idea') || '';
  const creationTheme = searchParams.get('theme') || 'default';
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

    // Get images from sessionStorage if available
    let images;
    try {
      const storedImages = sessionStorage.getItem('creation-images');
      if (storedImages) {
        const parsedImages = JSON.parse(storedImages);
        // Convert to ImageFile format (add missing properties)
        images = parsedImages.map((img: {filename: string; data: string; size?: number}) => ({
          id: Math.random().toString(36).substring(2, 15),
          filename: img.filename,
          data: img.data,
          preview: '', // Empty preview since we don't need it for creation
          size: img.size || 0
        }));
        sessionStorage.removeItem('creation-images'); // Clean up after using
      }
    } catch (e) {
      console.warn('Failed to parse creation images from sessionStorage:', e);
    }

    await createPrototype(creationIdea, creationTheme, async (result) => {
      if (result.success && result.prototypeId) {
        // 1. Clear errors immediately
        setLastError(null);
        setLastErrorType(null);
        
        // 2. Update URL and prototype state immediately
        window.history.replaceState(null, '', `/prototype/${result.prototypeId}`);
        setActualPrototypeId(result.prototypeId);
        
        // 3. Load the new prototype data and refresh iframe
        try {
          const newPrototype = await apiClient.getPrototype(result.prototypeId);
          setPrototype(newPrototype);
          
          // 4. Exit history mode if we're somehow in it (unlikely during creation but for consistency)
          if (isInHistoryMode) {
            await returnToCurrent(newPrototype);
          }
          
          // Trigger iframe refresh to load the new prototype
          setIframeRefreshKey(prev => prev + 1);
        } catch (error) {
          console.error('Failed to load new prototype after creation:', error);
          // Fallback to navigation if smooth transition fails
          router.replace(`/prototype/${result.prototypeId}`);
        }
        
        // 4. Start smooth transition: staged message clearing and history refresh
        if (outputPanelRef.current) {
          // Start the staged transition with cleanup callback and new prototype ID
          await outputPanelRef.current.startTransition(() => {
            clearCreationMessages(); // Clear creation messages
            clearTodos(); // Clear todo list
            
            // Focus command input for next interaction
            if (textareaRef.current) {
              textareaRef.current.focus();
            }
          }, result.prototypeId);
        } else {
          // Fallback: clear immediately if ref is not available
          clearCreationMessages();
          clearTodos();
          
          if (textareaRef.current) {
            textareaRef.current.focus();
          }
        }
        
      } else if (result.error && result.error.type === 'compilation') {
        // Handle compilation errors during creation - store for potential fixing
        setLastError(result.error.technicalDetails || null);
        setLastErrorType('compilation');
      }
    }, images);
  }, [creationIdea, creationTheme, router, createPrototype, clearCreationMessages, clearTodos, textareaRef, isInHistoryMode, returnToCurrent]);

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

  // Keyboard shortcut for panel toggle (Cmd/Ctrl+B)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'b' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        togglePanel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [togglePanel]);

  // Auto-scroll to bottom when new messages arrive - Chrome-safe implementation
  useEffect(() => {
    if (messagesEndRef.current && (messages.length > 0 || modifying)) {
      // Use requestAnimationFrame to ensure DOM is updated
      requestAnimationFrame(() => {
        const element = messagesEndRef.current;
        if (element) {
          // Find the scrollable container (OutputPanel)
          const scrollContainer = element.closest('[data-scroll-container]') || 
                                 element.closest('.overflow-y-auto') ||
                                 element.parentElement;
          
          if (scrollContainer) {
            // Use scrollTop instead of scrollIntoView for better Chrome compatibility
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
          }
        }
      });
    }
  }, [messages.length, modifying, messagesEndRef]);

  const handleModify = async (e: React.FormEvent, images?: Array<{id: string; filename: string; data: string; preview?: string; size: number}>) => {
    e.preventDefault();
    
    if (!effectivePrototypeId) return;
    
    // Convert to proper ImageFile format if images provided
    const processedImages = images?.map(img => ({
      ...img,
      preview: img.preview || '' // Ensure preview is always a string
    }));
    
    await modify(effectivePrototypeId, command, async (result) => {
      if (result.success) {
        // Backend has already compiled and saved to database
        // Handle all UI updates with smooth transition
        
        // 1. Clear errors immediately
        setRuntimeError(null);
        setLastError(null);
        setLastErrorType(null);
        
        // 2. Fetch fresh prototype data and update iframe immediately
        try {
          const updatedPrototype = await apiClient.getPrototype(effectivePrototypeId);
          setPrototype(updatedPrototype);
          
          // 3. Exit history mode if we're viewing an older version
          if (isInHistoryMode) {
            await returnToCurrent(updatedPrototype);
          }
          
          // Trigger smooth iframe refresh (compilation is already complete)
          setIframeRefreshKey(prev => prev + 1);
          console.log('Prototype iframe refreshed smoothly');
        } catch (error) {
          console.error('Failed to fetch updated prototype data:', error);
          // Fallback to manual reload if needed
          if (reloadPrototype) {
            await reloadPrototype();
          }
        }
        
        // 3. Start smooth transition: staged message clearing and history refresh
        if (outputPanelRef.current) {
          // Start the staged transition with cleanup callback
          await outputPanelRef.current.startTransition(() => {
            clearMessages(); // Clear streaming messages
            clearTodos(); // Clear todo list
            
            // Focus command input for next interaction
            if (textareaRef.current) {
              textareaRef.current.focus();
            }
          });
        }
        
      } else if (result.error?.type === 'compilation') {
        // Store compilation error for potential fixing
        setLastError(result.error.technicalDetails || null);
        setLastErrorType('compilation');
      }
    }, processedImages);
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
          
          // 3. Exit history mode if we're viewing an older version
          if (isInHistoryMode) {
            await returnToCurrent(updatedPrototype);
          }
          
          // 4. Trigger smooth iframe refresh (compilation is already complete)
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
    <div className="bg-white flex flex-col overflow-hidden" style={{ height: 'calc(100vh - 4rem)' }}>
      
      {/* Header - Seamless chrome style */}
      <PrototypeHeader
        isCreating={isCreating}
        prototype={prototype}
        viewport={viewport}
        setViewport={setViewport}
        prototypeId={effectivePrototypeId}
        currentVersionId={prototype?.current_version_id}
        viewingVersionId={viewingVersionId}
        refreshTrigger={iframeRefreshKey}
        onVersionSelect={handleVersionSwitch}
        isPanelOpen={isPanelOpen}
        onTogglePanel={togglePanel}
      />

      {/* Main Content - Seamless chrome layout */}
      <div className="flex-1 flex bg-neutral-50/50 min-h-0 overflow-hidden relative">
        {/* Chat Panel - conditionally visible with transition */}
        <div 
          className={`flex flex-col h-full transition-transform duration-300 ease-out ${
            isPanelOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{ 
            width: isPanelOpen ? '384px' : '0px',
            minWidth: isPanelOpen ? '384px' : '0px'
          }}
        >
          {isPanelOpen && (
            <CommandPanel
              ref={outputPanelRef}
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
              isInHistoryMode={isInHistoryMode}
              viewingVersionData={viewingVersionData}
              onReturnToCurrent={handleReturnToCurrent}
            />
          )}
        </div>


        {/* Prototype Preview - Natural integration */}
        <div className={`flex-1 flex flex-col relative transition-all duration-300 ease-out ${
          isPanelOpen ? '' : 'ml-0'
        }`}>
          <div className="flex-1 overflow-auto">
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
                  onIframeRef={setPrototypeIframe}
                />
              )}
            </div>
          </div>

          {/* Timeline Bar - always visible at bottom */}
          {!loading && !error && effectivePrototypeId && !isCreating && (
            <TimelineBar prototypeIframe={prototypeIframe} />
          )}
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
        <TodoProvider>
          <AuthenticatedPrototypePage />
        </TodoProvider>
      </SignedIn>
    </>
  );
}