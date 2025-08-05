'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ViewportSize, viewportSizes } from '@/components/ViewportControls';
import { createModuleSystem, generateIframeHTML, cleanupModuleSystem, ModuleSystem } from '@/lib/esm-transform';
import { apiClient } from '@/lib/simple-api-client';

interface ModernPrototypeRendererProps {
  prototypeId: string;
  viewport?: ViewportSize;
  onWebContainerReady?: (writeFile: (filePath: string, content: string) => Promise<void>) => void;
  onRuntimeError?: (errorMessage: string, suggestedFix?: string) => void;
}

interface LoadingStep {
  step: string;
  status: 'pending' | 'active' | 'completed' | 'error';
  details?: string;
}

export default function ModernPrototypeRenderer({ 
  prototypeId, 
  viewport,
  onWebContainerReady,
  onRuntimeError
}: ModernPrototypeRendererProps) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingSteps, setLoadingSteps] = useState<LoadingStep[]>([
    { step: 'Loading prototype data', status: 'active' },
    { step: 'Processing components', status: 'pending' },
    { step: 'Creating module system', status: 'pending' },
    { step: 'Launching prototype', status: 'pending' },
    { step: 'Ready to use', status: 'pending' }
  ]);
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const moduleSystemRef = useRef<ModuleSystem | null>(null);
  const writeFileExposedRef = useRef(false);
  const initializingRef = useRef(false);

  // Mount effect
  useEffect(() => {
    setMounted(true);
  }, []);

  const updateLoadingStep = (stepName: string, status: LoadingStep['status'], details?: string) => {
    setLoadingSteps(prev => prev.map(step => {
      if (step.step === stepName) {
        return { ...step, status, details };
      }
      if (status === 'active' && step.status === 'active' && step.step !== stepName) {
        return { ...step, status: 'completed' };
      }
      return step;
    }));
  };

  // Initialize data first, then render iframe
  useEffect(() => {
    if (!mounted) return;
    
    async function initializeData() {
      if (initializingRef.current) return;
      initializingRef.current = true;
      
      try {
        // Step 1: Load prototype data
        updateLoadingStep('Loading prototype data', 'active');
        const prototype = await apiClient.getPrototype(prototypeId);
        updateLoadingStep('Loading prototype data', 'completed');
        
        // Step 2: Process components
        updateLoadingStep('Processing components', 'active', 'Parsing files...');
        const files = apiClient.getFiles(prototype);
        
        if (!files || Object.keys(files).length === 0) {
          throw new Error('No component files found in prototype');
        }
        
        console.log(`[ModernRenderer] Processing ${Object.keys(files).length} files:`, Object.keys(files));
        updateLoadingStep('Processing components', 'completed', `${Object.keys(files).length} files processed`);
        
        // Step 3: Create module system
        updateLoadingStep('Creating module system', 'active', 'Building import map...');
        const moduleSystem = await createModuleSystem(prototypeId);
        moduleSystemRef.current = moduleSystem;
        
        console.log('[ModernRenderer] Module system created:', {
          modules: moduleSystem.moduleUrls.size,
          imports: Object.keys(moduleSystem.importMap).length
        });
        updateLoadingStep('Creating module system', 'completed');
        updateLoadingStep('Launching prototype', 'active', 'Preparing iframe...');
        
        // Now we're ready to show the iframe
        setLoading(false);
        
      } catch (err) {
        console.error('[ModernRenderer] Data initialization failed:', err);
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        
        // Find the active step to mark as error
        const activeStep = loadingSteps.find(s => s.status === 'active');
        if (activeStep) {
          updateLoadingStep(activeStep.step, 'error', errorMessage);
        }
        
        setError(errorMessage);
        setLoading(false);
      } finally {
        initializingRef.current = false;
      }
    }

    initializeData();
    
    // Cleanup on unmount
    return () => {
      if (moduleSystemRef.current) {
        cleanupModuleSystem(moduleSystemRef.current);
        moduleSystemRef.current = null;
      }
    };
  }, [prototypeId, mounted]);

  // Initialize iframe after component mounts and data is ready
  useEffect(() => {
    if (loading || error || !moduleSystemRef.current || !iframeRef.current) return;
    
    async function initializeIframe() {
      const moduleSystem = moduleSystemRef.current!;
      
      try {
        updateLoadingStep('Launching prototype', 'active', 'Starting React app...');
        
        // Get compiled CSS from the prototype
        const prototype = await apiClient.getPrototype(prototypeId);
        const compiledCSS = prototype.compiled_css;
        
        // Generate HTML for iframe with compiled CSS
        const html = generateIframeHTML(moduleSystem, compiledCSS);
        
        // Debug: Log the generated HTML (first 500 chars)
        console.log('[ModernRenderer] Generated HTML preview:', html.substring(0, 500) + '...');
        console.log('[ModernRenderer] Main module URL:', moduleSystem.mainModuleUrl);
        console.log('[ModernRenderer] Import map entries:', Object.keys(moduleSystem.importMap).slice(0, 10));
        
        // Debug: Check iframe before setting content
        console.log('[ModernRenderer] Setting iframe content, length:', html.length);
        console.log('[ModernRenderer] Iframe element:', iframeRef.current);
        
        // Use blob URL instead of srcdoc to avoid CORS issues with external CSS
        const blob = new Blob([html], { type: 'text/html' });
        const blobUrl = URL.createObjectURL(blob);
        iframeRef.current!.src = blobUrl;
        
        // Verify the blob URL was set
        setTimeout(() => {
          if (iframeRef.current) {
            const actualSrc = iframeRef.current.src;
            console.log('[ModernRenderer] Blob URL verification:', actualSrc);
            console.log('[ModernRenderer] Blob URL set successfully:', !!actualSrc && actualSrc.startsWith('blob:'));
          }
        }, 100);
        
        // Debug: Add load event listener
        const handleIframeLoad = () => {
          console.log('[ModernRenderer] Iframe loaded successfully');
          try {
            const iframeDoc = iframeRef.current?.contentDocument;
            if (iframeDoc) {
              console.log('[ModernRenderer] Iframe document title:', iframeDoc.title);
              console.log('[ModernRenderer] Iframe body content:', iframeDoc.body?.innerHTML?.substring(0, 200));
            }
          } catch (e) {
            console.log('[ModernRenderer] Cannot access iframe content (CORS):', e instanceof Error ? e.message : 'Unknown error');
          }
        };
        
        const handleIframeError = (e: Event) => {
          console.error('[ModernRenderer] Iframe failed to load:', e);
        };
        
        iframeRef.current!.addEventListener('load', handleIframeLoad);
        iframeRef.current!.addEventListener('error', handleIframeError);
        
        updateLoadingStep('Launching prototype', 'completed');
        updateLoadingStep('Ready to use', 'active');
        
        // Give the iframe a moment to load
        await new Promise(resolve => setTimeout(resolve, 1000));
        updateLoadingStep('Ready to use', 'completed');
        
      } catch (err) {
        console.error('[ModernRenderer] Iframe initialization failed:', err);
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMessage);
      }
    }

    initializeIframe();
  }, [loading, error, moduleSystemRef.current]);

  // Handle cross-origin error messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'design-studio-modern-renderer') {
        return;
      }

      const errorInfo = event.data.errorInfo;
      if (!errorInfo || typeof errorInfo !== 'object' || !errorInfo.message) {
        return;
      }

      console.error('[ModernRenderer] Runtime Error:', errorInfo);

      // Create user-friendly error message
      let friendlyMessage = '';
      let suggestedFix = '';

      if (errorInfo.type === 'javascript-error') {
        const errorMsg = errorInfo.message;
        
        if (errorMsg.includes("doesn't provide an export named")) {
          const match = errorMsg.match(/doesn't provide an export named[:\s]*['"]?([^'"]*)['"]?/i);
          const exportName = match?.[1] || 'unknown';
          friendlyMessage = `Import Error: '${exportName}' is not a valid export.`;
          
          if (exportName === 'Help') {
            suggestedFix = `Replace "{ Help }" with "{ HelpCircle }" or "{ Info }" from 'lucide-react'`;
          } else if (exportName.match(/^[A-Z]/)) {
            suggestedFix = `Check the correct name for '${exportName}' in the documentation`;
          } else {
            suggestedFix = `Verify that '${exportName}' is exported from the module`;
          }
        } else if (errorMsg.includes('Cannot resolve module')) {
          friendlyMessage = `Module Error: Unable to find the imported module.`;
          suggestedFix = 'Check that the module name is spelled correctly';
        } else {
          friendlyMessage = `JavaScript Error: ${errorMsg}`;
          suggestedFix = 'Review the code and check for syntax errors';
        }
      } else if (errorInfo.type === 'promise-rejection') {
        friendlyMessage = `Promise Error: ${errorInfo.message}`;
        suggestedFix = 'Check for missing await keywords or add error handling';
      }

      if (onRuntimeError && friendlyMessage) {
        onRuntimeError(friendlyMessage, suggestedFix);
      }

      if (friendlyMessage) {
        setError(friendlyMessage);
        setTimeout(() => {
          setError(prev => prev === friendlyMessage ? null : prev);
        }, 30000);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRuntimeError]);

  // Expose writeFile capability
  useEffect(() => {
    if (!loading && moduleSystemRef.current && onWebContainerReady && !writeFileExposedRef.current) {
      const writeFile = async (filePath: string | null | undefined, content: string | null | undefined) => {
        const safePath = filePath || 'App.tsx';
        
        if (!content || content.trim() === '') {
          console.warn(`[ModernRenderer] Skipping write to ${safePath} - content is empty`);
          return;
        }

        try {
          console.log(`[ModernRenderer] Updating file: ${safePath}`);
          
          // Get current files and update
          const prototype = await apiClient.getPrototype(prototypeId);
          const currentFiles = apiClient.getFiles(prototype);
          
          // Update the specific file
          const updatedFiles = {
            ...currentFiles,
            [safePath]: content
          };
          
          // Recreate module system with updated files
          const newModuleSystem = await createModuleSystem(updatedFiles);
          
          // Cleanup old system
          if (moduleSystemRef.current) {
            cleanupModuleSystem(moduleSystemRef.current);
          }
          
          moduleSystemRef.current = newModuleSystem;
          
          // Update iframe with new content
          const updatedPrototype = await apiClient.getPrototype(prototypeId);
          const compiledCSS = updatedPrototype.compiled_css;
          const html = generateIframeHTML(newModuleSystem, compiledCSS);
          if (iframeRef.current) {
            const blob = new Blob([html], { type: 'text/html' });
            const blobUrl = URL.createObjectURL(blob);
            iframeRef.current.src = blobUrl;
          }
          
          console.log(`[ModernRenderer] Successfully updated ${safePath}`);
          
        } catch (error) {
          console.error(`[ModernRenderer] Failed to update file ${safePath}:`, error);
          throw new Error(`Failed to update file: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      };
      
      writeFileExposedRef.current = true;
      
      const timer = setTimeout(() => {
        console.log(`[ModernRenderer] Exposing writeFile function for prototype: ${prototypeId}`);
        onWebContainerReady(writeFile);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [loading, onWebContainerReady, prototypeId]);

  // Reset writeFile exposure flag when prototypeId changes
  useEffect(() => {
    writeFileExposedRef.current = false;
  }, [prototypeId]);

  // Loading state
  if (!mounted || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center space-y-6">
            <div className="relative">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-sm">
                <div className="animate-spin h-8 w-8 border-2 border-white/30 border-t-white rounded-full" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-xl font-semibold text-neutral-900">Modern renderer loading</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Instant loading with ESM modules
              </p>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-neutral-200/30 shadow-sm">
            <div className="space-y-4">
              {loadingSteps.map((step, index) => (
                <div key={index} className="flex items-start space-x-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {step.status === 'completed' && (
                      <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center shadow-sm">
                        <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                    {step.status === 'active' && (
                      <div className="h-5 w-5 rounded-full border-2 border-blue-500 flex items-center justify-center bg-white shadow-sm">
                        <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                      </div>
                    )}
                    {step.status === 'error' && (
                      <div className="h-5 w-5 rounded-full bg-red-500 flex items-center justify-center shadow-sm">
                        <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </div>
                    )}
                    {step.status === 'pending' && (
                      <div className="h-5 w-5 rounded-full border-2 border-neutral-300 bg-white shadow-sm" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${
                      step.status === 'completed' ? 'text-green-600' :
                      step.status === 'active' ? 'text-blue-600' :
                      step.status === 'error' ? 'text-red-600' :
                      'text-neutral-400'
                    }`}>
                      {step.step}
                    </p>
                    {step.details && (step.status === 'active' || step.status === 'error') && (
                      <p className={`text-xs mt-0.5 ${
                        step.status === 'error' ? 'text-red-500' : 'text-neutral-500'
                      }`}>
                        {step.details}
                      </p>
                    )}
                  </div>

                  {step.status === 'active' && (
                    <div className="flex-shrink-0">
                      <div className="flex space-x-1">
                        <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <div className="h-1.5 w-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="text-center text-xs text-neutral-500 space-y-1 bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-4 border border-blue-200/30">
            <p>⚡ Modern ESM rendering - loads in seconds, not minutes</p>
            <p>🚀 Full React ecosystem with zero build time</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    const isRuntimeError = error.includes('Import Error:') || error.includes('Runtime Error:') || error.includes('Promise Error:');
    
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-2xl space-y-6">
          <div className="flex justify-center">
            <div className={`h-16 w-16 rounded-2xl flex items-center justify-center backdrop-blur-sm border shadow-sm ${
              isRuntimeError ? 'bg-orange-100/80 border-orange-200/50' : 'bg-red-100/80 border-red-200/50'
            }`}>
              <svg className={`h-8 w-8 ${isRuntimeError ? 'text-orange-600' : 'text-red-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>

          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold text-neutral-900">
              {isRuntimeError ? 'Code Issue Detected' : 'Unable to Load Prototype'}
            </h2>
            
            <div className="text-sm text-neutral-600 space-y-2">
              <p className="font-medium">{error}</p>
              
              {isRuntimeError && (
                <div className="mt-4 p-4 bg-blue-50/80 backdrop-blur-sm border border-blue-200/50 rounded-2xl text-left shadow-sm">
                  <h3 className="font-semibold text-blue-800 mb-2">Modern Renderer Benefits:</h3>
                  <ul className="space-y-1 text-blue-700 text-xs">
                    <li>• ⚡ Instant loading (2-3 seconds vs 2-3 minutes)</li>
                    <li>• 🌐 Works on all devices and networks</li>
                    <li>• 🔧 Use the modify feature to fix code issues</li>
                    <li>• 📱 Better mobile compatibility</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-center space-x-3">
            {isRuntimeError && (
              <button
                onClick={() => setError(null)}
                className="px-6 py-3 bg-blue-600 text-white text-sm rounded-full hover:bg-blue-700 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md"
              >
                Continue Anyway
              </button>
            )}
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-neutral-900 text-white text-sm rounded-full hover:bg-neutral-800 transition-all duration-200 hover:scale-105 font-medium shadow-sm hover:shadow-md"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Success state - render iframe
  const viewportDimensions = viewport ? viewportSizes[viewport] : { width: '100%', height: '600px' };
  const isResponsive = !viewport || viewport === 'desktop';

  return (
    <div className="w-full h-full min-h-[600px] relative flex justify-center">
      <div 
        className="relative border border-neutral-200 bg-white rounded-lg shadow-sm overflow-hidden"
        style={{
          width: isResponsive ? '100%' : `${viewportDimensions.width}px`,
          height: isResponsive ? '100%' : `${viewportDimensions.height}px`,
          minHeight: isResponsive ? '600px' : `${viewportDimensions.height}px`,
          maxWidth: isResponsive ? '100%' : `${viewportDimensions.width}px`
        }}
      >
        <iframe
          ref={iframeRef}
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-same-origin"
          style={{ 
            width: '100%',
            height: '100%',
            minHeight: isResponsive ? '600px' : `${viewportDimensions.height}px`
          }}
        />
      </div>
    </div>
  );
}