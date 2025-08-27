'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthReady } from '@/components/AuthenticatedApiProvider';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Send } from 'lucide-react';

export default function StudioPage() {
  const [prototypes, setPrototypes] = useState<PrototypeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [idea, setIdea] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const [selectedTheme, setSelectedTheme] = useState<string>('default');
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { isAuthReady } = useAuthReady();

  const exampleIdeas = [
    "A dashboard for tracking fitness goals with progress charts",
    "A mobile app for ordering coffee with location-based pickup", 
    "A kanban board for project management with drag and drop",
    "A social media feed with infinite scroll and reactions",
    "A video streaming interface with recommendations",
    "An e-commerce product page with reviews and variants"
  ];

  // Load prototypes only when auth is ready
  useEffect(() => {
    if (isAuthReady) {
      loadPrototypes();
    }
  }, [isAuthReady]);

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
      setError('Help us understand your vision with a bit more detail');
      return;
    }

    if (idea.trim().length > 500) {
      setError('Love the enthusiasm! Try to keep it under 500 characters');
      return;
    }

    // Immediately navigate to creation page with theme
    router.push(`/prototype/creating?idea=${encodeURIComponent(idea.trim())}&theme=${selectedTheme}`);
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
    <div className="min-h-screen bg-neutral-50/50">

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

      {/* Unified Layout - Always show split layout */}
      {!loading && isAuthReady && (
        <div className="max-w-7xl mx-auto px-8 py-32">
          <div className="max-w-4xl mx-auto">
            {/* Creation Area - Full Width */}
            <div className="flex flex-col justify-center">
              <div className="space-y-8">
                {/* Heading and Description */}
                <div className="text-left">
                  <h1 className="text-4xl font-bold text-neutral-900 tracking-tight mb-4 leading-tight">
                    Bring your ideas to life
                  </h1>
                  <p className="text-lg text-neutral-600 leading-relaxed font-light mb-8">
                    Sketch out what you&apos;re imagining, and we&apos;ll help you build it into something real.
                  </p>
                </div>
                
                <form onSubmit={handleCreate} className="space-y-8">
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    value={idea}
                    onChange={handleIdeaChange}
                    placeholder="What&apos;s brewing in your mind? Describe the experience you want to create..."
                    className={`w-full h-48 px-10 py-8 text-xl leading-relaxed border border-neutral-200/50 rounded-3xl focus:outline-none focus:border-neutral-900 focus:ring-4 focus:ring-neutral-900/10 resize-none bg-white/80 backdrop-blur-sm transition-all duration-300 hover:bg-white hover:border-neutral-300/70 placeholder:text-neutral-400 shadow-sm hover:shadow-md ${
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
                  <div className="flex items-start space-x-3 text-red-800 text-sm bg-red-50/80 backdrop-blur-sm border border-red-200/50 rounded-2xl p-6 shadow-sm">
                    <div className="w-5 h-5 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  {/* Suggested Prompts - Show on left when not typing */}
                  <div className="flex flex-wrap gap-4 flex-1">
                    {!idea.trim() && exampleIdeas.slice(0, 3).map((example, index) => (
                      <button
                        key={index}
                        onClick={() => handleExampleClick(example)}
                        className="px-6 py-4 text-base text-neutral-600 hover:text-neutral-900 border border-neutral-200 hover:border-neutral-300 rounded-full transition-all duration-300 hover:bg-neutral-50 hover:scale-105"
                      >
                        {example.split(' ').slice(0, 4).join(' ')}...
                      </button>
                    ))}
                  </div>

                  {/* Theme selector - subtle, secondary */}
                  <Select value={selectedTheme} onValueChange={setSelectedTheme}>
                    <SelectTrigger className="w-[160px] h-12 border-neutral-200 text-sm text-neutral-600 bg-white/80 backdrop-blur-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">
                        <div>
                          <div className="font-medium">Default</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="kaizen">
                        <div>
                          <div className="font-medium">Kaizen</div>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <Button
                    type="submit"
                    disabled={!idea.trim() || idea.trim().length < 10}
                    className="flex items-center space-x-3 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 h-16 !px-12 text-xl font-semibold rounded-full transition-all duration-300 hover:shadow-lg hover:shadow-neutral-900/20 hover:scale-105 text-white"
                  >
                    <Send className="h-5 w-5" />
                    <span>Build</span>
                  </Button>
                </div>
              </form>

              {/* Your Studio - Below input */}
              <div className="mt-16">
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-neutral-900 mb-1">Your prototypes</h2>
                  <p className="text-neutral-500 text-sm">
                    {prototypes.length > 0 ? 'Pick up where you left off' : 'Your creations will live here'}
                  </p>
                </div>

                {prototypes.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[400px] overflow-y-auto">
                      {prototypes.slice(0, 12).map((prototype, index) => {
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
                            <div className="flex items-center space-x-3 p-4 border border-neutral-200/50 rounded-2xl hover:border-neutral-300/70 transition-all duration-300 hover:shadow-md bg-white/80 backdrop-blur-sm hover:bg-white hover:shadow-neutral-200/20">
                              <div className={`w-12 h-12 bg-gradient-to-br ${colorClass} rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shadow-sm`}>
                                <div className="w-6 h-6 bg-white/20 rounded-md"></div>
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

                    {prototypes.length > 12 && (
                      <div className="mt-6 text-center">
                        <button className="text-sm text-neutral-500 hover:text-neutral-700 transition-colors">
                          View all {prototypes.length} prototypes
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  /* Empty State */
                  <div className="text-center py-12">
                    <div className="w-16 h-16 mx-auto mb-4 bg-neutral-100/80 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-sm">
                      <svg className="w-8 h-8 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                    </div>
                    <p className="text-sm text-neutral-500 mb-2">Your canvas awaits</p>
                    <p className="text-xs text-neutral-400">Start creating something amazing</p>
                  </div>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading State - Centered skeleton for initial load or auth setup */}
      {(loading || !isAuthReady) && (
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