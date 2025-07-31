'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton, SignUpButton } from '@clerk/nextjs';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { Button } from '@/components/ui/button';
import { Sparkles, Send } from 'lucide-react';

// Authenticated Design Studio Component
function AuthenticatedDesignStudio() {
  const [prototypes, setPrototypes] = useState<PrototypeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [idea, setIdea] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState<string>('');
  const [retrying, setRetrying] = useState(false);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const exampleIdeas = [
    "A dashboard for tracking fitness goals with progress charts",
    "A mobile app for ordering coffee with location-based pickup", 
    "A kanban board for project management with drag and drop",
    "A social media feed with infinite scroll and reactions",
    "A video streaming interface with recommendations",
    "An e-commerce product page with reviews and variants"
  ];

  useEffect(() => {
    // Get and display the API URL being used
    setApiUrl(apiClient.getBaseUrl());
    loadPrototypes();
    
    // Check if this is a first-time user
    const hasVisited = localStorage.getItem('design-studio-visited');
    if (!hasVisited) {
      setIsFirstTime(true);
      localStorage.setItem('design-studio-visited', 'true');
    }
  }, []);

  // Focus textarea on mount
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }, []);

  const loadPrototypes = async (retry = false) => {
    if (retry) {
      setRetrying(true);
      setApiError(null);
    }
    
    try {
      const data = await apiClient.getAllPrototypes();
      setPrototypes(data);
      setApiError(null);
    } catch (error: unknown) {
      console.error('Failed to load prototypes:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setApiError(`Failed to connect to API: ${errorMessage}`);
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  };

  const handleRetry = () => {
    setLoading(true);
    loadPrototypes(true);
  };

  const handleHealthCheck = async () => {
    setCheckingHealth(true);
    setHealthStatus(null);
    
    try {
      const health = await apiClient.checkHealth();
      setHealthStatus(`✅ Backend is healthy (${health.status})`);
    } catch (error: unknown) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      setHealthStatus(`❌ Health check failed: ${errorMsg}`);
    } finally {
      setCheckingHealth(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!idea.trim()) {
      return;
    }

    // Validate idea length and content
    if (idea.trim().length < 10) {
      setError('Please provide a more detailed description (at least 10 characters)');
      return;
    }

    if (idea.trim().length > 500) {
      setError('Please keep your description under 500 characters');
      return;
    }

    // Immediately navigate to creation page
    router.push(`/prototype/creating?idea=${encodeURIComponent(idea.trim())}`);
  };

  const handleExampleClick = (example: string) => {
    setIdea(example);
    setCharCount(example.length);
    setError(null);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleIdeaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setIdea(value);
    setCharCount(value.length);
    setError(null);
  };


  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Hero Section - Figma-inspired centered layout */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-2xl mx-auto px-6 py-16 text-center">
          <div className="flex items-center justify-center mb-8">
            <div className="p-3 bg-blue-100 rounded-2xl mr-4">
              <Sparkles className="h-8 w-8 text-blue-600" />
            </div>
            <h1 className="text-4xl font-bold text-neutral-900">
              Design Studio
            </h1>
          </div>
          <p className="text-lg text-neutral-600 leading-relaxed mb-8">
            Describe your design idea and Claude will create a complete, interactive prototype for you.
          </p>
          
          {/* First-time user welcome - More subtle */}
          {isFirstTime && prototypes.length === 0 && (
            <div className="mb-8">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
                <div className="flex items-center justify-center space-x-3 mb-3">
                  <span className="text-2xl">👋</span>
                  <h3 className="font-semibold text-blue-900">Welcome!</h3>
                </div>
                <p className="text-sm text-blue-700 leading-relaxed">
                  Be specific about colors, layout, and functionality for the best results.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* API Status and Error Display */}
      {(apiError || apiUrl) && (
        <div className="max-w-3xl mx-auto px-6 py-4">
          {apiError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-4">
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-red-900 mb-2">Connection Error</h3>
                  <p className="text-sm text-red-700 mb-3">{apiError}</p>
                  <div className="text-xs text-red-600 mb-4 font-mono bg-red-100 p-2 rounded">
                    Trying to connect to: {apiUrl}
                  </div>
                  {healthStatus && (
                    <div className="text-sm mb-4 p-2 rounded bg-neutral-100 border">
                      {healthStatus}
                    </div>
                  )}
                  <div className="space-x-2">
                    <Button
                      onClick={handleRetry}
                      disabled={retrying}
                      className="bg-red-600 hover:bg-red-700 text-white text-sm"
                    >
                      {retrying ? 'Retrying...' : 'Retry Connection'}
                    </Button>
                    <Button
                      onClick={handleHealthCheck}
                      disabled={checkingHealth}
                      variant="outline"
                      className="text-sm"
                    >
                      {checkingHealth ? 'Checking...' : 'Test Backend'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Debug info - only show on iPad/mobile or if there's an error */}
          {(apiUrl && (typeof window !== 'undefined' && (window.innerWidth < 1024 || apiError))) && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-4">
              <div className="flex items-center space-x-2 mb-2">
                <div className="w-4 h-4 rounded-full bg-blue-200 flex items-center justify-center">
                  <svg className="w-2 h-2 text-blue-600" fill="currentColor" viewBox="0 0 8 8">
                    <circle cx="4" cy="4" r="3"/>
                  </svg>
                </div>
                <span className="text-sm font-medium text-blue-900">Debug Info</span>
              </div>
              <div className="text-xs text-blue-700 space-y-1">
                <div>API URL: <span className="font-mono">{apiUrl}</span></div>
                <div>Your IP: <span className="font-mono">{typeof window !== 'undefined' ? window.location.hostname : 'unknown'}</span></div>
                <div>Port: <span className="font-mono">{typeof window !== 'undefined' ? window.location.port || '80' : 'unknown'}</span></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Creation Area - Figma-style centered card */}
      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Main Input Card - Figma-style */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-8 mb-8">
          <form onSubmit={handleCreate} className="space-y-6">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={idea}
                onChange={handleIdeaChange}
                placeholder="Describe your prototype idea... (e.g., 'A dashboard for tracking fitness goals with progress charts')"
                className={`w-full h-40 px-6 py-6 text-lg border-2 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-neutral-50 transition-all duration-200 hover:bg-white hover:border-neutral-400 ${
                  error ? 'border-red-300 focus:ring-red-500 bg-red-50' : 'border-neutral-200'
                }`}
                  maxLength={500}
              />
              
              {/* Character Count - Figma style */}
              <div className="absolute bottom-4 right-4 text-xs text-neutral-400 font-mono">
                {charCount}/500
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center space-x-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl p-4">
                <div className="w-5 h-5 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>
                <span>{error}</span>
              </div>
            )}

            {/* Validation Help */}
            {!error && charCount > 0 && charCount < 10 && (
              <div className="flex items-center space-x-3 text-amber-700 text-sm bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="w-5 h-5 rounded-full bg-amber-200 flex items-center justify-center flex-shrink-0">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>
                <span>Add more details for better results ({10 - charCount} more characters needed)</span>
              </div>
            )}

            <div className="flex justify-center pt-4">
              <Button
                type="submit"
                disabled={!idea.trim() || idea.trim().length < 10}
                className="flex items-center space-x-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 h-14 px-10 text-lg font-medium shadow-sm rounded-2xl transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
              >
                <Send className="h-5 w-5" />
                <span>Create Prototype</span>
              </Button>
            </div>
          </form>
        </div>

        {/* Example Ideas - Compact style */}
        <div className="text-center mb-6">
          <h3 className="text-lg font-semibold text-neutral-900 mb-2">Need inspiration?</h3>
          <p className="text-sm text-neutral-600">Try one of these popular ideas</p>
        </div>
        
        <div className="flex flex-wrap gap-2 justify-center mb-8">
          {exampleIdeas.map((example, index) => (
            <button
              key={index}
              onClick={() => handleExampleClick(example)}
              className="group text-left px-4 py-3 bg-white hover:bg-blue-50 border border-neutral-200 hover:border-blue-300 rounded-xl transition-all duration-200 hover:shadow-sm max-w-xs"
              title={example}
            >
              <p className="text-sm font-medium text-neutral-700 group-hover:text-blue-900 leading-snug transition-colors line-clamp-2">
                {example}
              </p>
            </button>
          ))}
        </div>
        
        <div className="text-center">
          <div className="inline-flex items-center space-x-2 text-sm text-neutral-500 bg-neutral-100 px-4 py-2 rounded-full">
            <span>💡</span>
            <span>Be specific about colors, layout, and functionality for best results</span>
          </div>
        </div>
      </div>

      {/* Prototypes Gallery - Figma-style */}
      {(loading || prototypes.length > 0) && (
        <div className="mt-24 px-6">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-center mb-12">
              <div className="flex-1 h-px bg-neutral-200"></div>
              <div className="px-6">
                <h2 className="text-lg font-semibold text-neutral-700">Your Design Studio</h2>
              </div>
              <div className="flex-1 h-px bg-neutral-200"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {loading ? (
                // Skeleton loading cards
                Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="animate-pulse">
                    <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
                      <div className="w-full h-48 bg-neutral-100"></div>
                      <div className="p-6">
                        <div className="h-5 bg-neutral-200 rounded-lg mb-3"></div>
                        <div className="space-y-2 mb-4">
                          <div className="h-3 bg-neutral-100 rounded w-full"></div>
                          <div className="h-3 bg-neutral-100 rounded w-2/3"></div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="h-3 bg-neutral-100 rounded w-16"></div>
                          <div className="h-3 bg-neutral-100 rounded w-12"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                // Actual prototype cards
                prototypes.map((prototype) => (
                  <div
                    key={prototype.id}
                    onClick={() => router.push(`/prototype/${prototype.id}`)}
                    className="group cursor-pointer"
                  >
                    {/* Prototype Preview - Figma-style card */}
                    <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden hover:shadow-lg hover:shadow-neutral-200/30 transition-all duration-300 hover:border-neutral-300 hover:-translate-y-1">
                      <div className="w-full h-48 bg-gradient-to-br from-neutral-50 to-neutral-100 group-hover:from-blue-50 group-hover:to-purple-50 flex items-center justify-center transition-all duration-300">
                        <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                          <Sparkles className="h-8 w-8 text-blue-600" />
                        </div>
                      </div>
                      
                      <div className="p-6">
                        <h3 className="font-semibold text-neutral-900 mb-2 group-hover:text-blue-900 transition-colors duration-200 text-lg">
                          {prototype.title}
                        </h3>
                        {prototype.description && (
                          <p className="text-sm text-neutral-600 mb-4 line-clamp-2 leading-relaxed">
                            {prototype.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-neutral-500 font-medium">
                            {new Date(prototype.updated_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </p>
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <div className="flex items-center space-x-1 text-blue-600 text-sm font-medium">
                              <span>Open</span>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Unauthenticated Landing Page Component
function LandingPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Hero Section */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-4xl mx-auto px-6 py-24 text-center">
          <div className="flex items-center justify-center mb-8">
            <div className="p-4 bg-blue-100 rounded-2xl mr-6">
              <Sparkles className="h-12 w-12 text-blue-600" />
            </div>
            <h1 className="text-5xl font-bold text-neutral-900">
              Design Studio
            </h1>
          </div>
          <p className="text-xl text-neutral-600 leading-relaxed mb-12 max-w-2xl mx-auto">
            Create interactive prototypes with AI assistance. Describe your design idea and get a complete, functional prototype in minutes.
          </p>
          
          <div className="flex items-center justify-center space-x-4 mb-16">
            <SignInButton>
              <Button className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 text-lg font-medium rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                Sign In to Get Started
              </Button>
            </SignInButton>
            <SignUpButton>
              <Button variant="outline" className="px-8 py-4 text-lg font-medium rounded-2xl border-2 hover:bg-neutral-50 transition-all duration-200">
                Create Account
              </Button>
            </SignUpButton>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-6xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-neutral-900 mb-4">
            Why Choose Design Studio?
          </h2>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            Turn your design ideas into interactive prototypes faster than ever before
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center hover:shadow-lg transition-shadow duration-200">
            <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-neutral-900 mb-4">Lightning Fast</h3>
            <p className="text-neutral-600 leading-relaxed">
              Go from idea to interactive prototype in minutes, not hours. Our AI understands your vision and builds it instantly.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center hover:shadow-lg transition-shadow duration-200">
            <div className="w-16 h-16 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-neutral-900 mb-4">Interactive & Real</h3>
            <p className="text-neutral-600 leading-relaxed">
              Create fully functional prototypes with real interactions, not just static mockups. Test user flows immediately.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-8 text-center hover:shadow-lg transition-shadow duration-200">
            <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-neutral-900 mb-4">AI-Powered</h3>
            <p className="text-neutral-600 leading-relaxed">
              Just describe what you want to build. Our AI handles the complex code while you focus on the creative vision.
            </p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-t border-neutral-200">
        <div className="max-w-4xl mx-auto px-6 py-24 text-center">
          <h2 className="text-3xl font-bold text-neutral-900 mb-6">
            Ready to bring your ideas to life?
          </h2>
          <p className="text-lg text-neutral-600 mb-12 max-w-2xl mx-auto">
            Join thousands of designers and developers who are already using Design Studio to prototype faster and iterate smarter.
          </p>
          
          <SignUpButton>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 text-lg font-medium rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              Get Started Free
            </Button>
          </SignUpButton>
        </div>
      </div>
    </div>
  );
}

// Main HomePage Component
export default function HomePage() {
  return (
    <>
      <SignedOut>
        <LandingPage />
      </SignedOut>
      <SignedIn>
        <AuthenticatedDesignStudio />
      </SignedIn>
    </>
  );
}