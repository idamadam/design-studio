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
    <div className="min-h-screen bg-white">
      {/* Simplified Hero Section - Linear-inspired */}
      <div className="border-b border-neutral-100">
        <div className="max-w-4xl mx-auto px-8 py-20">
          <div className="text-center max-w-3xl mx-auto animate-in fade-in duration-1000">
            <h1 className="text-6xl font-bold text-neutral-900 tracking-tight mb-8 leading-none">
              Create prototypes with AI
            </h1>
            <p className="text-2xl text-neutral-600 leading-relaxed font-light">
              Describe your idea and get a complete, interactive prototype in minutes.
            </p>
          </div>
        </div>
      </div>

      {/* API Status - Minimal and Professional */}
      {apiError && (
        <div className="max-w-3xl mx-auto px-8 py-8">
          <div className="bg-red-50/50 border border-red-200/50 rounded-3xl p-8">
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-red-900 mb-2">Unable to connect</h3>
                <p className="text-red-700 mb-6">{apiError}</p>
                <div className="flex space-x-3">
                  <Button
                    onClick={handleRetry}
                    disabled={retrying}
                    className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6"
                  >
                    {retrying ? 'Retrying...' : 'Try again'}
                  </Button>
                  <Button
                    onClick={handleHealthCheck}
                    disabled={checkingHealth}
                    variant="outline"
                    className="rounded-full px-6 border-red-200 text-red-700 hover:bg-red-50"
                  >
                    {checkingHealth ? 'Checking...' : 'Test connection'}
                  </Button>
                </div>
                {healthStatus && (
                  <div className="mt-4 text-sm p-3 rounded-2xl bg-white border border-red-200">
                    {healthStatus}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smart Layout - Split when prototypes exist, centered when empty */}
      {!loading && prototypes.length > 0 ? (
        /* Split Layout for Users with Prototypes */
        <div className="max-w-7xl mx-auto px-8 py-20">
          <div className="grid grid-cols-1 xl:grid-cols-7 gap-12">
            {/* Creation Area - Left Column */}
            <div className="xl:col-span-5">
              <form onSubmit={handleCreate} className="space-y-8 animate-in fade-in duration-700">
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    value={idea}
                    onChange={handleIdeaChange}
                    placeholder="What would you like to prototype? Be specific about functionality, layout, and interactions..."
                    className={`w-full h-48 px-10 py-8 text-xl leading-relaxed border border-neutral-200 rounded-3xl focus:outline-none focus:border-neutral-900 focus:ring-4 focus:ring-neutral-900/10 resize-none bg-neutral-50/50 transition-all duration-300 hover:bg-white hover:border-neutral-300 placeholder:text-neutral-400 ${
                      error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10 bg-red-50/50' : ''
                    }`}
                    maxLength={500}
                  />
                  
                  {/* Character Count - Subtle */}
                  <div className="absolute bottom-6 right-8 text-base text-neutral-400 font-mono">
                    {charCount}/500
                  </div>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="flex items-start space-x-3 text-red-800 text-sm bg-red-50 border border-red-200 rounded-2xl p-6">
                    <div className="w-5 h-5 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                <div className="flex justify-center">
                  <Button
                    type="submit"
                    disabled={!idea.trim() || idea.trim().length < 10}
                    className="flex items-center space-x-3 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-16 px-16 text-xl font-semibold rounded-full transition-all duration-300 hover:shadow-lg hover:shadow-neutral-900/20 hover:scale-105 text-white"
                  >
                    <Send className="h-5 w-5" />
                    <span>Create Prototype</span>
                  </Button>
                </div>
              </form>
            </div>

            {/* Recent Prototypes - Right Column */}
            <div className="xl:col-span-2 xl:border-l xl:border-neutral-100 xl:pl-16">
              <div className="animate-in fade-in duration-700 delay-300">
                <div className="mb-10">
                  <h2 className="text-xl font-semibold text-neutral-900 mb-1">Recent</h2>
                  <p className="text-neutral-500 text-sm">Continue working</p>
                </div>

                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {prototypes.slice(0, 8).map((prototype, index) => {
                    const colors = [
                      'from-blue-500 to-blue-600',
                      'from-purple-500 to-purple-600', 
                      'from-green-500 to-green-600',
                      'from-orange-500 to-orange-600',
                      'from-pink-500 to-pink-600',
                      'from-indigo-500 to-indigo-600',
                      'from-teal-500 to-teal-600',
                      'from-red-500 to-red-600'
                    ];
                    const colorClass = colors[index % colors.length];
                    
                    return (
                      <div
                        key={prototype.id}
                        onClick={() => router.push(`/prototype/${prototype.id}`)}
                        className="group cursor-pointer"
                      >
                        <div className="flex items-center space-x-3 p-3 border border-neutral-200/50 rounded-2xl hover:border-neutral-300 transition-all duration-300 hover:shadow-sm hover:shadow-neutral-200/20 bg-white hover:bg-neutral-50/50">
                          <div className={`w-10 h-10 bg-gradient-to-br ${colorClass} rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shadow-sm`}>
                            <div className="w-5 h-5 bg-white/20 rounded-md"></div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-neutral-900 truncate text-sm group-hover:text-neutral-700 transition-colors">
                              {prototype.title}
                            </h3>
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {new Date(prototype.updated_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric'
                              })}
                            </p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <svg className="w-4 h-4 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {prototypes.length > 8 && (
                  <div className="mt-6 text-center">
                    <button className="text-sm text-neutral-500 hover:text-neutral-700 transition-colors">
                      View all {prototypes.length} prototypes
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Centered Layout for New Users */
        <div className="max-w-4xl mx-auto px-8 py-16">
          <form onSubmit={handleCreate} className="space-y-10 animate-in fade-in duration-700 delay-300">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={idea}
                onChange={handleIdeaChange}
                placeholder="What would you like to prototype? Be specific about functionality, layout, and interactions..."
                className={`w-full h-44 px-10 py-8 text-xl leading-relaxed border border-neutral-200 rounded-3xl focus:outline-none focus:border-neutral-900 focus:ring-4 focus:ring-neutral-900/10 resize-none bg-neutral-50/50 transition-all duration-300 hover:bg-white hover:border-neutral-300 placeholder:text-neutral-400 ${
                  error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/10 bg-red-50/50' : ''
                }`}
                maxLength={500}
              />
              
              {/* Character Count - Subtle */}
              <div className="absolute bottom-6 right-8 text-base text-neutral-400 font-mono">
                {charCount}/500
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-start space-x-4 text-red-800 text-base bg-red-50 border border-red-200 rounded-3xl p-8">
                <div className="w-6 h-6 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0 mt-1">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </div>
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <div className="flex justify-center">
              <Button
                type="submit"
                disabled={!idea.trim() || idea.trim().length < 10}
                className="flex items-center space-x-3 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-16 px-16 text-xl font-semibold rounded-full transition-all duration-300 hover:shadow-lg hover:shadow-neutral-900/20 hover:scale-105 text-white"
              >
                <Send className="h-5 w-5" />
                <span>Create Prototype</span>
              </Button>
            </div>
          </form>

          {/* Minimal inspiration - Only show for new users or empty input */}
          {(isFirstTime || !idea.trim()) && (
            <div className="mt-24 text-center">
              <p className="text-lg text-neutral-500 mb-8">Try something like:</p>
              <div className="flex flex-wrap gap-3 justify-center max-w-2xl mx-auto">
                {exampleIdeas.slice(0, 3).map((example, index) => (
                  <button
                    key={index}
                    onClick={() => handleExampleClick(example)}
                    className="px-6 py-3 text-sm text-neutral-600 hover:text-neutral-900 border border-neutral-200 hover:border-neutral-300 rounded-full transition-all duration-300 hover:bg-neutral-50 hover:scale-105"
                  >
                    {example.split(' ').slice(0, 4).join(' ')}...
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading State - Centered skeleton for initial load */}
      {loading && (
        <div className="max-w-4xl mx-auto px-8 py-16">
          <div className="animate-pulse space-y-10">
            <div className="h-44 bg-neutral-200 rounded-3xl"></div>
            <div className="flex justify-center">
              <div className="h-16 bg-neutral-200 rounded-full w-56"></div>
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