'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton } from '@clerk/nextjs';
import { apiClient, PrototypeData, StreamEvent, VersionMetadata, HistoryMetadata } from '@/lib/simple-api-client';
import WebContainerWrapper from '@/components/WebContainerWrapper';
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
            onClick={() => router.push('/')}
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
  const [writeFile, setWriteFile] = useState<((filePath: string, content: string) => Promise<void>) | null>(null);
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
  
  // Runtime error handling
  const [runtimeError, setRuntimeError] = useState<{ message: string; suggestedFix?: string } | null>(null);
  
  // Debouncing for version switching
  const lastSwitchTime = useRef(0);

  // Stable callback to prevent WebContainer re-initialization
  const handleWebContainerReady = useCallback((writeFileFunc: (filePath: string, content: string) => Promise<void>) => {
    console.log('WebContainer ready, writeFile function received:', typeof writeFileFunc);
    setWriteFile(() => writeFileFunc);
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
        } else if (event.type === 'complete' && event.id) {
          // Navigate to the actual prototype page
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
    if (prototypeId && !isCreating) {
      loadPrototype();
    } else if (isCreating && !creationStartedRef.current) {
      creationStartedRef.current = true;
      setLoading(false);
      startCreation();
    }
  }, [prototypeId, isCreating, loadPrototype, startCreation]);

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
        } else if (event.type === 'complete') {
          try {
            // Clear runtime errors on successful modification
            setRuntimeError(null);
            
            // Small delay to ensure database transaction is committed
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Reload the prototype to get fresh data
            const updatedPrototype = await apiClient.getPrototype(prototypeId as string);
            setPrototype(updatedPrototype);
            
            // Update WebContainer with new code
            const updateWebContainer = async (retries = 3) => {
              for (let attempt = 1; attempt <= retries; attempt++) {
                try {
                  if (!writeFile || typeof writeFile !== 'function') {
                    if (attempt === retries) {
                      throw new Error('WebContainer writeFile function not available');
                    }
                    // Wait a bit for WebContainer to be ready
                    console.log(`WebContainer not ready, attempt ${attempt}/${retries}, waiting...`);
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    continue;
                  }
                  
                  console.log('Updating WebContainer with new code...');
                  
                  // Write all files to WebContainer, not just App.tsx
                  const allFiles = apiClient.getFiles(updatedPrototype);
                  console.log('Writing files to WebContainer:', Object.keys(allFiles));
                  
                  for (const [filePath, content] of Object.entries(allFiles)) {
                    if (content && content.trim()) {
                      await writeFile(filePath, content);
                    }
                  }
                  
                  return;
                } catch (error) {
                  console.warn(`WebContainer update attempt ${attempt} failed:`, error);
                  if (attempt === retries) {
                    throw error;
                  }
                  // Wait before retry
                  await new Promise(resolve => setTimeout(resolve, 1000));
                }
              }
            };
            
            try {
              await updateWebContainer();
            } catch (error) {
              console.error('Failed to update WebContainer after retries:', error);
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
    if (!writeFile) {
      toast.error('Please wait for the prototype to finish loading.');
      return;
    }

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

      // Load the historical version files
      const versionData = await apiClient.getPrototypeFiles(versionId);
      
      // Validate and parse files data
      if (!versionData.files_json) {
        throw new Error('Version data is incomplete');
      }
      
      let files: Record<string, string>;
      try {
        files = JSON.parse(versionData.files_json);
        if (!files || typeof files !== 'object') {
          throw new Error('Invalid file data format');
        }
      } catch {
        throw new Error('Version data is corrupted');
      }

      // Update WebContainer with historical files
      for (const [filePath, content] of Object.entries(files)) {
        if (content && typeof content === 'string' && content.trim()) {
          await writeFile(filePath, content);
        }
      }

      // Set history mode state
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
        if (error.message.includes('not found')) {
          toast.error('This version is no longer available.');
        } else if (error.message.includes('corrupted')) {
          toast.error('Version data is corrupted. Please try a different version.');
        } else if (error.message.includes('incomplete')) {
          toast.error('Version data is incomplete. Please try a different version.');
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

  const handleRuntimeError = (message: string, suggestedFix?: string) => {
    setRuntimeError({ message, suggestedFix });
    // Auto-clear after 10 seconds if user doesn't interact
    setTimeout(() => setRuntimeError(null), 10000);
  };

  const returnToCurrent = async () => {
    if (!writeFile || !prototype) {
      return;
    }

    // Clear runtime errors when returning to current version
    setRuntimeError(null);
    setVersionSwitching(true);

    try {
      // Load current version files
      const currentFiles = apiClient.getFiles(prototype);
      
      // Update WebContainer with current files
      for (const [filePath, content] of Object.entries(currentFiles)) {
        if (content && typeof content === 'string' && content.trim()) {
          await writeFile(filePath, content);
        }
      }

      // Exit history mode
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


  if (loading) {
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
              onClick={() => router.push('/')}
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
        <div className="bg-amber-100 border-b border-amber-200 px-6 py-3">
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
              className="bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 h-auto text-sm font-semibold rounded-full hover:scale-105 transition-all duration-200 shadow-sm hover:shadow-md"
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
                onClick={() => router.push('/')}
                className="flex items-center space-x-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 px-4 py-3 rounded-full transition-all duration-200 flex-shrink-0 hover:scale-105"
              >
                <ArrowLeft className="h-5 w-5" />
                <span className="text-base font-medium">Gallery</span>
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

            {/* Right: Controls and Metadata - Grouped prototype controls */}
            <div className="flex items-center space-x-4 flex-shrink-0">
              {!isCreating && (
                <>
                  <div className="flex items-center space-x-3 bg-white/60 backdrop-blur-sm px-4 py-2 rounded-full border border-neutral-200/30 shadow-sm">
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
                        <div className="h-4 w-px bg-neutral-300/50" />
                      </>
                    )}
                    <ViewportControls 
                      onViewportChange={setViewport}
                      currentViewport={viewport}
                    />
                    <div className="h-4 w-px bg-neutral-300/50" />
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
                <div className="text-sm text-blue-700 font-medium bg-blue-100/80 backdrop-blur-sm px-4 py-2 rounded-full border border-blue-200/30 shadow-sm">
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
        <div className="flex-1 overflow-auto">
          <div className="h-full min-h-[600px] flex items-center justify-center p-8">
            {isCreating ? (
              <div className="h-full min-h-[600px] flex flex-col p-8 overflow-y-auto">
                <div className="max-w-4xl mx-auto w-full">
                  <div className="mb-8 text-center">
                    <h1 className="text-2xl font-semibold text-neutral-900 mb-3">
                      Building your prototype
                    </h1>
                    <p className="text-neutral-600 text-lg max-w-2xl mx-auto leading-relaxed">
                      &quot;{creationIdea}&quot;
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    {messages.map((message, index) => (
                      <div 
                        key={index} 
                        className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <MessageRenderer rawMessage={message} />
                      </div>
                    ))}
                    {creating && (
                      <div className="flex items-center gap-4 p-6 bg-blue-50/80 backdrop-blur-sm border border-blue-200/30 rounded-2xl animate-in fade-in-0 duration-300 shadow-sm">
                        <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
                        <span className="text-blue-800 text-base font-medium">
                          Building your prototype...
                        </span>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </div>
              </div>
            ) : (
              <WebContainerWrapper 
                prototypeId={prototypeId as string}
                viewport={viewport}
                onWebContainerReady={handleWebContainerReady}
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
          <div className={`w-96 bg-neutral-50/50 flex flex-col h-full ${isCreating ? 'justify-center items-center text-center p-8' : ''}`}>
          
          {/* Runtime Error Banner */}
          {runtimeError && (
            <div className="bg-orange-50/90 backdrop-blur-sm border-b border-orange-200/50 p-4 animate-in slide-in-from-top-2 duration-300">
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0">
                  <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-orange-900">Issue Detected</p>
                  <p className="text-xs text-orange-700 mt-1">{runtimeError.message}</p>
                  {runtimeError.suggestedFix && (
                    <div className="mt-2">
                      <p className="text-xs font-medium text-orange-800">Suggestion:</p>
                      <p className="text-xs text-orange-700">{runtimeError.suggestedFix}</p>
                      <button
                        onClick={() => {
                          setCommand(runtimeError.suggestedFix!);
                          setRuntimeError(null);
                        }}
                        className="mt-2 text-xs bg-orange-600 text-white px-2 py-1 rounded hover:bg-orange-700 transition-colors"
                      >
                        Use This Fix
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setRuntimeError(null)}
                  className="flex-shrink-0 text-orange-500 hover:text-orange-700"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          )}
          
          {/* Creation Sidebar - Simple status */}
          {isCreating ? (
            <div className="space-y-4">
              <div className="w-16 h-16 mx-auto bg-neutral-200/50 rounded-2xl flex items-center justify-center">
                <Loader2 className="h-6 w-6 text-neutral-600 animate-spin" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-neutral-900 mb-2">
                  Build in progress
                </h2>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Follow along in the main area
                </p>
              </div>
            </div>
          ) : (
            /* Dynamic Header - Only show when no messages */
            messages.length === 0 && (
              <div className="px-6 pt-6 pb-3">
                <h2 className="text-lg font-semibold text-neutral-900">
                  Refine Your Design
                </h2>
                <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
                  What would you like to adjust?
                </p>
              </div>
            )
          )}

          {!isCreating && (
            <div className="flex-1 flex flex-col h-0">
              {/* Output Panel - Progressive disclosure */}
              {(messages.length > 0 || modifying) && (
                <div className="flex-1 flex flex-col px-6 pb-6 animate-in slide-in-from-top-2 duration-300 h-0">
                <div className="flex items-center justify-between mb-4 flex-shrink-0">
                  {!modifying && !creating && messages.length > 0 && (
                    <Button
                      variant="ghost"  
                      size="sm"
                      onClick={handleCloseOutput}
                      className="text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 h-8 px-3 rounded-full transition-all duration-200 hover:scale-105 text-xs"
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <div className="flex-1 bg-white/80 backdrop-blur-sm rounded-2xl p-4 overflow-y-auto overflow-x-hidden min-h-0 border border-neutral-200/30 shadow-sm">
                  <div className="space-y-4">
                    {messages.map((message, index) => (
                      <div 
                        key={index} 
                        className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <MessageRenderer rawMessage={message} />
                      </div>
                    ))}
                    {(modifying || creating) && (
                      <div className="flex items-center gap-4 p-6 bg-blue-50/80 backdrop-blur-sm border border-blue-200/30 rounded-2xl animate-in fade-in-0 duration-300 shadow-sm">
                        <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
                        <span className="text-blue-800 text-base font-medium">
                          {creating ? 'Building your prototype...' : 'Making your adjustments...'}
                        </span>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </div>
                </div>
              )}

              {/* Input Panel - Streamlined input card */}
              <div className="flex-shrink-0">
                <div className="p-6">
                  {/* Input Card */}
                  <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-neutral-200/30 shadow-sm">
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
                          className="w-full min-h-[80px] max-h-[140px] p-4 text-base border-0 bg-white/90 backdrop-blur-sm rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none leading-relaxed transition-all duration-200 shadow-sm hover:shadow-md focus:bg-white"
                          disabled={modifying}
                          rows={3}
                        />
                      </div>
                      
                      <Button
                        type="submit"
                        disabled={modifying || !command.trim()}
                        className="w-full flex items-center justify-center space-x-3 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-12 rounded-full transition-all duration-200 hover:shadow-lg hover:shadow-neutral-900/20 hover:scale-105 text-white font-semibold text-sm"
                      >
                        {modifying ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <Send className="h-5 w-5" />
                        )}
                        <span>{modifying ? 'Applying...' : 'Apply Changes'}</span>
                      </Button>
                    </form>
                  </div>

                  {/* Example prompts - Only show when no conversation exists */}
                  {!command.trim() && !modifying && messages.length === 0 && (
                    <div className="mt-6">
                      <div className="text-xs font-medium text-neutral-700 mb-3 px-1">Try these examples:</div>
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
                            className="block w-full text-left p-3 text-xs text-neutral-700 hover:text-blue-700 hover:bg-blue-50/80 backdrop-blur-sm rounded-xl transition-all duration-200 border border-neutral-200/30 hover:border-blue-200/50 hover:scale-105 hover:shadow-sm"
                          >
                            {example}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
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