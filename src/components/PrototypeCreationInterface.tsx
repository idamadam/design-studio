"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { 
  Sparkles, 
  Send, 
  Loader2, 
  Bot,
  User,
  CheckCircle,
  AlertCircle
} from "lucide-react";

interface ChatMessage {
  id: string;
  type: 'user' | 'assistant' | 'command-output' | 'command-error' | 'success' | 'error';
  content: string;
  timestamp: Date;
  status?: 'sending' | 'sent' | 'error';
}

interface PrototypeCreationInterfaceProps {
  onPrototypeCreated?: (prototypeId: string) => void;
}

const exampleIdeas = [
  "A dashboard for tracking fitness goals with progress charts",
  "A mobile app for ordering coffee with location-based pickup",
  "A kanban board for project management with drag and drop",
  "A social media feed with infinite scroll and reactions",
  "A video streaming interface with recommendations",
  "An e-commerce product page with reviews and variants"
];

export default function PrototypeCreationInterface({ 
  onPrototypeCreated 
}: PrototypeCreationInterfaceProps) {
  const [currentIdea, setCurrentIdea] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Focus textarea on mount
  useEffect(() => {
    if (textareaRef.current && !showChat) {
      textareaRef.current.focus();
    }
  }, [showChat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentIdea.trim() || isCreating) {
      return;
    }

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: currentIdea.trim(),
      timestamp: new Date(),
      status: 'sent'
    };

    // Show chat interface and add user message
    setShowChat(true);
    setMessages([userMessage]);
    setCurrentIdea('');
    setIsCreating(true);

    // Abort existing request if any
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController();

    try {
      // Start streaming request
      const response = await fetch('/api/prototype/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idea: userMessage.content
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Create EventSource from the response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          
          // Keep the last incomplete line in buffer
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                
                const messageId = `${data.timestamp}-${data.type}`;
                const newMessage: ChatMessage = {
                  id: messageId,
                  type: data.type === 'stdout' ? 'command-output' : 
                        data.type === 'stderr' ? 'command-error' :
                        data.type === 'success' ? 'success' :
                        data.type === 'error' ? 'error' : 'assistant',
                  content: data.content,
                  timestamp: new Date(data.timestamp),
                  status: 'sent'
                };

                setMessages(prev => {
                  // Avoid duplicates
                  const exists = prev.find(msg => msg.id === messageId);
                  if (exists) return prev;
                  return [...prev, newMessage];
                });

                // If creation was successful, call the callback
                if (data.type === 'success' && onPrototypeCreated) {
                  // Extract prototype ID from the creation process
                  // This is a simplified approach - in a real implementation
                  // you might want to return the actual prototype ID from the API
                  setTimeout(() => {
                    onPrototypeCreated('new-prototype');
                  }, 1000);
                }
                
              } catch (parseError) {
                console.error('Error parsing SSE data:', parseError);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
      
    } catch (error) {
      console.error('Error with streaming:', error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        type: 'error',
        content: 'Error: Failed to connect to creation service.',
        timestamp: new Date(),
        status: 'error'
      }]);
    } finally {
      setIsCreating(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setCurrentIdea(example);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleReset = () => {
    setShowChat(false);
    setMessages([]);
    setCurrentIdea('');
    setIsCreating(false);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (showChat) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white border border-neutral-200 rounded-lg shadow-sm">
          {/* Header */}
          <div className="p-6 border-b border-neutral-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Sparkles className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-medium text-neutral-900">Creating Your Prototype</h2>
              </div>
              {!isCreating && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleReset}
                  className="text-neutral-600"
                >
                  Start Over
                </Button>
              )}
            </div>
            <p className="text-sm text-neutral-500 mt-1">
              Claude is building your prototype with all the necessary files and components
            </p>
          </div>

          {/* Messages */}
          <div className="h-96 overflow-y-auto p-6 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start space-x-3 ${
                  message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                }`}
              >
                <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
                  message.type === 'user' 
                    ? 'bg-blue-100' 
                    : message.type === 'command-output'
                    ? 'bg-gray-100'
                    : message.type === 'command-error'
                    ? 'bg-red-100'
                    : message.type === 'success'
                    ? 'bg-green-100'
                    : message.type === 'error'
                    ? 'bg-red-100'
                    : 'bg-purple-100'
                }`}>
                  {message.type === 'user' ? (
                    <User className="h-3 w-3 text-blue-600" />
                  ) : message.type === 'success' ? (
                    <CheckCircle className="h-3 w-3 text-green-600" />
                  ) : message.type === 'error' || message.type === 'command-error' ? (
                    <AlertCircle className="h-3 w-3 text-red-600" />
                  ) : (
                    <Bot className="h-3 w-3 text-purple-600" />
                  )}
                </div>
                <div className={`flex-1 max-w-[85%] ${
                  message.type === 'user' ? 'text-right' : ''
                }`}>
                  <div className={`inline-block p-3 rounded-lg text-sm ${
                    message.type === 'user'
                      ? 'bg-blue-600 text-white'
                      : message.type === 'command-output'
                      ? 'bg-gray-900 text-green-400 font-mono border border-gray-700'
                      : message.type === 'command-error'
                      ? 'bg-red-900 text-red-200 font-mono border border-red-700'
                      : message.type === 'success'
                      ? 'bg-green-50 text-green-900 border border-green-200'
                      : message.type === 'error'
                      ? 'bg-red-50 text-red-900 border border-red-200'
                      : 'bg-neutral-100 text-neutral-900'
                  }`}>
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                  <div className={`text-xs text-neutral-500 mt-1 ${
                    message.type === 'user' ? 'text-right' : ''
                  }`}>
                    {formatTime(message.timestamp)}
                  </div>
                </div>
              </div>
            ))}
            {isCreating && (
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center">
                  <Loader2 className="h-3 w-3 text-purple-600 animate-spin" />
                </div>
                <div className="bg-neutral-100 text-neutral-900 p-3 rounded-lg text-sm">
                  Claude is working on your prototype...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto text-center">
      <div className="mb-8">
        <div className="flex items-center justify-center mb-6">
          <Sparkles className="h-8 w-8 text-blue-600 mr-3" />
          <h1 className="text-4xl font-bold text-neutral-900">Create Your Prototype</h1>
        </div>
        <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
          Describe your design idea and Claude will create a complete, interactive prototype for you.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={currentIdea}
            onChange={(e) => setCurrentIdea(e.target.value)}
            placeholder="Describe your prototype idea... (e.g., 'A dashboard for tracking fitness goals with progress charts')"
            className="w-full h-32 px-6 py-4 text-lg border-2 border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-white shadow-sm"
            disabled={isCreating}
          />
          <div className="absolute bottom-4 right-4">
            <Button
              type="submit"
              disabled={isCreating || !currentIdea.trim()}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{isCreating ? 'Creating...' : 'Create Prototype'}</span>
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-8">
        <p className="text-sm text-neutral-500 mb-4">Need inspiration? Try one of these ideas:</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {exampleIdeas.map((idea, index) => (
            <button
              key={index}
              onClick={() => handleExampleClick(idea)}
              className="text-left p-3 text-sm bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors"
              disabled={isCreating}
            >
              {idea}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}