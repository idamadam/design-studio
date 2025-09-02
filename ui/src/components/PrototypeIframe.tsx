'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ViewportSize, viewportSizes } from '@/components/ViewportControls';
import { createModuleSystem, generateIframeHTML, cleanupModuleSystem, ModuleSystem, ESM_DEPENDENCIES } from '@/lib/esm-transform';
import { apiClient } from '@/lib/simple-api-client';

interface PrototypeIframeProps {
  prototypeId: string;
  viewingVersionId?: string | null;
  viewport?: ViewportSize;
  refreshKey?: number; // Force iframe re-initialization when this changes
  onReady?: (reload: () => Promise<void>) => void;
  onRuntimeError?: (errorInfo: Record<string, unknown>) => void;
  onIframeRef?: (iframe: HTMLIFrameElement | null) => void; // Expose iframe ref to parent
}

export default function PrototypeIframe({ 
  prototypeId, 
  viewingVersionId,
  viewport,
  refreshKey,
  onReady,
  onRuntimeError,
  onIframeRef
}: PrototypeIframeProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLoadingState, setShowLoadingState] = useState(false);
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const moduleSystemRef = useRef<ModuleSystem | null>(null);

  // Timer to show loading state only if loading takes longer than expected
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (loading) {
      // Show loading state after 800ms if still loading
      timer = setTimeout(() => {
        setShowLoadingState(true);
      }, 800);
    } else {
      // Hide loading state immediately when loading completes
      setShowLoadingState(false);
    }
    
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [loading]);

  // Initialize data first (like the original working version)
  // Include refreshKey in dependencies to trigger re-initialization
  useEffect(() => {
    let isCancelled = false;

    async function initializeData() {
      try {
        setLoading(true);
        setError(null);

        if (viewingVersionId) {
          // Historical version: Use pre-compiled assets from database
          console.log(`[PrototypeIframe] Loading historical version ${viewingVersionId}`);
          
          try {
            const versionData = await apiClient.getCompiledModulesForVersion(viewingVersionId);
            
            if (isCancelled) return;

            // Create a module system compatible with generateIframeHTML
            // The pre-compiled JavaScript is already bundled, so we just need to create a blob URL
            const bundledJS = versionData.modules['App.js']; // Pre-compiled bundle
            if (!bundledJS) {
              throw new Error('No compiled JavaScript found for this version');
            }

            const blob = new Blob([bundledJS], { type: 'application/javascript' });
            const mainModuleUrl = URL.createObjectURL(blob);

            const moduleSystem = {
              moduleUrls: new Map([['App.js', mainModuleUrl]]),
              importMap: ESM_DEPENDENCIES, // Need external dependencies for pre-compiled bundles
              mainModuleUrl,
              preCompiled: true,
              css: versionData.css
            };

            moduleSystemRef.current = moduleSystem;
            setLoading(false);
            
            console.log(`[PrototypeIframe] Historical version ${viewingVersionId} loaded with pre-compiled assets`);
            
          } catch (versionError) {
            console.error(`[PrototypeIframe] Failed to load version ${viewingVersionId}:`, versionError);
            throw new Error(`Historical version not available: ${versionError instanceof Error ? versionError.message : 'Unknown error'}`);
          }
          
        } else {
          // Current version: Try authenticated API first, fall back to public API
          console.log(`[PrototypeIframe] Loading current version of prototype ${prototypeId}`);
          
          try {
            // Try authenticated API first
            const prototype = await apiClient.getPrototype(prototypeId);
            const files = apiClient.getFiles(prototype);
            
            if (!files || Object.keys(files).length === 0) {
              throw new Error('No component files found in prototype');
            }

            const moduleSystem = await createModuleSystem(prototypeId);
            
            if (isCancelled) return;

            moduleSystemRef.current = moduleSystem;
            setLoading(false);
            
            console.log(`[PrototypeIframe] Current version of prototype ${prototypeId} loaded`);
            
          } catch (authError) {
            console.log(`[PrototypeIframe] Auth failed, trying public API: ${authError instanceof Error ? authError.message : 'Unknown error'}`);
            
            // Fall back to public API
            try {
              const publicPrototype = await apiClient.getPublicPrototype(prototypeId);
              
              if (!publicPrototype.compiled_js) {
                throw new Error('No compiled JavaScript found for this prototype');
              }

              const blob = new Blob([publicPrototype.compiled_js], { type: 'application/javascript' });
              const mainModuleUrl = URL.createObjectURL(blob);

              const moduleSystem = {
                moduleUrls: new Map([['App.js', mainModuleUrl]]),
                importMap: ESM_DEPENDENCIES,
                mainModuleUrl,
                preCompiled: true,
                css: publicPrototype.compiled_css,
                publicData: publicPrototype // Store public data for theme access
              };

              if (isCancelled) return;

              moduleSystemRef.current = moduleSystem;
              setLoading(false);
              
              console.log(`[PrototypeIframe] Public prototype ${prototypeId} loaded with pre-compiled assets`);
              
            } catch (publicError) {
              console.error(`[PrototypeIframe] Both auth and public API failed:`, publicError);
              throw publicError;
            }
          }
        }

      } catch (err) {
        if (isCancelled) return;
        
        console.error('[PrototypeIframe] Data initialization failed:', err);
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMessage);
        setLoading(false);
      }
    }

    initializeData();

    // Cleanup
    return () => {
      isCancelled = true;
      if (moduleSystemRef.current) {
        // Cleanup module system (handles both current and historical)
        cleanupModuleSystem(moduleSystemRef.current);
        moduleSystemRef.current = null;
      }
      // Clear iframe reference on cleanup
      if (onIframeRef) {
        onIframeRef(null);
      }
    };
  }, [prototypeId, viewingVersionId, refreshKey, onIframeRef]);

  // Initialize iframe after data is ready (separate useEffect like the original)
  useEffect(() => {
    if (loading || error || !moduleSystemRef.current || !iframeRef.current) return;
    
    async function initializeIframe() {
      const moduleSystem = moduleSystemRef.current!;
      
      try {
        // Get CSS and theme - either from pre-compiled assets or current prototype
        let compiledCSS = '';
        let theme = 'default';
        
        // Get theme information - check if we have public data stored in module system
        if (moduleSystem.publicData) {
          theme = moduleSystem.publicData.design_system || 'default';
        } else {
          // Always fetch prototype to get theme information
          const prototype = await apiClient.getPrototype(prototypeId);
          theme = prototype.design_system || 'default';
        }
        
        if (moduleSystem.preCompiled && moduleSystem.css) {
          compiledCSS = moduleSystem.css;
          console.log(`[PrototypeIframe] Using pre-compiled CSS (${compiledCSS.length} chars) with ${theme} theme`);
        } else if (moduleSystem.publicData) {
          compiledCSS = moduleSystem.publicData.compiled_css || '';
          console.log(`[PrototypeIframe] Using public prototype CSS (${compiledCSS.length} chars) with ${theme} theme`);
        } else {
          const prototype = await apiClient.getPrototype(prototypeId);
          compiledCSS = prototype.compiled_css || '';
          console.log(`[PrototypeIframe] Using current prototype CSS (${compiledCSS.length} chars) with ${theme} theme`);
        }
        
        // Extract timeline data if it exists
        let timelineData = null;
        try {
          let timelineJson = moduleSystem.publicData?.files?.['timeline.json'];
          
          if (!timelineJson) {
            // Try to get timeline from current prototype
            const prototype = await apiClient.getPrototype(prototypeId);
            const files = apiClient.getFiles(prototype);
            timelineJson = files?.['timeline.json'];
          }
          
          if (timelineJson) {
            const parsed = JSON.parse(timelineJson);
            if (parsed?.moments?.length > 0) {
              timelineData = parsed;
              console.log(`[PrototypeIframe] Timeline loaded with ${parsed.moments.length} moments`);
            }
          }
        } catch (error) {
          console.warn('[PrototypeIframe] Failed to load timeline data:', error);
        }

        // Generate HTML for iframe with theme-specific CSS variables and timeline data
        const html = generateIframeHTML(moduleSystem, compiledCSS, theme, timelineData);
        
        // Use blob URL instead of srcdoc to avoid CORS issues with external CSS
        const blob = new Blob([html], { type: 'text/html' });
        const blobUrl = URL.createObjectURL(blob);
        iframeRef.current!.src = blobUrl;

        // Expose iframe reference to parent
        if (onIframeRef && iframeRef.current) {
          onIframeRef(iframeRef.current);
        }
        
        // Expose reload function after iframe is set up
        if (onReady) {
          const reload = async () => {
            // Re-initialize the iframe by clearing current state and triggering re-render
            setLoading(true);
            setError(null);
            if (moduleSystemRef.current) {
              cleanupModuleSystem(moduleSystemRef.current);
              moduleSystemRef.current = null;
            }
            // The useEffect will re-trigger due to state changes
          };
          onReady(reload);
        }
        
        console.log(`[PrototypeIframe] Iframe initialized successfully for ${viewingVersionId ? 'historical' : 'current'} version`);
        
      } catch (err) {
        console.error('[PrototypeIframe] Iframe initialization failed:', err);
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMessage);
      }
    }

    initializeIframe();
  }, [loading, error, prototypeId, viewingVersionId, onReady, onIframeRef]);

  // Handle runtime error messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'design-studio-modern-renderer') {
        return;
      }

      const errorInfo = event.data.errorInfo;
      if (!errorInfo || typeof errorInfo !== 'object' || !errorInfo.message) {
        return;
      }

      console.error('[PrototypeIframe] Runtime Error:', errorInfo);

      // Pass both raw message for display AND technical context for model fixes
      const errorForParent = {
        ...errorInfo, // Raw error info including message
        technicalDetails: {
          phase: 'runtime',
          message: errorInfo.message,
          file: errorInfo.file,
          line: errorInfo.line,
          stack: errorInfo.stack,
          type: errorInfo.type
        }
      };

      if (onRuntimeError) {
        onRuntimeError(errorForParent);
      }

      // Also show error locally in the iframe (optional - can remove if not needed)
      const errorMessage = String(errorInfo.message || 'Runtime error').substring(0, 80);
      if (errorMessage) {
        setError(errorMessage);
        setTimeout(() => {
          setError(prev => prev === errorMessage ? null : prev);
        }, 30000);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRuntimeError]);

  // Loading state - only show if loading takes longer than 800ms
  if (loading && showLoadingState) {
    return (
      <div className="w-full h-full min-h-[600px] relative flex justify-center">
        <div 
          className="relative border border-neutral-200 bg-neutral-50 rounded-lg shadow-sm overflow-hidden flex items-center justify-center"
          style={{
            width: viewport ? (viewport === 'desktop' ? '100%' : `${viewportSizes[viewport].width}px`) : '100%',
            height: viewport ? (viewport === 'desktop' ? '100%' : `${viewportSizes[viewport].height}px`) : '100%',
            minHeight: viewport ? (viewport === 'desktop' ? '600px' : `${viewportSizes[viewport].height}px`) : '600px',
            maxWidth: viewport ? (viewport === 'desktop' ? '100%' : `${viewportSizes[viewport].width}px`) : '100%'
          }}
        >
          <div className="flex flex-col items-center space-y-3">
            <div className="w-6 h-6 border-2 border-neutral-300 border-t-neutral-600 rounded-full animate-spin"></div>
            <p className="text-sm text-neutral-500">Loading prototype...</p>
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
                  <h3 className="font-semibold text-blue-800 mb-2">ESM Renderer Benefits:</h3>
                  <ul className="space-y-1 text-blue-700 text-xs">
                    <li>• ⚡ Instant loading (2-3 seconds)</li>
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
        className="relative border border-neutral-200 bg-neutral-50 rounded-lg shadow-sm overflow-hidden"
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