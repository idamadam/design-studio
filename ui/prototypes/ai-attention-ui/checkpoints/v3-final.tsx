'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { AIFocusProvider, useAIFocus } from '../components/AIFocusProvider';
import { ChatSidebar, ChatMessage } from '../components/ChatSidebar';
import { RotateCcw, Sparkles, Mail, Lock, User, Phone, FileText, Calendar } from 'lucide-react';

type FormState = 'drab' | 'step1' | 'step2' | 'step3' | 'step4' | 'enhanced';

interface ProgressiveFormProps {
  formState: FormState;
}

function ProgressiveForm({ formState }: ProgressiveFormProps) {
  const getFieldStyle = (step: number) => {
    const baseStyle = "transition-all duration-700 ease-out";
    
    if (formState === 'drab') {
      return `${baseStyle} bg-gray-100 border-gray-200 text-gray-600 placeholder:text-gray-400`;
    }
    
    const currentStep = {
      'step1': 1,
      'step2': 2, 
      'step3': 3,
      'step4': 4,
      'enhanced': 5
    }[formState] || 0;
    
    if (step <= currentStep) {
      return `${baseStyle} bg-white border-blue-200 text-slate-800 placeholder:text-slate-500 shadow-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100`;
    }
    
    return `${baseStyle} bg-gray-100 border-gray-200 text-gray-600 placeholder:text-gray-400`;
  };

  const getLabelStyle = (step: number) => {
    const baseStyle = "transition-all duration-700 ease-out text-sm font-medium";
    
    if (formState === 'drab') {
      return `${baseStyle} text-gray-500`;
    }
    
    const currentStep = {
      'step1': 1,
      'step2': 2,
      'step3': 3, 
      'step4': 4,
      'enhanced': 5
    }[formState] || 0;
    
    if (step <= currentStep) {
      return `${baseStyle} text-slate-700`;
    }
    
    return `${baseStyle} text-gray-500`;
  };

  const getButtonStyle = () => {
    const baseStyle = "w-full transition-all duration-700 ease-out";
    
    if (formState === 'drab') {
      return `${baseStyle} bg-gray-400 hover:bg-gray-500 text-white border-gray-400`;
    }
    
    if (formState === 'enhanced') {
      return `${baseStyle} bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white shadow-lg hover:shadow-xl`;
    }
    
    return `${baseStyle} bg-blue-600 hover:bg-blue-700 text-white shadow-md`;
  };

  const getIconStyle = (step: number) => {
    const baseStyle = "w-4 h-4 transition-all duration-700 ease-out";
    
    if (formState === 'drab') {
      return `${baseStyle} text-gray-400`;
    }
    
    const currentStep = {
      'step1': 1,
      'step2': 2,
      'step3': 3,
      'step4': 4, 
      'enhanced': 5
    }[formState] || 0;
    
    if (step <= currentStep) {
      return `${baseStyle} text-blue-600`;
    }
    
    return `${baseStyle} text-gray-400`;
  };

  const getContainerStyle = () => {
    const baseStyle = "w-full max-w-md mx-auto p-8 rounded-lg transition-all duration-700 ease-out";
    
    if (formState === 'drab') {
      return `${baseStyle} bg-gray-50 border border-gray-200`;
    }
    
    if (formState === 'enhanced') {
      return `${baseStyle} bg-white border border-slate-200 shadow-xl`;
    }
    
    return `${baseStyle} bg-white border border-slate-200 shadow-lg`;
  };

  return (
    <div className={getContainerStyle()}>
      <div className="text-center mb-8">
        <h2 className={`text-2xl font-bold mb-2 transition-all duration-700 ease-out ${
          formState === 'drab' ? 'text-gray-600' : 'text-slate-800'
        }`}>
          Sign Up for TechFlow
        </h2>
        <p className={`text-sm transition-all duration-700 ease-out ${
          formState === 'drab' ? 'text-gray-500' : 'text-slate-600'
        }`}>
          Start your free 14-day trial today
        </p>
      </div>

      <form className="space-y-6">
        {/* Step 1: Name Field */}
        <div className="space-y-2">
          <Label htmlFor="name" className={getLabelStyle(1)}>
            <div className="flex items-center gap-2">
              <User className={getIconStyle(1)} />
              Full Name
            </div>
          </Label>
          <Input
            id="name"
            placeholder="Enter your full name"
            className={getFieldStyle(1)}
          />
        </div>

        {/* Step 2: Email Field */}
        <div className="space-y-2">
          <Label htmlFor="email" className={getLabelStyle(2)}>
            <div className="flex items-center gap-2">
              <Mail className={getIconStyle(2)} />
              Email Address
            </div>
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="Enter your email"
            className={getFieldStyle(2)}
          />
        </div>

        {/* Step 3: Phone and Password */}
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-2">
            <Label htmlFor="phone" className={getLabelStyle(3)}>
              <div className="flex items-center gap-2">
                <Phone className={getIconStyle(3)} />
                Phone Number
              </div>
            </Label>
            <Input
              id="phone"
              placeholder="(555) 123-4567"
              className={getFieldStyle(3)}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="password" className={getLabelStyle(3)}>
              <div className="flex items-center gap-2">
                <Lock className={getIconStyle(3)} />
                Password
              </div>
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="Create a password"
              className={getFieldStyle(3)}
            />
          </div>
        </div>

        {/* Step 4: Additional Fields */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company" className={getLabelStyle(4)}>
              <div className="flex items-center gap-2">
                <FileText className={getIconStyle(4)} />
                Company (Optional)
              </div>
            </Label>
            <Input
              id="company"
              placeholder="Your company name"
              className={getFieldStyle(4)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company-size" className={getLabelStyle(4)}>
              <div className="flex items-center gap-2">
                <Calendar className={getIconStyle(4)} />
                Company Size
              </div>
            </Label>
            <Select>
              <SelectTrigger className={getFieldStyle(4)}>
                <SelectValue placeholder="Select company size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="startup">Startup (1-10 employees)</SelectItem>
                <SelectItem value="small">Small Business (11-50 employees)</SelectItem>
                <SelectItem value="medium">Medium Business (51-200 employees)</SelectItem>
                <SelectItem value="enterprise">Enterprise (200+ employees)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="terms" 
              className={`transition-all duration-700 ease-out ${
                formState === 'drab' ? 'border-gray-300' : 'border-blue-300'
              }`}
            />
            <Label 
              htmlFor="terms" 
              className={`text-sm transition-all duration-700 ease-out ${
                formState === 'drab' ? 'text-gray-500' : 'text-slate-600'
              }`}
            >
              I agree to the Terms of Service and Privacy Policy
            </Label>
          </div>
        </div>

        <Button type="submit" className={getButtonStyle()}>
          Start Free Trial
        </Button>
      </form>
    </div>
  );
}

function AIAttentionUIV3Content() {
  const [formState, setFormState] = useState<FormState>('drab');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'ai',
      content: 'Hello! I\'m your design assistant. Ask me to improve this signup form and watch as I enhance it step by step!',
      timestamp: new Date()
    }
  ]);

  const { resetFocus } = useAIFocus();

  const enhanceForm = async () => {
    const steps: FormState[] = ['step1', 'step2', 'step3', 'step4', 'enhanced'];
    const stepMessages = [
      'First, let me enhance the name field with proper styling and icons...',
      'Now adding visual improvements to the email field...',
      'Enhancing the phone and password fields with better design...',
      'Adding sophisticated styling to the additional fields...',
      'Finally, applying finishing touches with gradients and shadows!'
    ];

    for (let i = 0; i < steps.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setFormState(steps[i]);
      
      const message: ChatMessage = {
        id: `ai-step-${i}`,
        role: 'ai',
        content: stepMessages[i],
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, message]);
    }

    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const finalMessage: ChatMessage = {
      id: 'ai-complete',
      role: 'ai', 
      content: 'Perfect! I\'ve transformed the basic signup form into a modern, engaging interface for TechFlow. Notice how each field gained visual hierarchy, proper iconography, and contemporary styling!',
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, finalMessage]);
  };

  const handleSendMessage = (messageContent: string) => {
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageContent,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);

    if (messageContent.toLowerCase().includes('improve') || 
        messageContent.toLowerCase().includes('enhance') ||
        messageContent.toLowerCase().includes('modern') ||
        messageContent.toLowerCase().includes('better')) {
      
      const aiResponse: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'ai',
        content: 'Excellent! I\'ll enhance this signup form step by step, showing how progressive design improvements create a more engaging user experience.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiResponse]);

      setTimeout(() => {
        enhanceForm();
      }, 1200);
    } else {
      setTimeout(() => {
        const aiResponse: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'ai',
          content: 'I\'m here to help! Try asking me to "improve" or "enhance" the signup form to see progressive design enhancement in action.',
          timestamp: new Date()
        };

        setMessages(prev => [...prev, aiResponse]);
      }, 600);
    }
  };

  const handleReset = () => {
    setFormState('drab');
    resetFocus('ProgressiveForm');
    setMessages([
      {
        id: '1',
        role: 'ai', 
        content: 'Hello! I\'m your design assistant. Ask me to improve this signup form and watch as I enhance it step by step!',
        timestamp: new Date()
      }
    ]);
  };

  return (
    <div className="h-full flex bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative overflow-hidden">
        
        <div className="absolute inset-0 bg-gradient-to-br from-blue-100/20 via-transparent to-violet-100/20 pointer-events-none" />
        <div className="absolute top-20 right-20 w-96 h-96 bg-gradient-to-br from-blue-200/10 to-violet-200/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-gradient-to-br from-violet-200/10 to-pink-200/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 mb-8 text-center max-w-2xl">
          <div className="inline-flex items-center gap-3 mb-6 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full border border-slate-200/60 shadow-sm">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-slate-700">Progressive Form Enhancement</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-slate-900 via-blue-900 to-violet-900 bg-clip-text text-transparent mb-4 leading-tight tracking-tight">
            TechFlow Signup
            <br />
            <span className="text-3xl md:text-4xl font-semibold">Enhancement Demo</span>
          </h1>
          
          <p className="text-lg text-slate-600 leading-relaxed max-w-xl mx-auto font-light">
            Watch a basic signup form transform into an engaging interface through 
            progressive design enhancement and thoughtful visual hierarchy.
          </p>
        </div>

        <div className="mb-8 relative">
          <ProgressiveForm formState={formState} />
        </div>

        <Button 
          onClick={handleReset}
          variant="outline"
          className="group relative overflow-hidden bg-white/80 backdrop-blur-sm border-slate-200/60 hover:border-slate-300/80 hover:bg-white/90 transition-all duration-300 ease-out font-medium text-slate-700 px-6 py-2.5 rounded-xl shadow-sm hover:shadow-md"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-50/50 to-violet-50/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="relative flex items-center gap-2.5">
            <RotateCcw className="w-4 h-4 transition-transform duration-300 group-hover:rotate-180" />
            <span>Reset Demo</span>
          </div>
        </Button>
      </div>

      <ChatSidebar 
        messages={messages} 
        onSendMessage={handleSendMessage}
      />
    </div>
  );
}

export default function AIAttentionUIV3() {
  return (
    <AIFocusProvider>
      <AIAttentionUIV3Content />
    </AIFocusProvider>
  );
}