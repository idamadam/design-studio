'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Code, Palette, Zap } from 'lucide-react';

interface CreationPlaceholderProps {
  idea: string;
}

export default function CreationPlaceholder({ idea }: CreationPlaceholderProps) {
  const [currentStep, setCurrentStep] = useState(0);
  
  const steps = [
    { icon: Sparkles, label: 'Analyzing your idea', description: 'Understanding requirements' },
    { icon: Code, label: 'Generating component code', description: 'Creating React structure' },
    { icon: Palette, label: 'Applying modern design', description: 'Styling with Tailwind CSS' },
    { icon: Zap, label: 'Setting up environment', description: 'Preparing WebContainer' }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 2000);

    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="w-full h-full min-h-[600px] flex items-center justify-center p-8">
      <div className="max-w-md mx-auto text-center space-y-8">
        {/* Main Animation */}
        <div className="relative">
          <div className="w-32 h-32 mx-auto bg-gradient-to-br from-blue-50 to-blue-100 rounded-3xl flex items-center justify-center border border-blue-200">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center animate-pulse">
              <Code className="h-10 w-10 text-white" />
            </div>
          </div>
          
          {/* Floating icons */}
          <div className="absolute -top-2 -right-2 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '0.5s' }}>
            <Sparkles className="h-4 w-4 text-green-600" />
          </div>
          <div className="absolute -bottom-2 -left-2 w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '1s' }}>
            <Palette className="h-4 w-4 text-purple-600" />
          </div>
          <div className="absolute top-4 -left-4 w-6 h-6 bg-yellow-100 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '1.5s' }}>
            <Zap className="h-3 w-3 text-yellow-600" />
          </div>
        </div>

        {/* Title */}
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-neutral-900">Creating Your Prototype</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            {idea}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="space-y-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === currentStep;
            const isCompleted = index < currentStep;
            
            return (
              <div 
                key={index}
                className={`flex items-center space-x-3 p-3 rounded-xl transition-all duration-500 ${
                  isActive ? 'bg-blue-50 border border-blue-200' : 
                  isCompleted ? 'bg-green-50 border border-green-200' : 
                  'bg-neutral-50 border border-neutral-200'
                }`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isActive ? 'bg-blue-500 text-white animate-pulse' :
                  isCompleted ? 'bg-green-500 text-white' :
                  'bg-neutral-300 text-neutral-600'
                }`}>
                  {isCompleted ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>
                
                <div className="flex-1 text-left">
                  <p className={`text-sm font-medium transition-colors ${
                    isActive ? 'text-blue-900' : 
                    isCompleted ? 'text-green-900' : 
                    'text-neutral-700'
                  }`}>
                    {step.label}
                  </p>
                  <p className={`text-xs transition-colors ${
                    isActive ? 'text-blue-600' : 
                    isCompleted ? 'text-green-600' : 
                    'text-neutral-500'
                  }`}>
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom text */}
        <div className="text-xs text-neutral-500 space-y-1">
          <p>This usually takes 1-2 minutes</p>
          <p>Your prototype will appear here when ready</p>
        </div>
      </div>
    </div>
  );
}