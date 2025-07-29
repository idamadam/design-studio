'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiClient, PrototypeData, StreamEvent } from '@/lib/simple-api-client';
import DatabasePrototype from '@/components/DatabasePrototype';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Send, Loader2 } from 'lucide-react';
import MessageRenderer from '@/components/MessageRenderer';
import ViewportControls, { ViewportSize } from '@/components/ViewportControls';

export default function PrototypePage() {
  const { concept: prototypeId } = useParams();
  const router = useRouter();
  const [prototype, setPrototype] = useState<PrototypeData | null>(null);
  const [command, setCommand] = useState('');
  const [modifying, setModifying] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [showOutput, setShowOutput] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Trigger to refresh prototype
  const [viewport, setViewport] = useState<ViewportSize>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('prototype-viewport');
      return (saved as ViewportSize) || 'desktop';
    }
    return 'desktop';
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prototypeId) {
      loadPrototype();
    }
  }, [prototypeId]);

  // Save viewport preference to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('prototype-viewport', viewport);
    }
  }, [viewport]);

  const loadPrototype = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getPrototype(prototypeId as string);
      setPrototype(data);
    } catch (err) {
      console.error('Failed to load prototype:', err);
      setError(err instanceof Error ? err.message : 'Failed to load prototype');
    } finally {
      setLoading(false);
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!command.trim() || modifying || !prototypeId) {
      return;
    }

    setModifying(true);
    setMessages([]);
    setShowOutput(true);

    try {
      await apiClient.modifyPrototype(prototypeId as string, command.trim(), (event: StreamEvent) => {
        if (event.type === 'output' && event.message) {
          setMessages(prev => [...prev, event.message!]);
        } else if (event.type === 'error' && event.message) {
          setMessages(prev => [...prev, `ERROR: ${event.message}`]);
        } else if (event.type === 'complete') {
          setMessages(prev => [...prev, `✅ Prototype modified successfully!`]);
          // Trigger prototype refresh immediately without clearing chat
          setRefreshTrigger(prev => prev + 1);
        } else if (event.type === 'failed') {
          setMessages(prev => [...prev, `❌ Failed to modify prototype: ${event.error || 'Unknown error'}`]);
        }
      });
    } catch (error) {
      console.error('Failed to modify prototype:', error);
      setMessages(prev => [...prev, `❌ Error: ${error instanceof Error ? error.message : 'Failed to modify prototype'}`]);
    } finally {
      setModifying(false);
    }
  };

  const handleCloseOutput = () => {
    setShowOutput(false);
    setMessages([]);
    setCommand('');
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
      </div>
    );
  }

  if (error || !prototype) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-neutral-900 mb-4">
            {error || 'Prototype Not Found'}
          </h1>
          <p className="text-neutral-600 mb-6">
            {error || `No prototype found with ID "${prototypeId}"`}
          </p>
          <Button 
            onClick={() => router.push('/')}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Gallery</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-neutral-200 p-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/')}
              className="flex items-center space-x-2 text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Gallery</span>
            </Button>
            <div className="h-6 w-px bg-neutral-300" />
            <div>
              <h1 className="text-xl font-semibold text-neutral-900">{prototype.title}</h1>
              {prototype.description && (
                <p className="text-sm text-neutral-600">{prototype.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <ViewportControls 
              onViewportChange={setViewport}
              currentViewport={viewport}
            />
            <div className="text-sm text-neutral-500">
              Updated {new Date(prototype.updated_at).toLocaleDateString()}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Prototype Preview */}
        <div className="flex-1 p-8">
          <div className="max-w-6xl mx-auto rounded-lg min-h-[600px]">
            <DatabasePrototype 
              refreshTrigger={refreshTrigger} 
              prototypeId={prototypeId as string}
              viewport={viewport}
            />
          </div>
        </div>

        {/* Command Panel */}
        <div className="w-80 bg-white border-l border-neutral-200 flex flex-col">
          <div className="p-4 border-b border-neutral-200">
            <h2 className="font-semibold text-neutral-900">Modify Prototype</h2>
            <p className="text-sm text-neutral-600 mt-1">Tell Claude what changes you'd like to make</p>
          </div>

          <div className="flex-1 p-4">
            {showOutput ? (
              <div className="h-full flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium text-neutral-900">Claude Output</h3>
                  {!modifying && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCloseOutput}
                      className="text-neutral-600"
                    >
                      Close
                    </Button>
                  )}
                </div>
                <div className="flex-1 bg-black rounded p-3 overflow-auto max-h-[calc(100vh-280px)]">
                  {messages.map((message, index) => (
                    <MessageRenderer key={index} rawMessage={message} />
                  ))}
                  {modifying && (
                    <div className="flex items-center gap-2 text-green-400 text-sm">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      <span>Claude is working...</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleModify} className="h-full flex flex-col">
                <div className="flex-1">
                  <textarea
                    ref={textareaRef}
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    placeholder="Describe the changes you want to make..."
                    className="w-full h-full p-3 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    disabled={modifying}
                  />
                </div>
                <div className="pt-4">
                  <Button
                    type="submit"
                    disabled={modifying || !command.trim()}
                    className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700"
                  >
                    {modifying ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>{modifying ? 'Modifying...' : 'Run Command'}</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}