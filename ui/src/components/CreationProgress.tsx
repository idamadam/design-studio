'use client';

import React from 'react';
import { Button } from './ui/button';
import { Sparkles, CheckCircle, Clock, AlertCircle, ArrowRight } from 'lucide-react';
import MessageRenderer from './MessageRenderer';

interface CreationProgressProps {
  output: string;
  creating: boolean;
  onReset: () => void;
}

interface ProgressStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'completed' | 'error';
}

export default function CreationProgress({ output, creating, onReset }: CreationProgressProps) {
  // Parse the output to determine current progress
  const parseProgress = (output: string): ProgressStep[] => {
    const steps: ProgressStep[] = [
      { id: 'planning', label: 'Planning your prototype', status: 'pending' },
      { id: 'building', label: 'Building components', status: 'pending' },
      { id: 'testing', label: 'Testing functionality', status: 'pending' },
      { id: 'complete', label: 'Finalizing prototype', status: 'pending' }
    ];

    if (output.includes('✅ Prototype created successfully')) {
      steps.forEach(step => step.status = 'completed');
    } else if (output.includes('❌') || output.includes('ERROR:')) {
      const activeIndex = Math.min(2, Math.floor(output.split('\n').length / 3));
      steps.forEach((step, index) => {
        if (index < activeIndex) step.status = 'completed';
        else if (index === activeIndex) step.status = 'error';
      });
    } else if (creating) {
      const progressLines = output.split('\n').filter(line => line.trim().length > 0);
      const activeIndex = Math.min(3, Math.floor(progressLines.length / 2));
      
      steps.forEach((step, index) => {
        if (index < activeIndex) step.status = 'completed';
        else if (index === activeIndex) step.status = 'active';
      });
    }

    return steps;
  };

  const steps = parseProgress(output);
  const isError = output.includes('❌') || output.includes('ERROR:');
  const isComplete = output.includes('✅ Prototype created successfully');

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-neutral-200 bg-gradient-to-r from-blue-50 to-purple-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Sparkles className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-neutral-900">
                  {isComplete ? 'Prototype Ready!' : isError ? 'Something went wrong' : 'Creating Your Prototype'}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">
                  {isComplete 
                    ? 'Your prototype has been created successfully'
                    : isError 
                    ? 'We encountered an issue while creating your prototype'
                    : 'Claude is building your interactive prototype...'
                  }
                </p>
              </div>
            </div>
            {!creating && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onReset}
                className="text-neutral-600 hover:text-neutral-800"
              >
                Create Another
              </Button>
            )}
          </div>
        </div>

        {/* Progress Steps */}
        <div className="p-6">
          <div className="space-y-4 mb-6">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center space-x-4">
                <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  step.status === 'completed' 
                    ? 'bg-green-100 text-green-600' 
                    : step.status === 'active'
                    ? 'bg-blue-100 text-blue-600'
                    : step.status === 'error'
                    ? 'bg-red-100 text-red-600'
                    : 'bg-neutral-100 text-neutral-400'
                }`}>
                  {step.status === 'completed' ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : step.status === 'active' ? (
                    <Clock className="h-4 w-4 animate-pulse" />
                  ) : step.status === 'error' ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <span className="text-xs font-medium">{index + 1}</span>
                  )}
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-medium ${
                    step.status === 'active' ? 'text-blue-900' : 
                    step.status === 'completed' ? 'text-green-900' :
                    step.status === 'error' ? 'text-red-900' :
                    'text-neutral-500'
                  }`}>
                    {step.label}
                  </p>
                </div>
                {index < steps.length - 1 && (
                  <ArrowRight className={`h-4 w-4 ${
                    step.status === 'completed' ? 'text-green-300' : 'text-neutral-300'
                  }`} />
                )}
              </div>
            ))}
          </div>

          {/* Claude Messages */}
          <div className="bg-neutral-50 rounded-lg p-4">
            <div className="space-y-3">
              {output.split('\n').filter(line => line.trim().length > 0).map((line, index, array) => (
                <div 
                  key={index} 
                  className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <MessageRenderer rawMessage={line} isLastMessage={index === array.length - 1} isLastToolCall={false} />
                </div>
              ))}
              {creating && (
                <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg animate-in fade-in-0 duration-300">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  <span className="text-blue-700 text-sm">Claude is working on your request...</span>
                </div>
              )}
            </div>
          </div>

          {/* Error Recovery */}
          {isError && !creating && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-red-800">Need help?</h4>
                  <p className="text-xs text-red-600 mt-1">
                    Try simplifying your description or check the example ideas for inspiration.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onReset}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  Try Again
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}