'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WebContainer, WebContainerProcess } from '@webcontainer/api';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';

import { ViewportSize, viewportSizes } from '@/components/ViewportControls';

interface WebContainerPrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
  onWebContainerReady?: (writeFile: (filePath: string, content: string) => Promise<void>) => void;
  onRuntimeError?: (errorMessage: string, suggestedFix?: string) => void;
}

// Global WebContainer instance with per-prototype workspaces
let globalWebContainer: WebContainer | null = null;
let initializationPromise: Promise<WebContainer> | null = null;

// Track dev server processes per prototype
const devServerProcesses = new Map<string, WebContainerProcess>();

// Track which prototypes have had dependencies installed
const prototypeDependenciesInstalled = new Set<string>();

async function getWebContainerInstance(): Promise<WebContainer> {
  // If already initializing, wait for that to complete
  if (initializationPromise) {
    return initializationPromise;
  }
  
  // If already initialized, return existing instance
  if (globalWebContainer) {
    return globalWebContainer;
  }
  
  // Start initialization
  initializationPromise = WebContainer.boot().then(container => {
    globalWebContainer = container;
    initializationPromise = null;
    return container;
  }).catch(error => {
    // Reset state on error so it can be retried
    initializationPromise = null;
    globalWebContainer = null;
    console.error('Failed to boot WebContainer:', error);
    throw error;
  });
  
  return initializationPromise;
}

// Helper function to detect browser name
function getBrowserName(): string {
  const userAgent = navigator.userAgent;
  if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) return 'Chrome';
  if (userAgent.includes('Edg')) return 'Edge';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari';
  return 'Unknown';
}

// Check WebContainer compatibility
function checkWebContainerCompatibility() {
  const issues: string[] = [];
  
  // Check if we're in a browser environment
  if (typeof window === 'undefined') {
    issues.push('Server-side rendering detected');
    return { compatible: false, issues };
  }
  
  // Check for crossOriginIsolated
  if (!window.crossOriginIsolated) {
    issues.push('crossOriginIsolated is false - missing COOP/COEP headers or network interference');
  }
  
  // Check for SharedArrayBuffer support
  if (typeof SharedArrayBuffer === 'undefined') {
    issues.push('SharedArrayBuffer is not available');
  }
  
  // Check for Worker support
  if (typeof Worker === 'undefined') {
    issues.push('Web Workers are not supported');
  }
  
  // Additional debugging information
  const debugInfo = {
    // Browser capabilities
    crossOriginIsolated: window.crossOriginIsolated,
    sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
    worker: typeof Worker !== 'undefined',
    
    // Network and security context
    isSecureContext: window.isSecureContext,
    location: {
      protocol: window.location.protocol,
      hostname: window.location.hostname,
      port: window.location.port
    },
    
    // Browser information
    userAgent: navigator.userAgent,
    browserName: getBrowserName(),
    
    // Detected issues
    issues: issues.length > 0 ? issues : 'All checks passed'
  };
  
  // Log compatibility status with enhanced debugging
  console.log('[WebContainer Compatibility]', debugInfo);
  
  // Log specific guidance based on detected issues
  if (!window.crossOriginIsolated) {
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isLocalNetwork = window.location.hostname.startsWith('192.168.') || window.location.hostname.startsWith('10.') || window.location.hostname.startsWith('172.');
    const isSecure = window.location.protocol === 'https:';
    
    console.warn('[WebContainer] crossOriginIsolated is false. This usually indicates:');
    console.warn('  • Missing COOP/COEP headers from the server');
    
    if (isLocalNetwork && !isSecure) {
      console.warn('  • For local network access, try localhost (127.0.0.1) instead');
      console.warn('  • Some browsers are stricter with network IPs vs localhost');
    } else if (!isLocalhost && !isSecure) {
      console.warn('  • Non-localhost domains require HTTPS for crossOriginIsolated');
    }
    
    console.warn('  • Corporate firewall/proxy stripping security headers');
    console.warn('  • CDN not forwarding required headers');
    console.warn('  • Browser extensions blocking headers');
  }
  
  if (typeof SharedArrayBuffer === 'undefined') {
    console.warn('[WebContainer] SharedArrayBuffer is not available. This can be caused by:');
    console.warn('  • Browser security settings');
    console.warn('  • Corporate IT policies');
    console.warn('  • Outdated browser version');
  }
  
  return {
    compatible: issues.length === 0,
    issues
  };
}

