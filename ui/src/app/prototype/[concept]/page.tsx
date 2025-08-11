'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton } from '@clerk/nextjs';
import { apiClient, PrototypeData, StreamEvent, VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import { useAuthReady } from '@/components/AuthenticatedApiProvider';
import PrototypeIframe from '@/components/PrototypeIframe';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Send, Loader2, AlertTriangle, RotateCcw } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import ViewportControls, { ViewportSize } from '@/components/ViewportControls';
import VersionDropdown from '@/components/VersionDropdown';
import HistoricalContextCard from '@/components/HistoricalContextCard';
import { toast } from 'sonner';

// Unauthenticated Access Denied Component
function UnauthenticatedPrototypePage() {
  const router = useRouter();
  
  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
      <div className="text-center max-w-md mx-auto p-6">
        <div className="w-16 h-16 mx-auto mb-6 bg-blue-100 rounded-2xl flex items-center justify-center">
          <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        
        <h1 className="text-2xl font-bold text-neutral-900 mb-4">
          Access Required
        </h1>
        
        <p className="text-neutral-600 mb-8 leading-relaxed">
          Please sign in to view and work with your prototypes.
        </p>
        
        <div className="flex flex-col gap-3">
          <SignInButton>
            <Button className="bg-neutral-900 hover:bg-neutral-800 text-white px-8 py-4 rounded-full hover:scale-105 transition-all duration-200 shadow-sm hover:shadow-lg hover:shadow-neutral-900/20">
              Continue to Design Studio
            </Button>
          </SignInButton>
          <Button 
            variant="outline"
            onClick={() => router.push('/studio')}
            className="px-8 py-4 rounded-full hover:scale-105 transition-all duration-200"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
}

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
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin h-10 w-10 border-3 border-neutral-200 border-t-neutral-900 rounded-full"></div>
      </div>
    );
  }

  if (error || (!prototype && !isCreating)) {
    const isNetworkError = error?.includes('Failed to fetch') || error?.includes('Network');
    const isNotFound = error?.includes('404') || (!error && !prototype && !isCreating);
    
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center max-w-lg mx-auto p-8">
          <div className="mb-6">
            {isNetworkError ? (
              <div className="w-12 h-12 mx-auto mb-4 bg-yellow-100 rounded-full flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="w-12 h-12 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
                <span className="text-red-600 text-xl">!</span>
              </div>
            )}
          </div>
          
          <h1 className="text-2xl font-bold text-neutral-900 mb-3">
            {isNetworkError ? 'Connection Issue' : isNotFound ? 'Prototype Not Found' : 'Unable to Load'}
          </h1>
          
          <p className="text-neutral-600 mb-8 text-base leading-relaxed">
            {isNetworkError 
              ? 'Having trouble connecting to the server. Please check your connection and try again.'
              : isNotFound 
              ? `The prototype "${prototypeId}" doesn't exist or may have been removed.`
              : error || 'An error occurred while loading the prototype.'
            }
          </p>
          
          <div className="flex flex-col gap-3">
            {isNetworkError && (
              <Button 
                onClick={() => window.location.reload()}
                className="flex items-center justify-center space-x-2 bg-neutral-900 hover:bg-neutral-800 px-6 py-3 rounded-full hover:scale-105 transition-all duration-200 shadow-sm hover:shadow-lg hover:shadow-neutral-900/20"
              >
                <span>Try Again</span>
              </Button>
            )}
            <Button 
              variant={isNetworkError ? "outline" : "default"}
              onClick={() => router.push('/studio')}
              className="flex items-center justify-center space-x-2 px-6 py-3 rounded-full hover:scale-105 transition-all duration-200"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>Back to Gallery</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-white flex flex-col">
      {/* History Mode Header Strip */}
      {isInHistoryMode && viewingVersionData && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span className="text-sm font-medium text-amber-800">
                History Mode - Viewing v{viewingVersionData.version_number}
                {prototype && ` of ${prototype.version_count}`}
              </span>
            </div>
            <Button
              onClick={returnToCurrent}
              disabled={versionSwitching}
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 h-8 text-sm font-medium rounded-lg transition-colors"
            >
              {versionSwitching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Switching...
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Return to Current
                </>
              )}
            </Button>
          </div>
        </div>
      )}
      
      {/* Header - Seamless chrome style */}
      <div className="bg-neutral-50/50">
        <div className="w-full px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Left: Navigation, Title, and Version Dropdown */}
            <div className="flex items-center space-x-4 min-w-0 flex-1">
              {/* Back Button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/studio')}
                className="flex items-center space-x-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 px-4 py-2 rounded-lg transition-colors flex-shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="text-sm font-medium">Gallery</span>
              </Button>
              
              <div className="h-5 w-px bg-neutral-300 flex-shrink-0" />
              
              {/* Title */}
              <div className="flex flex-col min-w-0">
                <h1 className="text-2xl font-bold text-neutral-900 leading-tight truncate">
                  {isCreating ? 'Creating Prototype...' : prototype?.title}
                </h1>
                {isCreating ? (
                  <p className="text-base text-neutral-600 mt-1 leading-relaxed truncate font-light">
                    {creationIdea}
                  </p>
                ) : prototype?.description && (
                  <p className="text-base text-neutral-600 mt-1 leading-relaxed truncate font-light">
                    {prototype.description}
                  </p>
                )}
              </div>

            </div>

            {/* Right: Controls and Metadata - Clean grouped controls */}
            <div className="flex items-center space-x-4 flex-shrink-0">
              {!isCreating && (
                <>
                  <div className="flex items-center space-x-3 bg-white border border-neutral-200 px-4 py-2 rounded-lg">
                    {/* Version Dropdown - grouped with other prototype controls */}
                    {prototype && (
                      <>
                        <VersionDropdown 
                          prototypeId={prototypeId as string}
                          refreshTrigger={versionRefreshTrigger}
                          currentVersionId={prototype.current_version_id}
                          viewingVersionId={viewingVersionId}
                          onVersionSelect={(versionId, versionMetadata) => {
                            handleVersionSwitch(versionId, versionMetadata);
                          }}
                        />
                        <div className="h-4 w-px bg-neutral-300" />
                      </>
                    )}
                    <ViewportControls 
                      onViewportChange={setViewport}
                      currentViewport={viewport}
                    />
                    <div className="h-4 w-px bg-neutral-300" />
                    <div className="text-sm text-neutral-600 font-medium">
                      Updated {new Date(prototype!.updated_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </div>
                  </div>
                </>
              )}
              {isCreating && (
                <div className="text-sm text-neutral-700 font-medium bg-neutral-100 border border-neutral-200 px-4 py-2 rounded-lg">
                  Creating...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Seamless chrome layout */}
      <div className="flex-1 flex bg-neutral-50/50 h-0">
        {/* Prototype Preview - Natural integration */}
        <div className="flex-1 overflow-auto relative">
          <div className="h-full min-h-[600px] flex items-center justify-center p-8">
            {isCreating ? (
              /* Prototype Placeholder during creation - minimal, integrated design */
              <div className="w-full h-full flex items-center justify-center border border-neutral-200 rounded-lg bg-neutral-50">
                <div className="text-center max-w-md space-y-4">
                  <div className="w-10 h-10 mx-auto mb-4 border border-neutral-300 rounded-full flex items-center justify-center">
                    <Loader2 className="h-5 w-5 text-neutral-600 animate-spin" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-medium text-neutral-900">
                      Building Prototype
                    </h3>
                    <p className="text-sm text-neutral-600 leading-relaxed">
                      {creationIdea}
                    </p>
                  </div>
                  <div className="text-xs text-neutral-500">
                    Progress updates in chat →
                  </div>
                </div>
              </div>
            ) : runtimeError ? (
              /* Runtime Error Display - Clean, centered overlay */
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-full max-w-2xl space-y-6 p-8">
                  <div className="flex justify-center">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      runtimeError.fixing 
                        ? 'bg-neutral-100' 
                        : runtimeError.error === true 
                          ? 'bg-red-100'
                          : 'bg-orange-100'
                    }`}>
                      {runtimeError.fixing ? (
                        <Loader2 className="h-5 w-5 text-neutral-600 animate-spin" />
                      ) : (
                        <svg className={`h-5 w-5 ${runtimeError.error === true ? 'text-red-600' : 'text-orange-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      )}
                    </div>
                  </div>

                  <div className="text-center space-y-4">
                    <h2 className="text-xl font-semibold text-neutral-900">
                      {runtimeError.fixing 
                        ? 'Fixing this up...' 
                        : runtimeError.error === true 
                          ? "Couldn't fix this automatically"
                          : 'Something went wrong'
                      }
                    </h2>
                    
                    <div className="text-sm text-neutral-600 space-y-2">
                      <p className="font-medium">
                        {runtimeError.fixing 
                          ? ''
                          : runtimeError.error === true 
                            ? 'You can try adjusting it manually'
                            : String(runtimeError.message || runtimeError.userMessage || 'Runtime error').substring(0, 60) + (String(runtimeError.message || runtimeError.userMessage || '').length > 60 ? '...' : '')
                        }
                      </p>
                    </div>
                  </div>

                  {!runtimeError.fixing && runtimeError.error !== true && (
                    <div className="flex justify-center space-x-3">
                      <button
                        onClick={handleFixRequest}
                        disabled={modifying}
                        className="px-6 py-3 bg-orange-600 text-white text-sm rounded-full hover:bg-orange-700 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md disabled:opacity-50"
                      >
                        {modifying ? (
                          <span className="flex items-center space-x-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Fixing...</span>
                          </span>
                        ) : (
                          'Fix it'
                        )}
                      </button>
                    </div>
                  )}

                  {runtimeError.error === true && (
                    <div className="flex justify-center space-x-3">
                      <button
                        onClick={() => setRuntimeError(null)}
                        className="px-6 py-3 bg-neutral-900 text-white text-sm rounded-full hover:bg-neutral-800 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md"
                      >
                        Got it
                      </button>
                    </div>
                  )}
                </div>
              </div>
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
          /* Command Panel - Seamless chrome sidebar */
          <div className="w-96 bg-neutral-50/50 flex flex-col h-full">
          
          {/* Dynamic Header - Show different headers based on state */}
          {(messages.length === 0 && !modifying && !creating) && (
            <div className="px-6 pt-6 pb-3">
              <h2 className="text-lg font-semibold text-neutral-900">
                Refine Your Design
              </h2>
              <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
                What would you like to adjust?
              </p>
            </div>
          )}
          
          {(creating || isCreating) && (
            <div className="px-6 pt-6 pb-3">
              <h2 className="text-lg font-semibold text-neutral-900">
                Build Progress
              </h2>
              <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
                Creating your prototype...
              </p>
            </div>
          )}

          <div className="flex-1 flex flex-col h-0">
            {/* Output Panel - Always available for both creation and modification */}
            {(messages.length > 0 || modifying || creating || isCreating) && (
              <div className="flex-1 flex flex-col px-6 pb-6 h-0">
              <div className="flex items-center justify-between mb-4 flex-shrink-0">
                {!modifying && !creating && messages.length > 0 && !isCreating && (
                  <Button
                    variant="ghost"  
                    size="sm"
                    onClick={handleCloseOutput}
                    className="text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 h-8 px-3 rounded text-xs"
                  >
                    Clear
                  </Button>
                )}
              </div>
              <div className="flex-1 bg-white border border-neutral-200 rounded-lg p-4 overflow-y-auto overflow-x-hidden min-h-0">
                <div className="space-y-4">
                  {messages.map((message, index) => (
                    <div key={index}>
                      <MessageRenderer rawMessage={message} />
                    </div>
                  ))}
                  {(modifying || creating) && (
                    <div className="flex items-center gap-3 p-4 bg-neutral-50 border border-neutral-200 rounded-lg">
                      <Loader2 className="h-4 w-4 text-neutral-600 animate-spin" />
                      <span className="text-neutral-700 text-sm font-medium">
                        {creating ? 'Building your prototype...' : 'Making your adjustments...'}
                      </span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
              </div>
            )}

            {/* Input Panel - Only show when not creating */}
            {!isCreating && (
              <div className="flex-shrink-0">
                <div className="p-6">
                  {/* Input Card */}
                  <div className="bg-white border border-neutral-200 rounded-lg p-4">
                    <form onSubmit={handleModify} className="flex flex-col space-y-4">
                      <div className="relative">
                        <textarea
                          ref={textareaRef}
                          value={command}
                          onChange={(e) => {
                            setCommand(e.target.value);
                            // Auto-resize textarea
                            if (textareaRef.current) {
                              textareaRef.current.style.height = 'auto';
                              textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 140) + 'px';
                            }
                          }}
                          placeholder="What would you like to adjust?"
                          className="w-full min-h-[80px] max-h-[140px] p-3 text-sm border border-neutral-200 bg-white rounded-lg focus:outline-none focus:border-neutral-900 resize-none leading-relaxed transition-colors"
                          disabled={modifying}
                          rows={3}
                        />
                      </div>
                      
                      <div className="flex space-x-2">
                        {/* Fix button - only show for compilation errors (runtime errors have their own fix button in central viewer) */}
                        {lastError && lastErrorType === 'compilation' && (
                          <Button
                            type="button"
                            onClick={handleFixRequest}
                            disabled={modifying}
                            className="flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 h-10 rounded-lg transition-colors text-white font-medium text-sm px-4"
                          >
                            {modifying ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <span className="text-xs">🔧</span>
                            )}
                            <span>Fix Now</span>
                          </Button>
                        )}
                        
                        {/* Regular submit button */}
                        <Button
                          type="submit"
                          disabled={modifying || !command.trim()}
                          className="flex-1 flex items-center justify-center space-x-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-10 rounded-lg transition-colors text-white font-medium text-sm"
                        >
                          {modifying ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                          <span>{modifying ? 'Applying...' : 'Apply Changes'}</span>
                        </Button>
                      </div>
                    </form>
                  </div>

                  {/* Example prompts - Only show when no conversation exists */}
                  {!command.trim() && !modifying && messages.length === 0 && (
                    <div className="mt-4">
                      <div className="text-xs font-medium text-neutral-700 mb-3">Try these examples:</div>
                      <div className="space-y-2">
                        {[
                          "Make the primary button more prominent",
                          "Add subtle hover animations",
                          "Include a search field in the header"
                        ].map((example, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setCommand(example)}
                            className="block w-full text-left p-3 text-xs text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 rounded-lg transition-colors border border-neutral-200 hover:border-neutral-300"
                          >
                            {example}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          </div>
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
  return (
    <>
      <SignedOut>
        <UnauthenticatedPrototypePage />
      </SignedOut>
      <SignedIn>
        <AuthenticatedPrototypePage />
      </SignedIn>
    </>
  );
}