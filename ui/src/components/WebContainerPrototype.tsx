'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WebContainer, WebContainerProcess } from '@webcontainer/api';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { ClaudeWebContainerIntegration } from '@/lib/claude-webcontainer';
import { secretStore } from '@/lib/secret-store';

import { ViewportSize, viewportSizes } from '@/components/ViewportControls';

interface WebContainerPrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
  apiKey?: string;
  onClaudeOutput?: (output: string) => void;
  onWebContainerReady?: (writeFile: (filePath: string, content: string) => Promise<void>) => void;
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
  apiKey,
  onClaudeOutput,
  onWebContainerReady
}: WebContainerPrototypeProps) {
  // Only render on client side to avoid SSR issues
  const [mounted, setMounted] = useState(false);
  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null);
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [compatibilityCheck, setCompatibilityCheck] = useState<{compatible: boolean, issues: string[]} | null>(null);
  const [claudeIntegration, setClaudeIntegration] = useState<ClaudeWebContainerIntegration | null>(null);
  const [claudeReady, setClaudeReady] = useState(false);
  const [loadingSteps, setLoadingSteps] = useState<{
    step: string;
    status: 'pending' | 'active' | 'completed';
    details?: string;
  }[]>([
    { step: 'Initializing WebContainer', status: 'active' },
    { step: 'Creating project structure', status: 'pending' },
    { step: 'Installing dependencies', status: 'pending' },
    { step: 'Starting development server', status: 'pending' },
    { step: 'Loading prototype', status: 'pending' }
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
        updateLoadingStep('Initializing WebContainer', 'active');
        const container = await getWebContainerInstance();
        setWebcontainer(container);
        updateLoadingStep('Initializing WebContainer', 'completed');

        // Store API key in secret store if provided
        if (apiKey) {
          secretStore.setSecret('ANTHROPIC_API_KEY', apiKey);
        }

        // Load prototype data
        updateLoadingStep('Creating project structure', 'active');
        const prototype = await apiClient.getPrototype(prototypeId);
        
        // Mount file system in isolated directory
        await mountPrototypeFiles(container, prototype, prototypeId, apiKey);
        updateLoadingStep('Creating project structure', 'completed', 'Files mounted successfully');
        
        // Install dependencies for this prototype
        updateLoadingStep('Installing dependencies', 'active', 'This may take 2-3 minutes...');
        await installDependencies(container, prototypeId, (message: string) => {
          updateLoadingStep('Installing dependencies', 'active', message);
        });
        updateLoadingStep('Installing dependencies', 'completed');
        
        // Initialize Claude integration
        const claude = new ClaudeWebContainerIntegration(container);
        setClaudeIntegration(claude);
        
        // Set up Claude output forwarding
        if (onClaudeOutput) {
          claude.onFileChange((event) => {
            onClaudeOutput(`File ${event.type}: ${event.path}`);
          });
        }
        
        // Install Claude CLI if API key is available
        if (apiKey) {
          try {
            await claude.installClaude();
            setClaudeReady(true);
            onClaudeOutput?.('Claude CLI installed and ready');
          } catch (error) {
            console.error('Failed to install Claude CLI:', error);
            onClaudeOutput?.(`Claude CLI installation failed: ${error}`);
          }
        }
        
        // Start dev server for this prototype
        updateLoadingStep('Starting development server', 'active');
        const serverUrl = await startDevServer(container, prototypeId);
        setUrl(serverUrl);
        updateLoadingStep('Starting development server', 'completed');
        
        updateLoadingStep('Loading prototype', 'active');
        // Give the server a moment to fully initialize
        await new Promise(resolve => setTimeout(resolve, 1000));
        updateLoadingStep('Loading prototype', 'completed');
        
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
      // Component cleanup but keep WebContainer alive
      claudeIntegration?.destroy();
      
      // Kill the dev server for this prototype to free up the port
      const process = devServerProcesses.get(prototypeId);
      if (process) {
        process.kill();
        devServerProcesses.delete(prototypeId);
      }
    };
  }, [prototypeId, mounted, compatibilityCheck]);

  // Effect to handle API key changes
  useEffect(() => {
    if (apiKey && claudeIntegration && !claudeReady) {
      secretStore.setSecret('ANTHROPIC_API_KEY', apiKey);
      
      claudeIntegration.installClaude()
        .then(() => {
          setClaudeReady(true);
          onClaudeOutput?.('Claude CLI installed and ready');
        })
        .catch((error) => {
          console.error('Failed to install Claude CLI:', error);
          onClaudeOutput?.(`Claude CLI installation failed: ${error}`);
        });
    }
  }, [apiKey, claudeIntegration, claudeReady, onClaudeOutput]);

  // Expose file writing capability when WebContainer is ready
  useEffect(() => {
    // Only expose writeFile when WebContainer is fully loaded and not in loading state
    if (webcontainer && onWebContainerReady && !loading) {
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
          
          console.log(`[WebContainer] Writing file to: ${fullPath}, content length: ${content.length}`);
          await webcontainer.fs.writeFile(fullPath, content);
          console.log(`[WebContainer] Successfully wrote file: ${fullPath}`);
        } catch (error) {
          console.error(`[WebContainer] Failed to write file. Input: ${filePath}, Resolved: ${safePath}, Content length: ${content?.length || 0}`, error);
          throw new Error(`Failed to write file: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      };
      
      // Add a small delay to ensure WebContainer is fully settled
      const timer = setTimeout(() => {
        console.log(`[WebContainer] Exposing writeFile function for prototype: ${prototypeId}`);
        onWebContainerReady(writeFile);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [webcontainer, onWebContainerReady, prototypeId, loading]);

  // Expose Claude integration methods
  const executeClaudeCommand = async (command: string) => {
    if (!claudeIntegration) {
      throw new Error('Claude integration not initialized');
    }
    
    return claudeIntegration.executeClaudeCommand(command, onClaudeOutput);
  };

  // Attach methods to window for external access (for testing/debugging)
  useEffect(() => {
    if (typeof window !== 'undefined' && claudeIntegration) {
      try {
        (window as any).claudeWebContainer = {
          executeCommand: executeClaudeCommand,
          modifyFile: claudeIntegration.modifyFile.bind(claudeIntegration),
          createFile: claudeIntegration.createFile.bind(claudeIntegration),
          askQuestion: claudeIntegration.askQuestion.bind(claudeIntegration),
          readFile: claudeIntegration.readFile.bind(claudeIntegration),
          writeFile: claudeIntegration.writeFile.bind(claudeIntegration),
          isReady: claudeReady
        };
      } catch (error) {
        console.warn('Failed to attach debug methods to window:', error);
      }
    }
  }, [claudeIntegration, claudeReady]);


  // Show loading during SSR or client mounting
  if (!mounted || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-md space-y-8">
          {/* Main loading indicator */}
          <div className="flex flex-col items-center space-y-4">
            <div className="relative">
              <div className="animate-spin h-12 w-12 border-3 border-neutral-200 border-t-neutral-900 rounded-full" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-6 w-6 bg-neutral-900 rounded-full animate-pulse" />
              </div>
            </div>
            <h2 className="text-xl font-semibold text-neutral-900">Setting up your prototype</h2>
            <p className="text-sm text-neutral-600 text-center">
              WebContainers run a full Node.js environment in your browser
            </p>
          </div>

          {/* Progress steps */}
          <div className="space-y-3">
            {loadingSteps.map((step, index) => (
              <div key={index} className="flex items-start space-x-3">
                {/* Step indicator */}
                <div className="flex-shrink-0 mt-0.5">
                  {step.status === 'completed' && (
                    <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center">
                      <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  )}
                  {step.status === 'active' && (
                    <div className="h-5 w-5 rounded-full border-2 border-neutral-900 flex items-center justify-center">
                      <div className="h-2 w-2 rounded-full bg-neutral-900 animate-pulse" />
                    </div>
                  )}
                  {step.status === 'pending' && (
                    <div className="h-5 w-5 rounded-full border-2 border-neutral-300" />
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

          {/* Additional info */}
          <div className="text-center text-xs text-neutral-500 space-y-1">
            <p>First time setup typically takes 2-3 minutes</p>
            <p>Subsequent loads will be much faster</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const isCompatibilityError = compatibilityCheck && !compatibilityCheck.compatible;
    
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-8">
        <div className="w-full max-w-2xl space-y-6">
          {/* Error icon */}
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center">
              <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>

          {/* Error title and message */}
          <div className="text-center space-y-4">
            <h2 className="text-xl font-semibold text-neutral-900">
              {isCompatibilityError ? 'WebContainer Not Supported' : 'WebContainer Error'}
            </h2>
            
            <div className="text-sm text-neutral-600 space-y-2">
              <p className="font-medium">{error}</p>
              
              {isCompatibilityError && (
                <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-left">
                  <h3 className="font-semibold text-yellow-800 mb-2">Troubleshooting Steps:</h3>
                  <ul className="space-y-1 text-yellow-700 text-xs">
                    <li>• Check if your network/firewall is blocking required headers</li>
                    <li>• Try accessing via localhost (127.0.0.1) instead of network IP</li>
                    <li>• Try a different browser (Chrome/Edge recommended)</li>
                    <li>• Disable browser extensions that might interfere</li>
                    <li>• If on public domain, ensure HTTPS is used</li>
                    <li>• Contact your IT admin if on a corporate network</li>
                  </ul>
                  
                  {compatibilityCheck.issues.length > 0 && (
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

          {/* Refresh button */}
          <div className="flex justify-center">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-neutral-900 text-white text-sm rounded-md hover:bg-neutral-800 transition-colors"
            >
              Refresh Page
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

function createShadcnComponents(): Record<string, any> {
  // Core shadcn/ui components with essential functionality
  return {
    'button.tsx': {
      file: {
        contents: `import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline: "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }`
      }
    },
    'input.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }`
      }
    },
    'card.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-xl border bg-card text-card-foreground shadow",
      className
    )}
    {...props}
  />
))
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn("font-semibold leading-none tracking-tight", className)}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }`
      }
    },
    'textarea.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }`
      }
    },
    'badge.tsx': {
      file: {
        contents: `import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }`
      }
    },
    'avatar.tsx': {
      file: {
        contents: `import * as React from "react"
import * as AvatarPrimitive from "@radix-ui/react-avatar"
import { cn } from "@/lib/utils"

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      "relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full",
      className
    )}
    {...props}
  />
))
Avatar.displayName = AvatarPrimitive.Root.displayName

const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image
    ref={ref}
    className={cn("aspect-square h-full w-full", className)}
    {...props}
  />
))
AvatarImage.displayName = AvatarPrimitive.Image.displayName

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn(
      "flex h-full w-full items-center justify-center rounded-full bg-muted",
      className
    )}
    {...props}
  />
))
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName

export { Avatar, AvatarImage, AvatarFallback }`
      }
    },
    'select.tsx': {
      file: {
        contents: `import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { cn } from "@/lib/utils"

const Select = SelectPrimitive.Root
const SelectGroup = SelectPrimitive.Group
const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        "relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md",
        className
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.Viewport className="p-1">
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
))
SelectContent.displayName = SelectPrimitive.Content.displayName

const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
}`
      }
    },
    'label.tsx': {
      file: {
        contents: `import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
)

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> &
    VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(labelVariants(), className)}
    {...props}
  />
))
Label.displayName = LabelPrimitive.Root.displayName

export { Label }`
      }
    },
    'checkbox.tsx': {
      file: {
        contents: `import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer h-4 w-4 shrink-0 rounded-sm border border-primary shadow focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      className={cn("flex items-center justify-center text-current")}
    >
      <Check className="h-4 w-4" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }`
      }
    },
    'progress.tsx': {
      file: {
        contents: `import * as React from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"
import { cn } from "@/lib/utils"

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(
      "relative h-2 w-full overflow-hidden rounded-full bg-primary/20",
      className
    )}
    {...props}
  >
    <ProgressPrimitive.Indicator
      className="h-full w-full flex-1 bg-primary transition-all"
      style={{ transform: \`translateX(-\${100 - (value || 0)}%)\` }}
    />
  </ProgressPrimitive.Root>
))
Progress.displayName = ProgressPrimitive.Root.displayName

export { Progress }`
      }
    },
    'tabs.tsx': {
      file: {
        contents: `import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
      className
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow",
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }`
      }
    },
    'slider.tsx': {
      file: {
        contents: `import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { cn } from "@/lib/utils"

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn(
      "relative flex w-full touch-none select-none items-center",
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-primary/20">
      <SliderPrimitive.Range className="absolute h-full bg-primary" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block h-4 w-4 rounded-full border border-primary/50 bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50" />
  </SliderPrimitive.Root>
))
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }`
      }
    },
    'scroll-area.tsx': {
      file: {
        contents: `import * as React from "react"
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area"
import { cn } from "@/lib/utils"

const ScrollArea = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root>
>(({ className, children, ...props }, ref) => (
  <ScrollAreaPrimitive.Root
    ref={ref}
    className={cn("relative overflow-hidden", className)}
    {...props}
  >
    <ScrollAreaPrimitive.Viewport className="h-full w-full rounded-[inherit]">
      {children}
    </ScrollAreaPrimitive.Viewport>
    <ScrollBar />
    <ScrollAreaPrimitive.Corner />
  </ScrollAreaPrimitive.Root>
))
ScrollArea.displayName = ScrollAreaPrimitive.Root.displayName

const ScrollBar = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>
>(({ className, orientation = "vertical", ...props }, ref) => (
  <ScrollAreaPrimitive.ScrollAreaScrollbar
    ref={ref}
    orientation={orientation}
    className={cn(
      "flex touch-none select-none transition-colors",
      orientation === "vertical" &&
        "h-full w-2.5 border-l border-l-transparent p-[1px]",
      orientation === "horizontal" &&
        "h-2.5 w-full border-t border-t-transparent p-[1px]",
      className
    )}
    {...props}
  >
    <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-border" />
  </ScrollAreaPrimitive.ScrollAreaScrollbar>
))
ScrollBar.displayName = ScrollAreaPrimitive.ScrollAreaScrollbar.displayName

export { ScrollArea, ScrollBar }`
      }
    }
  };
}