export default function WebContainerPrototype({ 
  prototypeId, 
  viewport,
  onWebContainerReady,
  onRuntimeError
}: WebContainerPrototypeProps) {
  // Only render on client side to avoid SSR issues
  const [mounted, setMounted] = useState(false);
  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null);
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const writeFileExposedRef = useRef(false);
  const [compatibilityCheck, setCompatibilityCheck] = useState<{compatible: boolean, issues: string[]} | null>(null);
  const [loadingSteps, setLoadingSteps] = useState<{
    step: string;
    status: 'pending' | 'active' | 'completed';
    details?: string;
  }[]>([
    { step: 'Preparing workspace', status: 'active' },
    { step: 'Setting up project files', status: 'pending' },
    { step: 'Adding design tools', status: 'pending' },
    { step: 'Launching prototype', status: 'pending' },
    { step: 'Ready to use', status: 'pending' }
  ]);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const initializingRef = useRef(false);

  // Mount effect to ensure client-side only rendering
  useEffect(() => {
    setMounted(true);
    // Check WebContainer compatibility once mounted
    const compat = checkWebContainerCompatibility();
    setCompatibilityCheck(compat);
  }, []);

  const updateLoadingStep = (stepName: string, status: 'active' | 'completed', details?: string) => {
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

  useEffect(() => {
    // Only initialize after component is mounted on client
    if (!mounted) return;
    
    // Check compatibility before attempting WebContainer initialization
    if (compatibilityCheck && !compatibilityCheck.compatible) {
      setError(`WebContainer is not supported in this environment: ${compatibilityCheck.issues.join(', ')}`);
      setLoading(false);
      return;
    }
    
    async function initWebContainer() {
      // Prevent multiple initializations
      if (initializingRef.current) {
        return;
      }
      initializingRef.current = true;
      
      try {
        // Get or create WebContainer instance
        updateLoadingStep('Preparing workspace', 'active');
        const container = await getWebContainerInstance();
        setWebcontainer(container);
        updateLoadingStep('Preparing workspace', 'completed');

        // Load prototype data
        updateLoadingStep('Setting up project files', 'active');
        const prototype = await apiClient.getPrototype(prototypeId);
        
        // Mount file system in isolated directory
        await mountPrototypeFiles(container, prototype, prototypeId);
        updateLoadingStep('Setting up project files', 'completed', 'Project structure ready');
        
        // Install dependencies for this prototype
        updateLoadingStep('Adding design tools', 'active', 'This may take 2-3 minutes...');
        await installDependencies(container, prototypeId, (message: string) => {
          updateLoadingStep('Adding design tools', 'active', message);
        });
        updateLoadingStep('Adding design tools', 'completed');
        
        // Start dev server for this prototype
        updateLoadingStep('Launching prototype', 'active');
        const serverUrl = await startDevServer(container, prototypeId);
        setUrl(serverUrl);
        updateLoadingStep('Launching prototype', 'completed');
        
        updateLoadingStep('Ready to use', 'active');
        // Give the server a moment to fully initialize
        await new Promise(resolve => setTimeout(resolve, 1000));
        updateLoadingStep('Ready to use', 'completed');
        
        // Clear any previous errors on successful initialization
        setError(null);
        setLoading(false);
      } catch (err) {
        console.error('WebContainer initialization failed:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoading(false);
      } finally {
        initializingRef.current = false;
      }
    }

    initWebContainer();
    
    // Don't teardown on unmount since other components might be using it
    return () => {
      // Kill the dev server for this prototype to free up the port
      const process = devServerProcesses.get(prototypeId);
      if (process) {
        process.kill();
        devServerProcesses.delete(prototypeId);
      }
    };
  }, [prototypeId, mounted, compatibilityCheck]);


  // Setup cross-origin error capture via postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Verify the message is from our WebContainer
      if (event.data?.source !== 'design-studio-webcontainer') {
        return;
      }

      const errorInfo = event.data.errorInfo;
      
      // Validate error info structure before processing
      if (!errorInfo || typeof errorInfo !== 'object') {
        return;
      }
      
      // Ensure required fields are present and non-empty
      if (!errorInfo.type || !errorInfo.message || typeof errorInfo.message !== 'string' || errorInfo.message.trim() === '') {
        return;
      }

      console.error('[WebContainer Runtime Error]', errorInfo);

      // Create user-friendly error message and suggested fix
      let friendlyMessage = '';
      let suggestedFix = '';

      if (errorInfo.type === 'javascript-error') {
        const errorMsg = errorInfo.message;
        const filename = errorInfo.filename;
        const line = errorInfo.line;

        // Handle specific error types
        if (errorMsg.includes("doesn't provide an export named")) {
          const match = errorMsg.match(/doesn't provide an export named[:\s]*['"]*([^'"]*)['"]*?/i);
          const exportName = match?.[1] || 'unknown';
          friendlyMessage = `Import Error: '${exportName}' is not a valid export. Check your import statement in ${filename}:${line}`;
          
          // Generate specific suggestions for common icon imports
          if (exportName === 'Help') {
            suggestedFix = `Replace the import "{ Help }" with "{ HelpCircle }" or "{ Info }" from 'lucide-react'`;
          } else if (exportName.includes('Icon') || exportName.charAt(0) === exportName.charAt(0).toUpperCase()) {
            suggestedFix = `Check the correct name for the '${exportName}' icon in the lucide-react documentation`;
          } else {
            suggestedFix = `Verify that '${exportName}' is exported from the module you're importing from`;
          }
        } else if (errorMsg.includes('Cannot resolve module')) {
          friendlyMessage = `Module Error: Unable to find the imported module. ${errorMsg}`;
          suggestedFix = 'Check that the module name is spelled correctly and the package is installed';
        } else if (errorMsg.includes('Uncaught')) {
          friendlyMessage = `Runtime Error: ${errorMsg.replace('Uncaught ', '')}`;
          suggestedFix = 'Check the browser console for more details about this error';
        } else {
          friendlyMessage = `JavaScript Error: ${errorMsg}`;
          suggestedFix = 'Review the code and check for syntax errors or missing dependencies';
        }
      } else if (errorInfo.type === 'promise-rejection') {
        friendlyMessage = `Promise Error: ${errorInfo.message}`;
        suggestedFix = 'Check for missing await keywords or add proper error handling to promises';
      }

      // Call the parent callback if provided
      if (onRuntimeError && friendlyMessage) {
        onRuntimeError(friendlyMessage, suggestedFix);
      }

      // Update the existing error state to show in UI
      if (friendlyMessage) {
        setError(friendlyMessage);
        
        // Auto-clear runtime errors after 30 seconds to prevent stale error states
        // This doesn't interfere with immediate operations but cleans up old errors
        setTimeout(() => {
          setError(prev => prev === friendlyMessage ? null : prev);
        }, 30000);
      }
    };

    // Add message listener to window
    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [onRuntimeError]);

  // Expose file writing capability when WebContainer is ready
  useEffect(() => {
    // Only expose writeFile when WebContainer is fully loaded and not in loading state
    // and we haven't already exposed it
    if (webcontainer && onWebContainerReady && !loading && !writeFileExposedRef.current) {
      const writeFile = async (filePath: string | null | undefined, content: string | null | undefined) => {
        // Handle null/undefined filePath safely
        const safePath = filePath || 'App.tsx';
        
        // Validate content - don't write empty/missing content
        if (!content || content.trim() === '') {
          console.warn(`[WebContainer] Skipping write to ${safePath} - content is empty or missing:`, {
            contentType: typeof content,
            contentValue: content,
            caller: new Error().stack?.split('\n')[2]?.trim()
          });
          return; // Skip the write instead of throwing error
        }
        
        try {
          // Additional safety check - ensure WebContainer is still available
          if (!webcontainer) {
            throw new Error('WebContainer is not available');
          }
          
          const fullPath = safePath.startsWith('/') 
            ? safePath 
            : `/projects/${prototypeId}/src/${safePath}`;
          
          // Ensure directory exists for nested paths
          const dirPath = fullPath.substring(0, fullPath.lastIndexOf('/'));
          if (dirPath && dirPath !== `/projects/${prototypeId}/src`) {
            try {
              await webcontainer.fs.mkdir(dirPath, { recursive: true });
            } catch (error) {
              // Directory might already exist, ignore the error
              console.log(`[WebContainer] Directory ${dirPath} creation handled:`, error);
            }
          }
          
          console.log(`[WebContainer] Writing file to: ${fullPath}, content length: ${content.length}`);
          await webcontainer.fs.writeFile(fullPath, content);
          console.log(`[WebContainer] Successfully wrote file: ${fullPath}`);
        } catch (error) {
          console.error(`[WebContainer] Failed to write file. Input: ${filePath}, Resolved: ${safePath}, Content length: ${content?.length || 0}`, error);
          throw new Error(`Failed to write file: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      };
      
      // Mark that we're about to expose the writeFile function
      writeFileExposedRef.current = true;
      
      // Add a small delay to ensure WebContainer is fully settled
      const timer = setTimeout(() => {
        console.log(`[WebContainer] Exposing writeFile function for prototype: ${prototypeId}`);
        onWebContainerReady(writeFile);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [webcontainer, onWebContainerReady, prototypeId, loading]);

  // Reset writeFile exposure flag when prototypeId changes
  useEffect(() => {
    writeFileExposedRef.current = false;
  }, [prototypeId]);


  // Show loading during SSR or client mounting
  if (!mounted || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-md space-y-8">
          {/* Main loading indicator */}
          <div className="flex flex-col items-center space-y-6">
            <div className="relative">
              <div className="w-16 h-16 bg-neutral-100/80 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-sm border border-neutral-200/50">
                <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-xl font-semibold text-neutral-900">Setting up your prototype</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Creating your interactive workspace
              </p>
            </div>
          </div>

          {/* Progress steps */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-neutral-200/30 shadow-sm">
            <div className="space-y-4">
              {loadingSteps.map((step, index) => (
                <div key={index} className="flex items-start space-x-3">
                  {/* Step indicator */}
                  <div className="flex-shrink-0 mt-0.5">
                    {step.status === 'completed' && (
                      <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center shadow-sm">
                        <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                    {step.status === 'active' && (
                      <div className="h-5 w-5 rounded-full border-2 border-neutral-900 flex items-center justify-center bg-white shadow-sm">
                        <div className="h-2 w-2 rounded-full bg-neutral-900 animate-pulse" />
                      </div>
                    )}
                    {step.status === 'pending' && (
                      <div className="h-5 w-5 rounded-full border-2 border-neutral-300 bg-white shadow-sm" />
                    )}
                  </div>

                  {/* Step content */}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${
                      step.status === 'completed' ? 'text-green-600' :
                      step.status === 'active' ? 'text-neutral-900' :
                      'text-neutral-400'
                    }`}>
                      {step.step}
                    </p>
                    {step.details && step.status === 'active' && (
                      <p className="text-xs text-neutral-500 mt-0.5">{step.details}</p>
                    )}
                  </div>

                  {/* Duration indicator for active steps */}
                  {step.status === 'active' && (
                    <div className="flex-shrink-0">
                      <div className="flex space-x-1">
                        <div className="h-1.5 w-1.5 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <div className="h-1.5 w-1.5 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <div className="h-1.5 w-1.5 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Additional info */}
          <div className="text-center text-xs text-neutral-500 space-y-1 bg-neutral-50/80 backdrop-blur-sm rounded-2xl p-4 border border-neutral-200/30">
            <p>First-time setup typically takes 2-3 minutes</p>
            <p>Subsequent loads will be much faster</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const isCompatibilityError = compatibilityCheck && !compatibilityCheck.compatible;
    const isRuntimeError = error.includes('Import Error:') || error.includes('Runtime Error:') || error.includes('Promise Error:');
    
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-2xl space-y-6">
          {/* Error icon */}
          <div className="flex justify-center">
            <div className={`h-16 w-16 rounded-2xl flex items-center justify-center backdrop-blur-sm border shadow-sm ${
              isRuntimeError ? 'bg-orange-100/80 border-orange-200/50' : 'bg-red-100/80 border-red-200/50'
            }`}>
              <svg className={`h-8 w-8 ${isRuntimeError ? 'text-orange-600' : 'text-red-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>

          {/* Error title and message */}
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold text-neutral-900">
              {isCompatibilityError ? 'Environment Not Supported' : isRuntimeError ? 'Code Issue Detected' : 'Unable to Load Prototype'}
            </h2>
            
            <div className="text-sm text-neutral-600 space-y-2">
              <p className="font-medium">{error}</p>
              
              {isRuntimeError && (
                <div className="mt-4 p-4 bg-blue-50/80 backdrop-blur-sm border border-blue-200/50 rounded-2xl text-left shadow-sm">
                  <h3 className="font-semibold text-blue-800 mb-2">Suggestions:</h3>
                  <ul className="space-y-1 text-blue-700 text-xs">
                    {error.includes("'Help' is not a valid export") && (
                      <li>• Try using &apos;HelpCircle&apos;, &apos;Info&apos;, or &apos;QuestionMark&apos; instead of &apos;Help&apos;</li>
                    )}
                    {error.includes('Import Error:') && (
                      <li>• Check the import statement and verify the export name exists</li>
                    )}
                    <li>• Use the modify prototype feature to fix the error</li>
                    <li>• Check the browser console for more detailed error information</li>
                  </ul>
                </div>
              )}
              
              {isCompatibilityError && (
                <div className="mt-4 p-4 bg-yellow-50/80 backdrop-blur-sm border border-yellow-200/50 rounded-2xl text-left shadow-sm">
                  <h3 className="font-semibold text-yellow-800 mb-2">Troubleshooting:</h3>
                  <ul className="space-y-1 text-yellow-700 text-xs">
                    <li>• Check if your network/firewall is blocking required headers</li>
                    <li>• Try accessing via localhost (127.0.0.1) instead of network IP</li>
                    <li>• Try a different browser (Chrome/Edge recommended)</li>
                    <li>• Disable browser extensions that might interfere</li>
                    <li>• If on public domain, ensure HTTPS is used</li>
                    <li>• Contact your IT admin if on a corporate network</li>
                  </ul>
                  
                  {compatibilityCheck && compatibilityCheck.issues.length > 0 && (
                    <div className="mt-3">
                      <h4 className="font-semibold text-yellow-800 mb-1">Detected Issues:</h4>
                      <ul className="space-y-1 text-yellow-700 text-xs">
                        {compatibilityCheck.issues.map((issue, i) => (
                          <li key={i}>• {issue}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action buttons */}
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

  // Get viewport dimensions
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
          src={url}
          className="w-full h-full border-0"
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

async function createDynamicShadcnComponents(): Promise<Record<string, { file: { contents: string } }>> {
  try {
    // Fetch components from the Next.js API route
    const response = await fetch('/api/ui-components');
    
    if (!response.ok) {
      throw new Error(`API failed: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(data.error);
    }
    
    console.log(`[WebContainer] Dynamically loaded ${data.count} UI components:`, data.files);
    return data.components;
    
  } catch (error) {
    console.warn('[WebContainer] Failed to load dynamic components, falling back to static set:', error);
    // Fallback to a minimal static set if dynamic loading fails
    return createFallbackShadcnComponents();
  }
}


function createFallbackShadcnComponents(): Record<string, { file: { contents: string } }> {
  // Minimal fallback set for when dynamic loading fails
  console.warn('[WebContainer] Using fallback components - dynamic loading failed');
  return {
    'button.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, ...props }, ref) => (
    <button
      className={cn("px-4 py-2 rounded bg-primary text-primary-foreground", className)}
      ref={ref}
      {...props}
    />
  )
)
Button.displayName = "Button"

export { Button }`
      }
    },
    'input.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      className={cn("border rounded px-3 py-2", className)}
      ref={ref}
      {...props}
    />
  )
)
Input.displayName = "Input"

export { Input }`
      }
    }
  };
}

async function mountPrototypeFiles(
  container: WebContainer, 
  prototype: PrototypeData,
  prototypeId: string
) {
  const workingDir = `/projects/${prototypeId}`;
  
  // Get main component code using new API
  const mainComponent = apiClient.getMainComponent(prototype);
  if (!mainComponent) {
    throw new Error('No main component found in prototype files');
  }
  
  // Check if this prototype's files are already mounted
  try {
    await container.fs.readdir(workingDir);
    // Update the App.tsx with the latest code
    await container.fs.writeFile(`${workingDir}/src/App.tsx`, mainComponent);
    
    // Update any additional files from the new files structure
    const allFiles = apiClient.getFiles(prototype);
    for (const [fileName, content] of Object.entries(allFiles)) {
      if (fileName !== 'App.tsx' && content) {
        await container.fs.writeFile(`${workingDir}/src/${fileName}`, content);
      }
    }
    return;
  } catch {
    // Directory doesn't exist, proceed with mounting
  }
  
  // Create project structure in isolated directory
  const files = await createProjectStructure(prototype, prototypeId);
  
  try {
    // Mount the file system
    await container.mount(files);
  } catch (error) {
    console.error('Failed to mount files:', error);
    throw error;
  }
}

async function createProjectStructure(prototype: PrototypeData, prototypeId: string) {
  // Get main component code and validate
  const mainComponent = apiClient.getMainComponent(prototype);
  if (!mainComponent) {
    throw new Error('No main component found in prototype. Cannot create project structure.');
  }
  
  // Default project template with correct WebContainer format in isolated directory
  const files = {
    'projects': {
      directory: {
        [prototypeId]: {
          directory: {
            'package.json': {
      file: {
        contents: JSON.stringify({
          name: 'design-studio-prototype',
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
            preview: 'vite preview'
          },
          dependencies: {
            'react': '^18.2.0',
            'react-dom': '^18.2.0',
            '@radix-ui/react-slot': '^1.0.2',
            '@radix-ui/react-avatar': '^1.0.4',
            '@radix-ui/react-checkbox': '^1.0.4',
            '@radix-ui/react-dialog': '^1.0.4',
            '@radix-ui/react-dropdown-menu': '^2.0.6',
            '@radix-ui/react-popover': '^1.0.6',
            '@radix-ui/react-tabs': '^1.0.4',
            '@radix-ui/react-select': '^1.2.2',
            '@radix-ui/react-label': '^2.0.2',
            '@radix-ui/react-switch': '^1.0.3',
            '@radix-ui/react-tooltip': '^1.0.6',
            '@radix-ui/react-accordion': '^1.1.2',
            '@radix-ui/react-alert-dialog': '^1.0.4',
            '@radix-ui/react-aspect-ratio': '^1.0.3',
            '@radix-ui/react-collapsible': '^1.0.3',
            '@radix-ui/react-menubar': '^1.0.3',
            '@radix-ui/react-navigation-menu': '^1.1.3',
            '@radix-ui/react-progress': '^1.0.3',
            '@radix-ui/react-radio-group': '^1.1.3',
            '@radix-ui/react-scroll-area': '^1.0.4',
            '@radix-ui/react-separator': '^1.0.3',
            '@radix-ui/react-slider': '^1.1.2',
            '@radix-ui/react-toggle': '^1.0.3',
            '@radix-ui/react-toggle-group': '^1.0.4',
            'class-variance-authority': '^0.7.0',
            'clsx': '^2.0.0',
            'lucide-react': '^0.300.0',
            'tailwind-merge': '^2.0.0',
            'framer-motion': '^11.0.0',
            'date-fns': '^3.0.0',
            'react-day-picker': '^9.8.0',
            'react-hook-form': '^7.48.0',
            'zod': '^3.22.0',
            '@hookform/resolvers': '^3.3.0',
            '@tanstack/react-query': '^5.0.0',
            'axios': '^1.6.0',
            'recharts': '^2.10.0',
            'react-hot-toast': '^2.4.0',
            'cmdk': '^0.2.0',
            'vaul': '^0.8.0',
            'sonner': '^1.3.0',
            '@faker-js/faker': '^8.3.0'
          },
          devDependencies: {
            '@types/react': '^18.2.0',
            '@types/react-dom': '^18.2.0',
            '@vitejs/plugin-react': '^4.0.0',
            'autoprefixer': '^10.4.0',
            'postcss': '^8.4.0',
            'tailwindcss': '^3.3.0',
            'typescript': '^5.0.0',
            'vite': '^5.0.0'
          }
        }, null, 2)
      }
    },
    'vite.config.ts': {
      file: {
        contents: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    host: true
  }
});`
      }
    },
    'tailwind.config.js': {
      file: {
        contents: `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}`
      }
    },
    'postcss.config.js': {
      file: {
        contents: `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}`
      }
    },
    'src': {
      directory: {
        'App.tsx': {
          file: {
            contents: apiClient.getMainComponent(prototype) || defaultAppContent
          }
        },
        'main.tsx': {
          file: {
            contents: `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);`
          }
        },
        'index.css': {
          file: {
            contents: '@tailwind base;\n@tailwind components;\n@tailwind utilities;'
          }
        },
        'lib': {
          directory: {
            'utils.ts': {
              file: {
                contents: `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`
              }
            }
          }
        },
        'components': {
          directory: {
            'ui': {
              directory: await createDynamicShadcnComponents()
            }
          }
        }
      }
    },
    'tsconfig.json': {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            target: "ES2020",
            useDefineForClassFields: true,
            lib: ["ES2020", "DOM", "DOM.Iterable"],
            module: "ESNext",
            skipLibCheck: true,
            moduleResolution: "bundler",
            allowImportingTsExtensions: true,
            resolveJsonModule: true,
            isolatedModules: true,
            noEmit: true,
            jsx: "react-jsx",
            strict: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            noFallthroughCasesInSwitch: true,
            baseUrl: ".",
            paths: {
              "@/*": ["./src/*"]
            }
          },
          include: ["src"],
          references: [{ path: "./tsconfig.node.json" }]
        }, null, 2)
      }
    },
    'tsconfig.node.json': {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            composite: true,
            skipLibCheck: true,
            module: "ESNext",
            moduleResolution: "bundler",
            allowSyntheticDefaultImports: true
          },
          include: ["vite.config.ts"]
        }, null, 2)
      }
    },
    'index.html': {
      file: {
        contents: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Design Studio Prototype</title>
  <script>
    // Error handling script to communicate with parent window
    window.addEventListener('error', function(event) {
      console.log('[Design Studio] JavaScript Error:', event.error);
      
      // Extract error information
      const errorInfo = {
        type: 'javascript-error',
        message: event.error?.message || event.message || 'Unknown error',
        filename: event.filename || 'unknown',
        line: event.lineno || 0,
        column: event.colno || 0,
        stack: event.error?.stack || '',
        timestamp: Date.now()
      };
      
      // Send to parent window (works cross-origin)
      try {
        window.parent.postMessage({
          source: 'design-studio-webcontainer',
          errorInfo: errorInfo
        }, '*');
      } catch (e) {
        console.warn('[Design Studio] Could not send error to parent:', e);
      }
    });
    
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', function(event) {
      console.log('[Design Studio] Unhandled Promise Rejection:', event.reason);
      
      const errorInfo = {
        type: 'promise-rejection',
        message: event.reason?.message || event.reason || 'Promise rejection',
        filename: 'unknown',
        line: 0,
        column: 0,
        stack: event.reason?.stack || '',
        timestamp: Date.now()
      };
      
      try {
        window.parent.postMessage({
          source: 'design-studio-webcontainer',
          errorInfo: errorInfo
        }, '*');
      } catch (e) {
        console.warn('[Design Studio] Could not send promise rejection to parent:', e);
      }
    });
    
    console.log('[Design Studio] Error reporting initialized');
  </script>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>`
      }
    }
          }
        }
      }
    }
  };

  // Add multi-file support using files_json directly
  const allFiles = apiClient.getFiles(prototype);
  if (Object.keys(allFiles).length > 1) {
    // Mount additional files directly without transformation
    Object.entries(allFiles).forEach(([fileName, content]) => {
      if (fileName !== 'App.tsx' && content) {
        // Place files in src directory for WebContainer
        const webContainerPath = fileName.startsWith('src/') ? fileName : `src/${fileName}`;
        
        if (webContainerPath.includes('/')) {
          createNestedPath(files.projects.directory[prototypeId].directory, webContainerPath, content);
        } else {
          (files.projects.directory[prototypeId].directory as Record<string, unknown>)[webContainerPath] = {
            file: { contents: content }
          };
        }
      }
    });
  }

  return files;
}

