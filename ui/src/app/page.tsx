'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, PrototypeData, StreamEvent } from '@/lib/simple-api-client';
import { Button } from '@/components/ui/button';
import { Sparkles, Send, Loader2 } from 'lucide-react';

export default function HomePage() {
  const [prototypes, setPrototypes] = useState<PrototypeData[]>([]);
  const [creating, setCreating] = useState(false);
  const [idea, setIdea] = useState('');
  const [output, setOutput] = useState('');
  const [showOutput, setShowOutput] = useState(false);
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
  }, []);

  // Focus textarea on mount
  useEffect(() => {
    if (textareaRef.current && !showOutput) {
      textareaRef.current.focus();
    }
  }, [showOutput]);

  const loadPrototypes = async () => {
    try {
      const data = await apiClient.getAllPrototypes();
      setPrototypes(data);
    } catch (error) {
      console.error('Failed to load prototypes:', error);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!idea.trim() || creating) {
      return;
    }

    setCreating(true);
    setOutput('');
    setShowOutput(true);

    try {
      const prototypeId = await apiClient.createPrototype(idea.trim(), (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          setOutput(prev => prev + event.message + '\n');
        } else if (event.type === 'error' && event.message) {
          setOutput(prev => prev + `ERROR: ${event.message}\n`);
        } else if (event.type === 'complete' && event.id) {
          setOutput(prev => prev + `\n✅ Prototype created successfully! Redirecting...\n`);
          setTimeout(() => {
            router.push(`/prototype/${event.id}`);
          }, 1000);
        } else if (event.type === 'failed') {
          setOutput(prev => prev + `\n❌ Failed to create prototype: ${event.error || 'Unknown error'}\n`);
        }
      });

      // If we got an ID immediately, redirect
      if (prototypeId) {
        router.push(`/prototype/${prototypeId}`);
      }
    } catch (error) {
      console.error('Failed to create prototype:', error);
      setOutput(prev => prev + `\n❌ Error: ${error instanceof Error ? error.message : 'Failed to create prototype'}\n`);
    } finally {
      setCreating(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setIdea(example);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleReset = () => {
    setShowOutput(false);
    setOutput('');
    setIdea('');
    setCreating(false);
  };

  if (showOutput) {
    return (
      <div className="container mx-auto p-8 max-w-4xl">
        <div className="bg-white border border-neutral-200 rounded-lg shadow-sm">
          {/* Header */}
          <div className="p-6 border-b border-neutral-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Sparkles className="h-6 w-6 text-blue-600" />
                <div>
                  <h2 className="text-xl md:text-2xl font-semibold text-neutral-900">Creating Your Prototype</h2>
                  <p className="text-sm text-neutral-600 mt-1">Claude is building your prototype...</p>
                </div>
              </div>
              {!creating && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleReset}
                  className="text-neutral-600 hover:text-neutral-800"
                >
                  Create Another
                </Button>
              )}
            </div>
          </div>

          {/* Output */}
          <div className="p-6">
            <pre className="bg-black text-green-400 rounded text-sm p-4 min-h-[300px] max-h-[500px] overflow-auto font-mono whitespace-pre-wrap">
              {output}
              {creating && (
                <span className="inline-block w-2 h-4 bg-green-400 animate-pulse ml-1"></span>
              )}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8">
      <div className="max-w-4xl mx-auto text-center mb-12">
        <div className="flex flex-col sm:flex-row items-center justify-center mb-6">
          <Sparkles className="h-10 w-10 text-blue-600 mb-3 sm:mb-0 sm:mr-4" />
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-neutral-900 leading-tight">
            Design Studio
          </h1>
        </div>
        <p className="text-lg md:text-xl text-neutral-600 max-w-3xl mx-auto leading-relaxed">
          Describe your design idea and Claude will create a complete, interactive prototype for you.
        </p>
      </div>

      {/* Create New Section */}
      <div className="max-w-4xl mx-auto mb-12">
        <form onSubmit={handleCreate} className="space-y-6">
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Describe your prototype idea... (e.g., 'A dashboard for tracking fitness goals with progress charts')"
              className="w-full h-32 md:h-36 px-4 py-4 md:px-6 text-base md:text-lg border-2 border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-white shadow-sm"
              disabled={creating}
            />
            <div className="absolute bottom-3 right-3 md:bottom-4 md:right-4">
              <Button
                type="submit"
                disabled={creating || !idea.trim()}
                className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 min-h-[44px] px-4 md:px-6"
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="text-sm md:text-base">{creating ? 'Creating...' : 'Create Prototype'}</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Example Ideas */}
        <div className="mt-10">
          <p className="text-base text-neutral-600 mb-6 font-medium text-center">Need inspiration? Try one of these ideas:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exampleIdeas.map((example, index) => (
              <button
                key={index}
                onClick={() => handleExampleClick(example)}
                className="text-left p-4 md:p-3 text-sm md:text-sm bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors min-h-[48px] flex items-center"
                disabled={creating}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Prototypes Gallery */}
      {prototypes.length > 0 && (
        <div className="max-w-6xl mx-auto">
          <div className="relative mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-neutral-500 font-medium">
                Your Design Studio
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {prototypes.map((prototype) => (
              <div
                key={prototype.id}
                onClick={() => router.push(`/prototype/${prototype.id}`)}
                className="p-6 bg-white border border-neutral-200/60 rounded-lg cursor-pointer hover:shadow-lg transition-shadow"
              >
                <h3 className="font-semibold text-neutral-900 mb-2">{prototype.title}</h3>
                {prototype.description && (
                  <p className="text-sm text-neutral-600 mb-3 line-clamp-2">{prototype.description}</p>
                )}
                <p className="text-xs text-neutral-500">
                  Updated {new Date(prototype.updated_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}