async function mountPrototypeFiles(
  container: WebContainer, 
  prototype: PrototypeData,
  prototypeId: string,
  apiKey?: string
) {
  const workingDir = `/projects/${prototypeId}`;
  
  // Check if this prototype's files are already mounted
  try {
    await container.fs.readdir(workingDir);
    // Just update the App.tsx with the latest code
    await container.fs.writeFile(`${workingDir}/src/App.tsx`, prototype.component_code);
    return;
  } catch (e) {
    // Directory doesn't exist, proceed with mounting
  }
  
  // Create project structure in isolated directory
  const files = await createProjectStructure(prototype, prototypeId, apiKey);
  
  try {
    // Mount the file system
    await container.mount(files);
  } catch (error) {
    console.error('Failed to mount files:', error);
    throw error;
  }
}

async function createProjectStructure(prototype: PrototypeData, prototypeId: string, apiKey?: string) {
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
            'react-hook-form': '^7.48.0',
            'zod': '^3.22.0',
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
            contents: transformPrototypeCode(prototype.component_code)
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
              directory: createShadcnComponents()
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

  // Add API key via .env file if provided
  if (apiKey) {
    files.projects.directory[prototypeId].directory['.env'] = {
      file: {
        contents: `ANTHROPIC_API_KEY=${apiKey}\nNODE_ENV=development`
      }
    };
    
    // Add .env to .gitignore
    files.projects.directory[prototypeId].directory['.gitignore'] = {
      file: {
        contents: '.env\nnode_modules/\ndist/\n.DS_Store\n*.log'
      }
    };
  }

  // Add multi-file support if available
  if (prototype.files_json) {
    try {
      const additionalFiles = JSON.parse(prototype.files_json);
      mergeFiles(files.projects.directory[prototypeId].directory, additionalFiles);
    } catch (error) {
      console.error('Failed to parse files_json:', error);
    }
  }

  return files;
}