// Default fallback content for empty prototypes
const defaultAppContent = `import React from 'react';

export default function App() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Prototype Loading...</h1>
      <p className="text-gray-600 mt-2">No component code found.</p>
    </div>
  );
}`;


function createNestedPath(baseFiles: Record<string, unknown>, filePath: string, content: string | object) {
  const pathParts = filePath.split('/');
  const fileName = pathParts.pop()!;
  
  // Navigate/create directory structure
  let current: Record<string, unknown> = baseFiles;
  for (const part of pathParts) {
    if (!current[part]) {
      current[part] = {
        directory: {}
      };
    }
    const next = current[part];
    if (next && typeof next === 'object' && 'directory' in next) {
      current = next.directory as Record<string, unknown>;
    }
  }
  
  // Add the file at the final location
  if (typeof content === 'string') {
    current[fileName] = {
      file: {
        contents: content
      }
    };
  } else if (content && typeof content === 'object' && 'file' in content) {
    current[fileName] = content;
  }
}

async function installDependencies(container: WebContainer, prototypeId: string, onProgress?: (message: string) => void) {
  const workingDir = `/projects/${prototypeId}`;
  
  // Check if we've already installed dependencies for this prototype
  if (prototypeDependenciesInstalled.has(prototypeId)) {
    onProgress?.('Using cached dependencies');
    return;
  }
  onProgress?.('Checking package.json...');
  
  // Verify package.json exists and is valid
  try {
    const packageJsonContent = await container.fs.readFile(`${workingDir}/package.json`, 'utf-8');
    const packageJson = JSON.parse(packageJsonContent);
    const depCount = Object.keys(packageJson.dependencies || {}).length;
    const devDepCount = Object.keys(packageJson.devDependencies || {}).length;
    onProgress?.(`Found ${depCount} dependencies and ${devDepCount} dev dependencies`);
  } catch (error) {
    console.error('❌ Invalid package.json:', error);
    throw new Error('package.json is missing or invalid');
  }
  
  try {
    // Try full install first
    onProgress?.('Installing all dependencies...');
    await attemptInstall(container, workingDir, [
      'install', 
      '--prefer-offline',
      '--no-audit',
      '--no-fund',
      '--legacy-peer-deps'
    ], onProgress);
  } catch (error) {
    console.warn('Full install failed, trying minimal install...', error);
    onProgress?.('Installing essential dependencies only...');
    
    // Fallback to essential dependencies only
    const essentialPackages = [
      'react@^18.2.0',
      'react-dom@^18.2.0', 
      '@radix-ui/react-slot@^1.0.2',
      'class-variance-authority@^0.7.0',
      'clsx@^2.0.0',
      'lucide-react@^0.300.0',
      'tailwind-merge@^2.0.0',
      'react-day-picker@^9.8.0',
      'react-hook-form@^7.48.0',
      'zod@^3.22.0',
      '@hookform/resolvers@^3.3.0'
    ];
    
    onProgress?.(`Installing ${essentialPackages.length} essential packages...`);
    await attemptInstall(container, workingDir, [
      'install', 
      ...essentialPackages,
      '--no-audit',
      '--no-fund'
    ], onProgress);
  }
  
  // Mark this prototype as having dependencies installed
  prototypeDependenciesInstalled.add(prototypeId);
}

