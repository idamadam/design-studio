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
  AlertCircle,
  ExternalLink
} from "lucide-react";
import { usePrototypeJobs } from "@/hooks/useJobs";
import { JobProgress, JobComplete } from "@/contexts/JobContext";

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
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const jobs = usePrototypeJobs();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Job progress event handler
  useEffect(() => {
    if (!currentJobId) return;

    const unsubscribeProgress = jobs.onJobProgress(currentJobId, (progress: JobProgress) => {
      const messageId = `${progress.timestamp.getTime()}-${progress.type}`;
      const newMessage: ChatMessage = {
        id: messageId,
        type: progress.type === 'error' ? 'command-error' : 'assistant',
        content: progress.content,
        timestamp: progress.timestamp,
        status: 'sent'
      };
      
      setMessages(prev => {
        const exists = prev.find(msg => msg.id === messageId);
        if (exists) return prev;
        return [...prev, newMessage];
      });
    });

    const unsubscribeComplete = jobs.onJobComplete(currentJobId, (completion: JobComplete) => {
      const isSuccess = completion.status === 'completed';
      const completionMessage: ChatMessage = {
        id: `complete-${currentJobId}`,
        type: isSuccess ? 'success' : 'error',
        content: isSuccess 
          ? '🎉 Prototype created successfully! Your interactive prototype is ready to explore. Click "View Prototype" to see your creation or "Create Another" to build something new.'
          : `❌ Creation failed: ${completion.error || 'Unknown error'}. Please try again or contact support if the issue persists.`,
        timestamp: completion.timestamp,
        status: 'sent'
      };
      
      setMessages(prev => [...prev, completionMessage]);
      setIsCreating(false);
      setCurrentJobId(null);
      
      // Call completion callback if provided
      if (onPrototypeCreated && isSuccess) {
        // Extract prototype ID from job result - this would need to be in the job output
        const prototypeId = 'new-prototype'; // Simplified for now
        onPrototypeCreated(prototypeId);
      }
    });

    return () => {
      unsubscribeProgress();
      unsubscribeComplete();
    };
  }, [currentJobId, jobs, onPrototypeCreated]);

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

    try {
      // Create prototype using centralized job system
      const job = await jobs.createPrototype(userMessage.content);
      
      setCurrentJobId(job.id);
      
      // Add job started message
      const jobMessage: ChatMessage = {
        id: `job-${job.id}`,
        type: 'assistant',
        content: 'Starting prototype creation job...',
        timestamp: new Date(),
        status: 'sent'
      };
      setMessages(prev => [...prev, jobMessage]);
      
    } catch (error) {
      console.error('Error creating prototype:', error);
      
      let errorMessage = 'Error: Failed to start prototype creation.';
      if (error instanceof Error) {
        errorMessage = `Error: ${error.message}`;
      }
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        type: 'error',
        content: errorMessage,
        timestamp: new Date(),
        status: 'error'
      }]);
      
      setIsCreating(false);
      setCurrentJobId(null);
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
    setCurrentJobId(null); // This will trigger unsubscription in useJob hook
  };

  const handleRetry = () => {
    if (!messages.length) return;
    
    // Get the original user message content
    const originalMessage = messages.find(m => m.type === 'user');
    if (!originalMessage) return;
    
    // Reset error state and retry with original content
    setMessages([originalMessage]);
    setIsCreating(true);
    
    // Retry the creation process
    jobs.createPrototype(originalMessage.content)
      .then(job => {
        setCurrentJobId(job.id);
        const jobMessage: ChatMessage = {
          id: `job-${job.id}`,
          type: 'assistant',
          content: 'Retrying prototype creation...',
          timestamp: new Date(),
          status: 'sent'
        };
        setMessages(prev => [...prev, jobMessage]);
      })
      .catch(error => {
        console.error('Retry failed:', error);
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          type: 'error',
          content: `Retry failed: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again later or contact support.`,
          timestamp: new Date(),
          status: 'error'
        }]);
        setIsCreating(false);
        setCurrentJobId(null);
      });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (showChat) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white border border-neutral-200 rounded-lg shadow-sm">
          {/* Enhanced Header with Progress */}
          <div className="p-6 border-b border-neutral-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <Sparkles className="h-6 w-6 text-blue-600" />
                <div>
                  <h2 className="text-xl md:text-2xl font-semibold text-neutral-900">Creating Your Prototype</h2>
                  <div className="flex items-center space-x-2 mt-1">
                    <div className="flex items-center space-x-1 text-sm text-neutral-500">
                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                      <span>Describe</span>
                    </div>
                    <span className="text-neutral-300">→</span>
                    <div className="flex items-center space-x-1 text-sm">
                      <span className={`w-2 h-2 rounded-full ${isCreating ? 'bg-blue-500 animate-pulse' : 'bg-green-500'}`}></span>
                      <span className={isCreating ? 'text-blue-600' : 'text-green-600'}>Build</span>
                    </div>
                    <span className="text-neutral-300">→</span>
                    <div className="flex items-center space-x-1 text-sm text-neutral-400">
                      <span className="w-2 h-2 bg-neutral-300 rounded-full"></span>
                      <span>Preview</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                {!isCreating && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleReset}
                    className="text-neutral-600 hover:text-neutral-800 min-h-[40px] px-3 md:px-4"
                  >
                    <span className="hidden sm:inline">Create Another</span>
                    <span className="sm:hidden">New</span>
                  </Button>
                )}
              </div>
            </div>
            <p className="text-sm text-neutral-600">
              Claude is building your prototype with all the necessary files and components
            </p>
          </div>

          {/* Messages */}
          <div className="min-h-[24rem] max-h-[32rem] overflow-y-auto p-6 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start space-x-3 ${
                  message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                }`}
              >
                <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                  message.type === 'user' 
                    ? 'bg-blue-100 ring-2 ring-blue-200' 
                    : message.type === 'command-output'
                    ? 'bg-gray-100 ring-2 ring-gray-200'
                    : message.type === 'command-error'
                    ? 'bg-red-100 ring-2 ring-red-200'
                    : message.type === 'success'
                    ? 'bg-green-100 ring-2 ring-green-200'
                    : message.type === 'error'
                    ? 'bg-red-100 ring-2 ring-red-200'
                    : 'bg-purple-100 ring-2 ring-purple-200'
                }`}>
                  {message.type === 'user' ? (
                    <User className="h-4 w-4 text-blue-600" />
                  ) : message.type === 'success' ? (
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  ) : message.type === 'error' || message.type === 'command-error' ? (
                    <AlertCircle className="h-4 w-4 text-red-600" />
                  ) : (
                    <Bot className="h-4 w-4 text-purple-600" />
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
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-100 ring-2 ring-purple-200 flex items-center justify-center">
                  <Loader2 className="h-4 w-4 text-purple-600 animate-spin" />
                </div>
                <div className="bg-purple-50 border border-purple-200 text-purple-900 p-4 rounded-lg text-sm font-medium">
                  <div className="flex items-center space-x-2">
                    <span>Claude is working on your prototype</span>
                    <div className="flex space-x-1">
                      <div className="w-1 h-1 bg-purple-500 rounded-full animate-bounce"></div>
                      <div className="w-1 h-1 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                      <div className="w-1 h-1 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          
          {/* Success Action Bar */}
          {!isCreating && messages.some(m => m.type === 'success') && (
            <div className="p-4 md:p-6 border-t border-neutral-200 bg-neutral-50">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                <Button 
                  onClick={handleReset}
                  variant="outline"
                  className="flex items-center space-x-2 min-h-[44px] w-full sm:w-auto"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Create Another Prototype</span>
                </Button>
                <Button 
                  className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 min-h-[44px] w-full sm:w-auto"
                  onClick={() => window.open('/prototype/new-prototype', '_blank')}
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>View Prototype</span>
                </Button>
              </div>
            </div>
          )}

          {/* Error Action Bar */}
          {!isCreating && messages.some(m => m.type === 'error') && !messages.some(m => m.type === 'success') && (
            <div className="p-4 md:p-6 border-t border-red-100 bg-red-50">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                <Button 
                  onClick={handleRetry}
                  className="flex items-center space-x-2 bg-red-600 hover:bg-red-700 min-h-[44px] w-full sm:w-auto"
                >
                  <AlertCircle className="h-4 w-4" />
                  <span>Try Again</span>
                </Button>
                <Button 
                  onClick={handleReset}
                  variant="outline"
                  className="flex items-center space-x-2 border-red-200 text-red-700 hover:bg-red-100 min-h-[44px] w-full sm:w-auto"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Start Over</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto text-center">
      <div className="mb-10">
        <div className="flex flex-col sm:flex-row items-center justify-center mb-6 text-center sm:text-left">
          <Sparkles className="h-10 w-10 text-blue-600 mb-3 sm:mb-0 sm:mr-4" />
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-neutral-900 leading-tight">
            Create Your Prototype
          </h1>
        </div>
        <p className="text-lg md:text-xl text-neutral-600 max-w-3xl mx-auto leading-relaxed">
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
            className="w-full h-32 md:h-36 px-4 py-4 md:px-6 text-base md:text-lg border-2 border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-white shadow-sm"
            disabled={isCreating}
          />
          <div className="absolute bottom-3 right-3 md:bottom-4 md:right-4">
            <Button
              type="submit"
              disabled={isCreating || !currentIdea.trim()}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 min-h-[44px] px-4 md:px-6"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="text-sm md:text-base">{isCreating ? 'Creating...' : 'Create Prototype'}</span>
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-10">
        <p className="text-base text-neutral-600 mb-6 font-medium">Need inspiration? Try one of these ideas:</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {exampleIdeas.map((idea, index) => (
            <button
              key={index}
              onClick={() => handleExampleClick(idea)}
              className="text-left p-4 md:p-3 text-sm md:text-sm bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors min-h-[48px] flex items-center"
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