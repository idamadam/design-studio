'use client';

import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTimeline } from '@/hooks/useTimeline';
import { cn } from '@/lib/utils';
import { SCENARIOS } from './timeline/TimelineMoments';

interface TimelineBarProps {
  className?: string;
}

export default function TimelineBar({ className }: TimelineBarProps) {
  const {
    moments,
    currentMoment,
    currentMomentIndex,
    currentScenario,
    goToMoment,
    nextMoment,
    prevMoment,
    changeScenario,
  } = useTimeline();

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return; // Don't interfere with text input
      }

      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          prevMoment();
          break;
        case 'ArrowRight':
          event.preventDefault();
          nextMoment();
          break;
        case 'Escape':
          // Could add escape functionality if needed
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevMoment, nextMoment]);

  const progressPercentage = ((currentMomentIndex + 1) / moments.length) * 100;

  return (
    <div className={cn(
      "bg-white border-t border-gray-200 shadow-sm px-4 py-3",
      className
    )}>
      {/* Main Timeline Row */}
      <div className="flex items-center gap-4">
        {/* Timeline Label */}
        <div className="text-sm font-medium text-gray-700 flex-shrink-0">
          Timeline
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={prevMoment}
            disabled={currentMomentIndex === 0}
            className="h-8 w-8 p-0 hover:bg-gray-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={nextMoment}
            disabled={currentMomentIndex === moments.length - 1}
            className="h-8 w-8 p-0 hover:bg-gray-100"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrubber Bar */}
        <div className="flex-1 relative">
          {/* Background Track */}
          <div className="h-2 bg-gray-200 rounded-full relative">
            {/* Progress Fill */}
            <div 
              className="h-full bg-blue-500 rounded-full transition-all duration-200"
              style={{ width: `${progressPercentage}%` }}
            />
            
            {/* Moment Dots */}
            {moments.map((moment, index) => (
              <button
                key={moment.id}
                onClick={() => goToMoment(index)}
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white transition-all duration-200 hover:scale-125",
                  index === currentMomentIndex 
                    ? "bg-blue-500 z-10" 
                    : index < currentMomentIndex 
                      ? "bg-blue-400" 
                      : "bg-gray-300 hover:bg-gray-400"
                )}
                style={{ 
                  left: `${(index / (moments.length - 1)) * 100}%`,
                  transform: 'translateX(-50%) translateY(-50%)'
                }}
                title={moment.title}
              />
            ))}
          </div>
        </div>

        {/* Progress Counter */}
        <div className="text-sm text-gray-500 flex-shrink-0 font-mono">
          {currentMomentIndex + 1}/{moments.length}
        </div>

        {/* Scenario Selector */}
        <button
          onClick={() => {
            const currentIndex = SCENARIOS.findIndex(s => s.id === currentScenario?.id);
            const nextIndex = (currentIndex + 1) % SCENARIOS.length;
            changeScenario(SCENARIOS[nextIndex]);
          }}
          className="text-sm text-blue-600 hover:text-blue-800 hover:underline flex-shrink-0"
        >
          {currentScenario?.name || 'Happy Path'}
        </button>
      </div>

      {/* Current State Display */}
      <div className="mt-2 text-center">
        <div className="text-sm font-medium text-gray-900">
          {currentMoment.title}
        </div>
        {currentMoment.description && (
          <div className="text-xs text-gray-500 mt-0.5 truncate max-w-md mx-auto">
            {currentMoment.description}
          </div>
        )}
      </div>
    </div>
  );
}