function transformPrototypeCode(code: string): string {
  // Minimal transformation - mostly just import path fixes
  return code
    .replace(/"use client";\s*\n/g, '')
    .replace(/import { ([^}]+) } from "@\/components\/ui\/([^"]+)";/g, 
      (_, imports, component) => `import { ${imports} } from "./components/ui/${component}";`);
}

function mergeFiles(baseFiles: any, additionalFiles: any) {
  // Convert additional files to proper WebContainer format
  Object.keys(additionalFiles).forEach(filePath => {
    const content = additionalFiles[filePath];
    
    // Skip invalid content
    if (!content || (typeof content !== 'string' && typeof content !== 'object')) {
      console.warn('Skipping invalid file content for:', filePath);
      return;
    }
    
    // Map database paths to WebContainer src paths
    const webContainerPath = `src/${filePath}`;
    
    // Handle nested paths like "components/EditAIResponseForm.tsx" → "src/components/EditAIResponseForm.tsx"
    if (webContainerPath.includes('/')) {
      createNestedPath(baseFiles, webContainerPath, content);
    } else {
      // Handle root level files
      if (typeof content === 'string') {
        baseFiles[webContainerPath] = {
          file: {
            contents: content
          }
        };
      } else if (content && typeof content === 'object' && content.file) {
        baseFiles[webContainerPath] = content;
      } else if (content && typeof content === 'object' && content.directory) {
        baseFiles[webContainerPath] = content;
      }
    }
  });
}

function createNestedPath(baseFiles: any, filePath: string, content: string | object) {
  const pathParts = filePath.split('/');
  const fileName = pathParts.pop()!;
  
  // Navigate/create directory structure
  let current = baseFiles;
  for (const part of pathParts) {
    if (!current[part]) {
      current[part] = {
        directory: {}
      };
    }
    current = current[part].directory;
  }
  
  // Add the file at the final location
  if (typeof content === 'string') {
    current[fileName] = {
      file: {
        contents: content
      }
    };
  } else if (content && typeof content === 'object' && content.file) {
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
      'tailwind-merge@^2.0.0'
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
  let errorOutput = '';
  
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
    write(data) {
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