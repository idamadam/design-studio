'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AIFocusProvider, useAIFocus } from '../components/AIFocusProvider';
import { LoginForm } from '../components/LoginForm';
import { ChatSidebar, ChatMessage } from '../components/ChatSidebar';
import { useAIAnimation } from '../components/useAIAnimation';
import { RotateCcw } from 'lucide-react';

interface AIAttentionUIV1Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

function AIAttentionUIContent({ stateProps }: { stateProps?: any }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'ai',
      content: 'Hello! I\'m ready to help improve your UI. Try asking me to make something "more modern" and watch the magic happen!',
      timestamp: new Date()
    }
  ]);

  const { resetFocus } = useAIFocus();
  const { triggerAnimation, isAnimating } = useAIAnimation();

  // State override system
  useEffect(() => {
    if (stateProps?.showChat !== undefined) {
      // Chat visibility controlled by state props
    }
  }, [stateProps?.showChat]);

  // Auto-trigger animation based on state
  useEffect(() => {
    if (stateProps?.aiStatus === 'modifying' || stateProps?.message) {
      // Trigger specific AI state through animation system
      triggerAnimation((animMessage) => {
        setMessages(prev => [...prev, animMessage]);
      });
    }
  }, [stateProps?.aiStatus, stateProps?.message]);

  const handleSendMessage = (messageContent: string) => {
    // Add user message
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageContent,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);

    // Check if message contains "modern" keyword
    if (messageContent.toLowerCase().includes('modern')) {
      // Add AI response
      const aiResponse: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'ai',
        content: 'Got it! I\'ll modernize this UI for you. Let me analyze the current design and apply some contemporary patterns.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiResponse]);

      // Trigger the animation sequence
      setTimeout(() => {
        triggerAnimation((animMessage) => {
          setMessages(prev => [...prev, animMessage]);
        });
      }, 1000);
    } else {
      // Standard AI response
      setTimeout(() => {
        const aiResponse: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'ai',
          content: 'I\'m listening! Try asking me to make something "more modern" to see the UI transformation in action.',
          timestamp: new Date()
        };

        setMessages(prev => [...prev, aiResponse]);
      }, 500);
    }
  };

  const handleReset = () => {
    resetFocus('LoginForm');
    setMessages([
      {
        id: '1',
        role: 'ai',
        content: 'Hello! I\'m ready to help improve your UI. Try asking me to make something "more modern" and watch the magic happen!',
        timestamp: new Date()
      }
    ]);
  };

  return (
    <div className="h-full flex bg-gray-50">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            AI Attention UI
          </h1>
          <p className="text-gray-600 max-w-2xl">
            Watch how AI can provide visual feedback while modifying your UI. 
            The login form below will transform as the AI works on it.
          </p>
        </div>

        {/* Login Form */}
        <div className="mb-8">
          <LoginForm />
        </div>

        {/* Reset Button */}
        <Button 
          onClick={handleReset}
          variant="outline"
          className="flex items-center gap-2"
          disabled={isAnimating}
        >
          <RotateCcw className="w-4 h-4" />
          Reset Demo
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

export default function AIAttentionUI({ viewport, activeState, stateProps }: AIAttentionUIV1Props) {
  return (
    <AIFocusProvider>
      <AIAttentionUIContent stateProps={stateProps} />
    </AIFocusProvider>
  );
}