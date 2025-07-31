'use client';

import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PrototypeErrorBoundaryProps {
  children: ReactNode;
  conceptId: string;
  version: string;
}

interface PrototypeErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: string | null;
}

class PrototypeErrorBoundary extends Component<
  PrototypeErrorBoundaryProps,
  PrototypeErrorBoundaryState
> {
  constructor(props: PrototypeErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): PrototypeErrorBoundaryState {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Prototype Error Boundary caught an error:', error, errorInfo);
    this.setState({
      error,
      errorInfo: errorInfo.componentStack || null,
    });
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      const { conceptId, version } = this.props;
      const { error } = this.state;

      // Try to detect missing dependencies from error message
      const errorMessage = error?.message || '';
      const missingDependency = this.extractMissingDependency(errorMessage);
      const isDependencyError = missingDependency !== null;

      return (
        <div className="min-h-[400px] flex items-center justify-center p-8">
          <div className="max-w-2xl mx-auto text-center">
            <div className="mb-6">
              <AlertTriangle className="h-16 w-16 text-orange-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-neutral-900 mb-2">
                Prototype Loading Error
              </h2>
              <p className="text-neutral-600">
                The prototype &quot;{conceptId}/{version}&quot; failed to load
              </p>
            </div>

            {isDependencyError ? (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-6 mb-6">
                <div className="flex items-center mb-3">
                  <Terminal className="h-5 w-5 text-orange-600 mr-2" />
                  <h3 className="font-semibold text-orange-900">Missing Dependency</h3>
                </div>
                <p className="text-orange-800 mb-4">
                  This prototype requires a dependency that isn&apos;t installed:
                </p>
                <div className="bg-neutral-900 text-green-400 font-mono text-sm p-3 rounded mb-4">
                  npm install {missingDependency}
                </div>
                <p className="text-sm text-orange-700">
                  Run the command above in your terminal, then try refreshing the page.
                </p>
              </div>
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-red-900 mb-2">Component Error</h3>
                <p className="text-red-800 text-sm mb-3">
                  There&apos;s an issue with the prototype component:
                </p>
                <div className="bg-neutral-900 text-red-400 font-mono text-xs p-3 rounded overflow-auto">
                  {errorMessage}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <Button 
                onClick={this.handleRetry}
                className="flex items-center space-x-2"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Try Again</span>
              </Button>

              <div className="text-sm text-neutral-500">
                <p>
                  If the issue persists, check the browser console for more details
                  or contact the prototype developer.
                </p>
              </div>
            </div>

            {/* Development-only error details */}
            {process.env.NODE_ENV === 'development' && (
              <details className="mt-6 text-left">
                <summary className="cursor-pointer text-sm text-neutral-600 hover:text-neutral-900">
                  Show Error Details (Development Only)
                </summary>
                <div className="mt-3 bg-neutral-100 rounded-lg p-4">
                  <h4 className="font-semibold text-sm mb-2">Error Stack:</h4>
                  <pre className="text-xs text-neutral-700 whitespace-pre-wrap overflow-auto">
                    {error?.stack}
                  </pre>
                  {this.state.errorInfo && (
                    <>
                      <h4 className="font-semibold text-sm mb-2 mt-4">Component Stack:</h4>
                      <pre className="text-xs text-neutral-700 whitespace-pre-wrap overflow-auto">
                        {this.state.errorInfo}
                      </pre>
                    </>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }

  private extractMissingDependency(errorMessage: string): string | null {
    // Common patterns for missing dependency errors
    const patterns = [
      /Module not found: Can't resolve ['"]([^'"]+)['"]/,
      /Cannot resolve module ['"]([^'"]+)['"]/,
      /Module ['"]([^'"]+)['"] not found/,
      /@radix-ui\/react-([a-z-]+)/,
    ];

    for (const pattern of patterns) {
      const match = errorMessage.match(pattern);
      if (match) {
        const dependency = match[1];
        // If it's a @radix-ui component, return the full package name
        if (dependency.startsWith('@radix-ui/')) {
          return dependency;
        }
        // If it's just the component name, construct the full package
        if (errorMessage.includes('@radix-ui/react-')) {
          const componentMatch = errorMessage.match(/@radix-ui\/react-([a-z-]+)/);
          if (componentMatch) {
            return componentMatch[0];
          }
        }
        return dependency;
      }
    }

    return null;
  }
}

export default PrototypeErrorBoundary;