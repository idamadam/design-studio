"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  MessageSquare, 
  Send, 
  Loader2, 
  Bot,
  User,
  GitBranch,
  Edit3
} from "lucide-react";
import { MessageParser, ParsedClaudeMessage } from "./MessageParser";
import { ResultMessageBubble } from "./ResultMessageBubble";
import { ToolMessageBlock } from "./ToolMessageBlock";
import { TodoMessageBubble } from "./TodoMessageBubble";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { apiClient, APIError, NetworkError } from "@/lib/api-client";
import { Job, JobProgressMessage, JobCompleteMessage } from "@/lib/types";

interface IterationFeedbackProps {
  conceptId: string;
  version: string;
  viewport?: 'mobile' | 'desktop' | 'large';
  onIterationComplete?: (suggestions: string[]) => void;
}

interface ChatMessage {
  id: string;
  type: 'user' | 'assistant' | 'command-output' | 'command-error';
  content: string;
  timestamp: Date;
  status?: 'sending' | 'sent' | 'error';
}

type DisplayMessage = ChatMessage | ParsedClaudeMessage;

export default function IterationFeedback({ 
  conceptId, 
  version, 
  viewport = 'desktop',
  onIterationComplete 
}: IterationFeedbackProps) {
  const [currentMessage, setCurrentMessage] = useState('');
  const [createIteration, setCreateIteration] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([
    {
      id: '1',
      type: 'assistant',
      content: "Hi! I'm Claude and I'm here to help you iterate on your prototype. Describe any changes you'd like to make and I'll help implement them.",
      timestamp: new Date(),
      status: 'sent'
    }
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentJob, setCurrentJob] = useState<Job | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentMessage.trim() || isSubmitting) {
      return;
    }

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: currentMessage.trim(),
      timestamp: new Date(),
      status: 'sent'
    };

    // Add user message
    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    setIsSubmitting(true);

    // Unsubscribe from previous job if any
    if (currentJob) {
      apiClient.unsubscribeFromJob(currentJob.id);
    }

    try {
      // Create job using API client
      const job = await apiClient.iteratePrototype(
        conceptId,
        userMessage.content,
        version,
        createIteration
      );
      
      setCurrentJob(job);
      
      // Add job started message
      const jobMessage: ChatMessage = {
        id: `job-${job.id}`,
        type: 'assistant',
        content: `Starting ${createIteration ? 'new iteration' : 'modification'} job...`,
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
        
        // Try to parse Claude Code output from job progress
        const content = message.output || '';
        const parsedMessage = MessageParser.parseClaudeOutput(
          content,
          'assistant'
        );
        
        if (parsedMessage) {
          parsedMessage.id = messageId;
          setMessages(prev => {
            const exists = prev.find(msg => msg.id === messageId);
            if (exists) return prev;
            return [...prev, parsedMessage];
          });
        } else if (content) {
          // Fallback to original message format
          const newMessage: ChatMessage = {
            id: messageId,
            type: message.error ? 'command-error' : 'assistant',
            content: content,
            timestamp: new Date(message.timestamp),
            status: 'sent'
          };
          
          setMessages(prev => {
            const exists = prev.find(msg => msg.id === messageId);
            if (exists) return prev;
            return [...prev, newMessage];
          });
        }
      };
      
      // Handle job completion
      const handleJobComplete = (message: JobCompleteMessage) => {
        if (message.jobId !== job.id) return;
        
        const isSuccess = message.result.status === 'completed';
        const completionMessage: ChatMessage = {
          id: `complete-${job.id}`,
          type: isSuccess ? 'assistant' : 'command-error',
          content: isSuccess 
            ? `✅ ${createIteration ? 'New iteration' : 'Modification'} completed successfully!`
            : `❌ Job failed: ${message.result.error || 'Unknown error'}`,
          timestamp: new Date(),
          status: 'sent'
        };
        
        setMessages(prev => [...prev, completionMessage]);
        setIsSubmitting(false);
        setCurrentJob(null);
        
        // Call completion callback if provided
        if (onIterationComplete && isSuccess) {
          onIterationComplete([message.result.output || 'Iteration completed']);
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
      console.error('Error creating job:', error);
      
      let errorMessage = 'Error: Failed to start iteration job.';
      if (error instanceof APIError) {
        errorMessage = `API Error: ${error.message}`;
      } else if (error instanceof NetworkError) {
        errorMessage = 'Network Error: Unable to connect to server.';
      }
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        type: 'command-error',
        content: errorMessage,
        timestamp: new Date(),
        status: 'error'
      }]);
      
      setIsSubmitting(false);
      setCurrentJob(null);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Group related messages together (tool use + results, assistant + follow-ups)
  const groupMessages = (messages: DisplayMessage[]) => {
    const groups: DisplayMessage[][] = [];
    let currentGroup: DisplayMessage[] = [];

    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      const prevMessage = i > 0 ? messages[i - 1] : null;
      const nextMessage = i < messages.length - 1 ? messages[i + 1] : null;

      // Start new group for user messages or significant gaps
      if (message.type === 'user' || 
          (prevMessage && Math.abs(message.timestamp.getTime() - prevMessage.timestamp.getTime()) > 30000)) {
        if (currentGroup.length > 0) {
          groups.push(currentGroup);
          currentGroup = [];
        }
      }

      currentGroup.push(message);

      // End group if this is the last message or next is a user message
      if (i === messages.length - 1 || 
          (nextMessage && nextMessage.type === 'user')) {
        groups.push(currentGroup);
        currentGroup = [];
      }
    }

    return groups;
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-neutral-200 bg-white">
        <div className="flex items-center space-x-2">
          <MessageSquare className="h-4 w-4 text-neutral-600" />
          <h3 className="text-sm font-medium text-neutral-900">Chat with Claude</h3>
          <Badge variant="outline" className="text-xs">
            {viewport}
          </Badge>
        </div>
        <p className="text-xs text-neutral-500 mt-1">
          Describe changes you&apos;d like to make to your prototype
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {groupMessages(messages).map((group, groupIndex) => (
          <div key={groupIndex} className={`space-y-2 ${group.length > 1 ? 'bg-neutral-50/50 p-3 rounded-lg border border-neutral-100' : ''}`}>
            {group.map((message) => {
          // Check if this is a parsed Claude message
          if ('type' in message && (message.type === 'claude-result' || message.type === 'claude-tool' || message.type === 'claude-assistant' || message.type === 'claude-todo')) {
            const parsedMessage = message as ParsedClaudeMessage;
            
            if (parsedMessage.type === 'claude-result') {
              return (
                <ResultMessageBubble 
                  key={parsedMessage.id}
                  message={parsedMessage}
                  formatTime={formatTime}
                />
              );
            }
            
            if (parsedMessage.type === 'claude-tool') {
              return (
                <ToolMessageBlock 
                  key={parsedMessage.id}
                  message={parsedMessage}
                  formatTime={formatTime}
                />
              );
            }
            
            if (parsedMessage.type === 'claude-todo') {
              return (
                <TodoMessageBubble 
                  key={parsedMessage.id}
                  message={parsedMessage}
                  formatTime={formatTime}
                />
              );
            }
            
            if (parsedMessage.type === 'claude-assistant') {
              // Render assistant messages with markdown support
              return (
                <div key={parsedMessage.id} className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center bg-purple-100">
                    <Bot className="h-3 w-3 text-purple-600" />
                  </div>
                  <div className="flex-1 min-w-0 max-w-[calc(100%-2rem)]">
                    <div className="p-3 rounded-lg text-sm bg-neutral-100 text-neutral-900">
                      <MarkdownRenderer variant="compact">
                        {parsedMessage.content}
                      </MarkdownRenderer>
                    </div>
                    <div className="text-xs text-neutral-500 mt-1">
                      {formatTime(parsedMessage.timestamp)}
                    </div>
                  </div>
                </div>
              );
            }
          }
          
          // Fallback to original message rendering for ChatMessage types
          const chatMessage = message as ChatMessage;
          return (
            <div
              key={chatMessage.id}
              className={`flex items-start space-x-3 ${
                chatMessage.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''
              }`}
            >
              <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
                chatMessage.type === 'user' 
                  ? 'bg-blue-100' 
                  : chatMessage.type === 'command-output' || chatMessage.type === 'command-error'
                  ? 'bg-gray-100'
                  : 'bg-purple-100'
              }`}>
                {chatMessage.type === 'user' ? (
                  <User className="h-3 w-3 text-blue-600" />
                ) : chatMessage.type === 'command-output' || chatMessage.type === 'command-error' ? (
                  <MessageSquare className="h-3 w-3 text-gray-600" />
                ) : (
                  <Bot className="h-3 w-3 text-purple-600" />
                )}
              </div>
              <div className={`flex-1 min-w-0 max-w-[calc(100%-2rem)] ${
                chatMessage.type === 'user' ? 'text-right' : ''
              }`}>
                <div className={`inline-block p-3 rounded-lg text-sm ${
                  chatMessage.type === 'user'
                    ? 'bg-blue-600 text-white'
                    : chatMessage.type === 'command-output'
                    ? 'bg-gray-900 text-green-400 font-mono border border-gray-700'
                    : chatMessage.type === 'command-error'
                    ? 'bg-red-900 text-red-200 font-mono border border-red-700'
                    : chatMessage.status === 'error'
                    ? 'bg-red-50 text-red-900 border border-red-200'
                    : 'bg-neutral-100 text-neutral-900'
                }`}>
                  {chatMessage.status === 'sending' ? (
                    <div className="flex items-center space-x-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Claude is thinking...</span>
                    </div>
                  ) : chatMessage.type === 'assistant' ? (
                    <MarkdownRenderer variant="compact">
                      {chatMessage.content}
                    </MarkdownRenderer>
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{chatMessage.content}</p>
                  )}
                </div>
                <div className={`text-xs text-neutral-500 mt-1 ${
                  chatMessage.type === 'user' ? 'text-right' : ''
                }`}>
                  {formatTime(chatMessage.timestamp)}
                </div>
              </div>
            </div>
          );
            })}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Mode Toggle */}
      <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-700">Mode:</span>
          <div className="flex items-center space-x-2">
            <Button
              variant={!createIteration ? "default" : "ghost"}
              size="sm"
              onClick={() => setCreateIteration(false)}
              className="h-6 text-xs px-2"
              disabled={isSubmitting}
            >
              <Edit3 className="h-3 w-3 mr-1" />
              Modify
            </Button>
            <Button
              variant={createIteration ? "default" : "ghost"}
              size="sm"
              onClick={() => setCreateIteration(true)}
              className="h-6 text-xs px-2"
              disabled={isSubmitting}
            >
              <GitBranch className="h-3 w-3 mr-1" />
              New Iteration
            </Button>
          </div>
        </div>
        <p className="text-xs text-neutral-500 mt-1">
          {createIteration 
            ? "Creates a new version with your changes" 
            : "Modifies the current prototype in place"
          }
        </p>
      </div>

      {/* Input */}
      <div className="p-4 bg-white">
        <form onSubmit={handleSubmit} className="flex space-x-2">
          <textarea
            value={currentMessage}
            onChange={(e) => setCurrentMessage(e.target.value)}
            placeholder={createIteration 
              ? "Describe changes for new iteration..." 
              : "Describe the changes you'd like to make..."
            }
            rows={3}
            className="flex-1 px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            disabled={isSubmitting}
          />
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting || !currentMessage.trim()}
            className="flex items-center space-x-1"
          >
            {isSubmitting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : createIteration ? (
              <GitBranch className="h-3 w-3" />
            ) : (
              <Send className="h-3 w-3" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}