async function attemptInstall(container: WebContainer, workingDir: string, args: string[], onProgress?: (message: string) => void) {
  const installProcess = await container.spawn('npm', args, { cwd: workingDir });
  
  // Stream install progress with error capture
  let installOutput = '';
  const errorOutput = '';
  
  installProcess.output.pipeTo(new WritableStream({
    write(data) {
      installOutput += data;
      // Clean up ANSI escape sequences and only extract meaningful messages
      const cleaned = data.replace(/\x1b\[[0-9;]*[mGK]/g, '').trim();
      if (cleaned && !cleaned.match(/^[|/\\-]$/) && cleaned !== '�') {
        // Extract meaningful progress messages
        if (cleaned.includes('added') && cleaned.includes('packages')) {
          onProgress?.(cleaned);
        } else if (cleaned.includes('Installing') || cleaned.includes('Resolving')) {
          onProgress?.(cleaned.substring(0, 50) + '...');
        } else if (cleaned.includes('npm install')) {
          onProgress?.('Starting package installation...');
        } else if (cleaned.includes('npm http fetch')) {
          // Extract package name from npm http fetch messages
          const packageMatch = cleaned.match(/npm http fetch GET \d+ https:\/\/registry\.npmjs\.org\/([^\/\s]+)/);
          if (packageMatch) {
            onProgress?.(`📦 Downloading ${packageMatch[1]}...`);
          }
        } else if (cleaned.includes('npm timing idealTree')) {
          onProgress?.('📋 Building dependency tree...');
        } else if (cleaned.includes('npm timing reify')) {
          onProgress?.('⚡ Installing packages...');
        } else if (cleaned.match(/^[a-zA-Z0-9@\-_\/\.]+@[\d\.]+$/)) {
          // This looks like a package@version line
          onProgress?.(`📦 Installing ${cleaned}...`);
        }
      }
    }
  }));

  // Note: WebContainerProcess doesn't have a separate error stream
  // Errors are typically written to the standard output stream

  const exitCode = await installProcess.exit;
  if (exitCode !== 0) {
    console.error('Full npm install output:', installOutput);
    console.error('Full npm error output:', errorOutput);
    throw new Error(`npm install failed with exit code ${exitCode}. Check console for details.`);
  }
  
}

async function startDevServer(container: WebContainer, prototypeId: string): Promise<string> {
  const workingDir = `/projects/${prototypeId}`;
  
  // Kill ALL existing dev servers to free up ports
  for (const [id, process] of devServerProcesses.entries()) {
    process.kill();
    devServerProcesses.delete(id);
  }

  // Wait a moment for ports to be freed
  await new Promise(resolve => setTimeout(resolve, 500));

  // Start the development server
  const serverProcess = await container.spawn('npm', ['run', 'dev'], { cwd: workingDir });
  
  // Store the process for later cleanup
  devServerProcesses.set(prototypeId, serverProcess);
  
  // Stream server output (silently, just for process health)
  serverProcess.output.pipeTo(new WritableStream({
    write() {
      // Consume output to prevent buffer buildup, but don't log
    }
  }));

  // Wait for server to be ready
  return new Promise((resolve) => {
    container.on('server-ready', (_port, url) => {
      resolve(url);
    });
    
    // Fallback timeout in case server-ready event doesn't fire
    setTimeout(() => {
      resolve('http://localhost:3000');
    }, 15000);
  });
}