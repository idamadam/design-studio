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
import { apiClient, APIError, NetworkError } from "@/lib/api-client";
import { Job, JobProgressMessage, JobCompleteMessage } from "@/lib/types";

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
  const [currentJob, setCurrentJob] = useState<Job | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isConnectedRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // WebSocket connection management
  useEffect(() => {
    const connectWebSocket = async () => {
      if (!isConnectedRef.current) {
        try {
          await apiClient.connectWebSocket();
          isConnectedRef.current = true;
        } catch (error) {
          console.error('Failed to connect WebSocket:', error);
        }
      }
    };

    connectWebSocket();

    // Cleanup on unmount
    return () => {
      if (currentJob) {
        apiClient.unsubscribeFromJob(currentJob.id);
      }
      apiClient.disconnectWebSocket();
      isConnectedRef.current = false;
    };
  }, [currentJob]);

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

    // Unsubscribe from previous job if any
    if (currentJob) {
      apiClient.unsubscribeFromJob(currentJob.id);
    }

    try {
      // Create prototype using API client
      const job = await apiClient.createPrototype(userMessage.content);
      
      setCurrentJob(job);
      
      // Add job started message
      const jobMessage: ChatMessage = {
        id: `job-${job.id}`,
        type: 'assistant',
        content: 'Starting prototype creation job...',
        timestamp: new Date(),
        status: 'sent'
      };
      setMessages(prev => [...prev, jobMessage]);
      
      // Subscribe to job updates
      apiClient.subscribeToJob(job.id);
      
      // Handle job progress updates
      const handleJobProgress = (message: JobProgressMessage) => {
        if (message.jobId !== job.id) return;
        
        const messageId = `${message.timestamp}-${message.type || 'progress'}`;
        const newMessage: ChatMessage = {
          id: messageId,
          type: message.error ? 'command-error' : 'assistant',
          content: message.output || '',
          timestamp: new Date(message.timestamp),
          status: 'sent'
        };
        
        setMessages(prev => {
          const exists = prev.find(msg => msg.id === messageId);
          if (exists) return prev;
          return [...prev, newMessage];
        });
      };
      
      // Handle job completion
      const handleJobComplete = (message: JobCompleteMessage) => {
        if (message.jobId !== job.id) return;
        
        const isSuccess = message.result.status === 'completed';
        const completionMessage: ChatMessage = {
          id: `complete-${job.id}`,
          type: isSuccess ? 'success' : 'error',
          content: isSuccess 
            ? '✅ Prototype created successfully!'
            : `❌ Creation failed: ${message.result.error || 'Unknown error'}`,
          timestamp: new Date(),
          status: 'sent'
        };
        
        setMessages(prev => [...prev, completionMessage]);
        setIsCreating(false);
        setCurrentJob(null);
        
        // Call completion callback if provided
        if (onPrototypeCreated && isSuccess) {
          // Extract prototype ID from job result - this would need to be in the job output
          const prototypeId = 'new-prototype'; // Simplified for now
          onPrototypeCreated(prototypeId);
        }
        
        // Clean up listeners
        apiClient.offJobProgress(handleJobProgress);
        apiClient.offJobComplete(handleJobComplete);
        apiClient.unsubscribeFromJob(job.id);
      };
      
      // Register event listeners
      apiClient.onJobProgress(handleJobProgress);
      apiClient.onJobComplete(handleJobComplete);
      
    } catch (error) {
      console.error('Error creating prototype:', error);
      
      let errorMessage = 'Error: Failed to start prototype creation.';
      if (error instanceof APIError) {
        errorMessage = `API Error: ${error.message}`;
      } else if (error instanceof NetworkError) {
        errorMessage = 'Network Error: Unable to connect to server.';
      }
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        type: 'error',
        content: errorMessage,
        timestamp: new Date(),
        status: 'error'
      }]);
      
      setIsCreating(false);
      setCurrentJob(null);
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
    if (currentJob) {
      apiClient.unsubscribeFromJob(currentJob.id);
      setCurrentJob(null);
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