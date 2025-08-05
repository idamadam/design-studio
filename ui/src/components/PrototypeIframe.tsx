'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ViewportSize, viewportSizes } from '@/components/ViewportControls';
import { createModuleSystem, generateIframeHTML, cleanupModuleSystem, ModuleSystem, ESM_DEPENDENCIES } from '@/lib/esm-transform';
import { apiClient } from '@/lib/simple-api-client';

interface PrototypeIframeProps {
  prototypeId: string;
  viewingVersionId?: string | null;
  viewport?: ViewportSize;
  onReady?: (reload: () => Promise<void>) => void;
  onRuntimeError?: (errorMessage: string, suggestedFix?: string) => void;
}

export default function PrototypeIframe({ 
  prototypeId, 
  viewingVersionId,
  viewport,
  onReady,
  onRuntimeError
}: PrototypeIframeProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const moduleSystemRef = useRef<ModuleSystem | null>(null);

  // Initialize data first (like the original working version)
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
          // Current version: Use current module system
          console.log(`[PrototypeIframe] Loading current version of prototype ${prototypeId}`);
          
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
    };
  }, [prototypeId, viewingVersionId]);

  // Initialize iframe after data is ready (separate useEffect like the original)
  useEffect(() => {
    if (loading || error || !moduleSystemRef.current || !iframeRef.current) return;
    
    async function initializeIframe() {
      const moduleSystem = moduleSystemRef.current!;
      
      try {
        // Get CSS - either from pre-compiled assets or current prototype
        let compiledCSS = '';
        
        if (moduleSystem.preCompiled && moduleSystem.css) {
          compiledCSS = moduleSystem.css;
          console.log(`[PrototypeIframe] Using pre-compiled CSS (${compiledCSS.length} chars)`);
        } else {
          const prototype = await apiClient.getPrototype(prototypeId);
          compiledCSS = prototype.compiled_css || '';
          console.log(`[PrototypeIframe] Using current prototype CSS (${compiledCSS.length} chars)`);
        }
        
        // Generate HTML for iframe - same for both current and historical versions
        const html = generateIframeHTML(moduleSystem, compiledCSS);
        
        // Use blob URL instead of srcdoc to avoid CORS issues with external CSS
        const blob = new Blob([html], { type: 'text/html' });
        const blobUrl = URL.createObjectURL(blob);
        iframeRef.current!.src = blobUrl;
        
        // Expose reload function after iframe is set up
        if (onReady) {
          const reload = async () => {
            // Reload by re-triggering the data initialization
            window.location.reload();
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
  }, [loading, error, prototypeId, viewingVersionId, onReady]);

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

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center mx-auto">
            <div className="animate-spin h-6 w-6 border-2 border-white/30 border-t-white rounded-full" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-neutral-900">Loading prototype</h3>
            <p className="text-sm text-neutral-600">Setting up modules...</p>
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