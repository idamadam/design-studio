'use client';

import React, { useEffect, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Brain, Eye, Palette, Code, CheckCircle2, Lightbulb, Zap, Target } from 'lucide-react';

interface WorkingMessage {
  id: string;
  type: 'thinking' | 'analyzing' | 'planning' | 'designing' | 'coding' | 'testing' | 'complete';
  content: string;
  timestamp: Date;
  isTyping?: boolean;
  metadata?: {
    duration?: string;
    progress?: number;
    details?: string[];
  };
}

interface WorkingChatInterfaceProps {
  isActive: boolean;
  messages: WorkingMessage[];
  setMessages: (messages: WorkingMessage[]) => void;
}

export function WorkingChatInterface({ isActive, messages, setMessages }: WorkingChatInterfaceProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const designWorkflow: Omit<WorkingMessage, 'id' | 'timestamp'>[] = [
    {
      type: 'thinking',
      content: 'Let me analyze this login form and understand what improvements we can make...',
      metadata: { duration: '2s' }
    },
    {
      type: 'analyzing',
      content: 'Examining current design patterns',
      metadata: { 
        duration: '3s',
        details: ['Typography hierarchy', 'Color contrast ratios', 'Spacing consistency', 'Interactive elements']
      }
    },
    {
      type: 'thinking',
      content: 'I notice several opportunities for improvement: the typography could be more sophisticated, the color palette needs refinement, and we can add subtle micro-interactions.',
      metadata: { duration: '1s' }
    },
    {
      type: 'planning',
      content: 'Creating design strategy',
      metadata: { 
        duration: '4s',
        details: ['Modern typography scale', 'Refined color system', 'Smooth animations', 'Enhanced accessibility']
      }
    },
    {
      type: 'designing',
      content: 'Applying modern design principles: switching to a sophisticated font hierarchy with improved contrast and readability...',
      metadata: { duration: '5s' }
    },
    {
      type: 'coding',
      content: 'Implementing design changes',
      metadata: { 
        duration: '6s',
        details: ['Updating CSS variables', 'Adding animation keyframes', 'Optimizing component structure', 'Enhancing hover states']
      }
    },
    {
      type: 'designing',
      content: 'Refining the color palette to use more contemporary tones with better visual hierarchy...',
      metadata: { duration: '4s' }
    },
    {
      type: 'coding',
      content: 'Adding micro-interactions and smooth transitions to enhance the user experience...',
      metadata: { duration: '5s' }
    },
    {
      type: 'testing',
      content: 'Validating design improvements',
      metadata: { 
        duration: '3s',
        details: ['Accessibility compliance', 'Cross-browser compatibility', 'Animation performance', 'Color contrast validation']
      }
    },
    {
      type: 'complete',
      content: 'Design transformation complete! The login form now features modern typography, refined colors, and smooth micro-interactions that enhance usability while maintaining a professional aesthetic.',
      metadata: { duration: '1s' }
    }
  ];

  useEffect(() => {
    if (!isActive) return;

    let timeoutId: NodeJS.Timeout;
    let currentIndex = 0;

    const addMessage = () => {
      if (currentIndex >= designWorkflow.length) return;

      const workflowItem = designWorkflow[currentIndex];
      const message: WorkingMessage = {
        id: `work-${Date.now()}-${currentIndex}`,
        timestamp: new Date(),
        ...workflowItem
      };

      // Add typing indicator first for certain message types
      if (['thinking', 'designing', 'coding'].includes(message.type)) {
        setMessages(prev => [...prev, { ...message, isTyping: true }]);

        // Remove typing indicator and add real message after delay
        setTimeout(() => {
          setMessages(prev => prev.map(msg => 
            msg.id === message.id ? { ...msg, isTyping: false } : msg
          ));
        }, 1200);
      } else {
        setMessages(prev => [...prev, message]);
      }

      currentIndex++;
      
      // Schedule next message
      const delay = message.type === 'thinking' ? 3500 : 
                   message.type === 'analyzing' ? 4500 :
                   message.type === 'planning' ? 5500 :
                   message.type === 'designing' ? 6500 :
                   message.type === 'coding' ? 7500 :
                   message.type === 'testing' ? 4500 : 2500;

      timeoutId = setTimeout(addMessage, delay);
    };

    // Start the sequence
    timeoutId = setTimeout(addMessage, 1000);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [isActive, setMessages]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  const getMessageIcon = (type: WorkingMessage['type']) => {
    switch (type) {
      case 'thinking': return <Brain className="w-4 h-4" />;
      case 'analyzing': return <Eye className="w-4 h-4" />;
      case 'planning': return <Target className="w-4 h-4" />;
      case 'designing': return <Palette className="w-4 h-4" />;
      case 'coding': return <Code className="w-4 h-4" />;
      case 'testing': return <Zap className="w-4 h-4" />;
      case 'complete': return <CheckCircle2 className="w-4 h-4" />;
    }
  };

  const getMessageColor = (type: WorkingMessage['type']) => {
    switch (type) {
      case 'thinking': return 'text-purple-600 bg-purple-50 border-purple-200';
      case 'analyzing': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'planning': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'designing': return 'text-pink-600 bg-pink-50 border-pink-200';
      case 'coding': return 'text-green-600 bg-green-50 border-green-200';
      case 'testing': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'complete': return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    }
  };

  return (
    <div className="w-[400px] h-full bg-white border-l border-slate-200 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-3 mb-2">
          <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-slate-300'}`} />
          <h3 className="font-semibold text-slate-900">AI Designer Process</h3>
        </div>
        <p className="text-sm text-slate-600">
          {isActive ? 'Working on design improvements...' : 'Ready to start design process'}
        </p>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-4">
          {messages.map((message) => (
            <div key={message.id} className="group">
              <div className={`p-4 rounded-xl border-2 transition-all duration-300 ${getMessageColor(message.type)}`}>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {getMessageIcon(message.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-medium capitalize">{message.type}</span>
                      {message.metadata?.duration && (
                        <span className="text-xs opacity-70">({message.metadata.duration})</span>
                      )}
                    </div>
                    
                    {message.isTyping ? (
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-sm opacity-70">thinking...</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm leading-relaxed mb-3">{message.content}</p>
                        
                        {message.metadata?.details && (
                          <div className="space-y-1">
                            {message.metadata.details.map((detail, index) => (
                              <div key={index} className="flex items-center gap-2 text-xs opacity-70">
                                <div className="w-1 h-1 bg-current rounded-full" />
                                <span>{detail}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          
          {messages.length === 0 && isActive && (
            <div className="text-center py-8">
              <Lightbulb className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm text-slate-500">Starting design analysis...</p>
            </div>
          )}
          
          {messages.length === 0 && !isActive && (
            <div className="text-center py-12">
              <Brain className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-2">AI Designer Ready</p>
              <p className="text-sm text-slate-400">Click "Start Design Process" to watch the AI work</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}