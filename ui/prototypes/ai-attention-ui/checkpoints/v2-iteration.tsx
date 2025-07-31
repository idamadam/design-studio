'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AIFocusProvider, useAIFocus } from '../components/AIFocusProvider';
import { ChatSidebar, ChatMessage } from '../components/ChatSidebar';
import { useAIAnimation } from '../components/useAIAnimation';
import { RotateCcw, Sparkles } from 'lucide-react';
import { ModernLoginForm } from '../components/ModernLoginForm';

interface AIAttentionUIV2Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

function AIAttentionUIContent({ stateProps }: { stateProps?: any }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'ai',
      content: 'Hello! I\'m your design assistant. Ask me to modernize the UI and watch as I apply contemporary design principles!',
      timestamp: new Date()
    }
  ]);

  const { resetFocus } = useAIFocus();
  const { triggerAnimation, isAnimating } = useAIAnimation();

  // State override system
  useEffect(() => {
    if (stateProps?.aiStatus !== undefined) {
      // AI status controlled by state props
    }
  }, [stateProps?.aiStatus]);

  // Auto-trigger workflow based on state
  useEffect(() => {
    if (stateProps?.showFullWorkflow === true) {
      // Automatically trigger the full modernization workflow
      const timer = setTimeout(() => {
        triggerAnimation((animMessage) => {
          setMessages(prev => [...prev, animMessage]);
        });
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [stateProps?.showFullWorkflow]);

  const handleSendMessage = (messageContent: string) => {
    // Add user message
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageContent,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);

    // Check if message contains modernization keywords
    if (messageContent.toLowerCase().includes('modern') || 
        messageContent.toLowerCase().includes('design') ||
        messageContent.toLowerCase().includes('improve')) {
      // Add AI response
      const aiResponse: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'ai',
        content: 'Perfect! I\'ll apply modern design principles including sophisticated typography, contemporary colors, and smooth micro-interactions.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiResponse]);

      // Trigger the modernization animation sequence
      setTimeout(() => {
        triggerAnimation((animMessage) => {
          setMessages(prev => [...prev, animMessage]);
        });
      }, 1200);
    } else {
      // Standard AI response
      setTimeout(() => {
        const aiResponse: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'ai',
          content: 'I\'m here to help! Try asking me to "modernize" or "improve the design" to see contemporary UX principles in action.',
          timestamp: new Date()
        };

        setMessages(prev => [...prev, aiResponse]);
      }, 600);
    }
  };

  const handleReset = () => {
    resetFocus('ModernLoginForm');
    setMessages([
      {
        id: '1',
        role: 'ai',
        content: 'Hello! I\'m your design assistant. Ask me to modernize the UI and watch as I apply contemporary design principles!',
        timestamp: new Date()
      }
    ]);
  };

  return (
    <div className="h-full flex bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative overflow-hidden">
        
        {/* Subtle background decoration */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-100/20 via-transparent to-violet-100/20 pointer-events-none" />
        <div className="absolute top-20 right-20 w-96 h-96 bg-gradient-to-br from-blue-200/10 to-violet-200/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-gradient-to-br from-violet-200/10 to-pink-200/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 mb-12 text-center max-w-2xl">
          <div className="inline-flex items-center gap-3 mb-6 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full border border-slate-200/60 shadow-sm">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-slate-700">Modern AI Attention UI</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-slate-900 via-blue-900 to-violet-900 bg-clip-text text-transparent mb-4 leading-tight tracking-tight">
            Experience Design
            <br />
            <span className="text-3xl md:text-4xl font-semibold">with AI Precision</span>
          </h1>
          
          <p className="text-lg text-slate-600 leading-relaxed max-w-xl mx-auto font-light">
            Watch sophisticated design principles come to life as AI transforms 
            your interface with modern typography, colors, and interactions.
          </p>
        </div>

        {/* Modern Login Form */}
        <div className="mb-10 relative">
          <ModernLoginForm />
        </div>

        {/* Reset Button */}
        <Button 
          onClick={handleReset}
          variant="outline"
          className="group relative overflow-hidden bg-white/80 backdrop-blur-sm border-slate-200/60 hover:border-slate-300/80 hover:bg-white/90 transition-all duration-300 ease-out font-medium text-slate-700 px-6 py-2.5 rounded-xl shadow-sm hover:shadow-md"
          disabled={isAnimating}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-50/50 to-violet-50/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="relative flex items-center gap-2.5">
            <RotateCcw className="w-4 h-4 transition-transform duration-300 group-hover:rotate-180" />
            <span>Reset Demo</span>
          </div>
        </Button>
      </div>

      {/* Chat Sidebar */}
      <ChatSidebar 
        messages={messages} 
        onSendMessage={handleSendMessage}
      />
    </div>
  );
}

export default function AIAttentionUIV2({ viewport, activeState, stateProps }: AIAttentionUIV2Props) {
  return (
    <AIFocusProvider>
      <AIAttentionUIContent stateProps={stateProps} />
    </AIFocusProvider>
  );
}