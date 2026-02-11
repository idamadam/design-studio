'use client';

import { useEffect, useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePrototypeTimeline } from '@/hooks/usePrototypeTimeline';
import { cn } from '@/lib/utils';

interface TimelineBarProps {
  className?: string;
  prototypeIframe?: HTMLIFrameElement | null;
}

export default function TimelineBar({ className, prototypeIframe }: TimelineBarProps) {
  const {
    moments,
    currentMoment,
    currentMomentIndex,
    isLoading,
    hasTimeline,
    goToMoment,
    nextMoment,
    prevMoment,
  } = usePrototypeTimeline({ 
    prototypeIframe,
    enabled: !!prototypeIframe 
  });

  const [isMobile, setIsMobile] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [showDetails, setShowDetails] = useState(true);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Responsive behavior
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);
    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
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
        case ' ':
          event.preventDefault();
          // Space bar could toggle details panel
          setShowDetails(!showDetails);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevMoment, nextMoment, showDetails]);

  const progressPercentage = moments.length > 1 ? (currentMomentIndex / (moments.length - 1)) * 100 : 0;

  // Handle timeline click/drag
  const handleTimelineInteraction = (event: React.MouseEvent | React.TouchEvent) => {
    if (!timelineRef.current) return;

    const rect = timelineRef.current.getBoundingClientRect();
    const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX;
    const clickX = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (clickX / rect.width) * 100));
    const targetIndex = Math.round((percentage / 100) * (moments.length - 1));
    
    goToMoment(targetIndex);
  };

  const handleMouseMove = (event: React.MouseEvent) => {
    if (!timelineRef.current) return;

    const rect = timelineRef.current.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (mouseX / rect.width) * 100));
    const hoverIdx = Math.round((percentage / 100) * (moments.length - 1));
    
    setHoverIndex(hoverIdx);
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
  };

  // Touch handlers for swipe navigation
  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    setTouchStart(touch.clientX);
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (!touchStart) return;
    
    const touch = event.touches[0];
    const diff = touchStart - touch.clientX;
    
    // Prevent scrolling when swiping on timeline
    if (Math.abs(diff) > 10) {
      event.preventDefault();
    }
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (!touchStart) return;
    
    const touch = event.changedTouches[0];
    const diff = touchStart - touch.clientX;
    const minSwipeDistance = 50;
    
    if (Math.abs(diff) > minSwipeDistance) {
      if (diff > 0) {
        // Swipe left - next step
        nextMoment();
      } else {
        // Swipe right - previous step
        prevMoment();
      }
    }
    
    setTouchStart(null);
  };

  // Early return if no timeline is available
  if (!hasTimeline && !isLoading) {
    return null; // Don't render the timeline bar if prototype doesn't have timeline support
  }

  return (
    <div className={cn("bg-white border-t border-neutral-200 shadow-sm", className)}>
      {/* Compact Context Panel */}
      <div className={cn(
        "px-6 py-3 border-b border-neutral-200 transition-all duration-200",
        !showDetails && isMobile && "py-2"
      )}>
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            {isLoading ? (
              <div className="text-sm text-neutral-500 truncate">
                <span className="animate-pulse">Loading timeline...</span>
              </div>
            ) : currentMoment ? (
              (!isMobile || showDetails) ? (
                <div className="text-sm text-neutral-700 truncate">
                  <span className="font-medium">Step {currentMomentIndex + 1}: {currentMoment.title}</span>
                  <span className="text-neutral-500 ml-2">— {currentMoment.description}</span>
                </div>
              ) : (
                <div className="text-sm font-medium text-neutral-700 truncate">
                  Step {currentMomentIndex + 1}: {currentMoment.title}
                </div>
              )
            ) : (
              <div className="text-sm text-neutral-500 truncate">
                No timeline data available
              </div>
            )}
          </div>

          {isMobile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDetails(!showDetails)}
              className="ml-2 h-6 w-6 p-0 flex-shrink-0"
            >
              <Eye className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Timeline Controls */}
      <div 
        className="px-6 py-4"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex items-center gap-4">
          {/* Previous Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={prevMoment}
            disabled={isLoading || !hasTimeline || currentMomentIndex === 0}
            className={cn(
              "p-0 hover:bg-neutral-100 transition-colors duration-200",
              isMobile ? "h-10 w-10" : "h-9 w-9"
            )}
          >
            <ChevronLeft className={isMobile ? "h-5 w-5" : "h-4 w-4"} />
          </Button>

          {/* Timeline Scrubber */}
          <div className="flex-1 relative">
            <div 
              ref={timelineRef}
              className="h-2 bg-neutral-200 rounded-full relative cursor-pointer group hover:bg-neutral-300 transition-colors duration-200"
              onClick={handleTimelineInteraction}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              {/* Progress Fill */}
              <div 
                className="h-full bg-blue-500 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progressPercentage}%` }}
              />

              {/* Step Markers */}
              {!isMobile && moments.map((moment, index) => {
                const markerPosition = moments.length > 1 ? (index / (moments.length - 1)) * 100 : 0;
                const isCurrent = index === currentMomentIndex;
                const isPassed = index < currentMomentIndex;
                
                return (
                  <button
                    key={moment.id}
                    onClick={() => goToMoment(index)}
                    className={cn(
                      "absolute top-1/2 rounded-full transform -translate-x-1/2 -translate-y-1/2 transition-colors duration-200 cursor-pointer",
                      isCurrent && "w-3 h-3 bg-blue-500 border-2 border-white z-20",
                      isPassed && "w-2 h-2 bg-blue-400 border-2 border-white z-10 hover:bg-blue-500",
                      !isCurrent && !isPassed && "w-2 h-2 bg-neutral-300 border-2 border-white z-10 hover:bg-neutral-400"
                    )}
                    style={{ left: `${markerPosition}%` }}
                    title={`Step ${index + 1}: ${moment.title}`}
                  />
                );
              })}

              {/* Scrubber Handle */}
              <div 
                className={cn(
                  "absolute top-1/2 w-4 h-4 bg-blue-500 border-2 border-white rounded-full transform -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                )}
                style={{ left: `${progressPercentage}%` }}
              />

              {/* Hover Preview Tooltip */}
              {hoverIndex !== null && hoverIndex !== currentMomentIndex && !isMobile && (
                <div 
                  className="absolute bottom-4 transform -translate-x-1/2 z-10 pointer-events-none"
                  style={{ 
                    left: `${moments.length > 1 ? (hoverIndex / (moments.length - 1)) * 100 : 0}%` 
                  }}
                >
                  <div className="bg-neutral-900 text-white text-xs px-3 py-2 rounded-lg shadow-md whitespace-nowrap">
                    Step {hoverIndex + 1}: {moments[hoverIndex]?.title}
                  </div>
                  <div className="w-2 h-2 bg-neutral-900 transform rotate-45 mx-auto -mt-1" />
                </div>
              )}
            </div>
          </div>

          {/* Next Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={nextMoment}
            disabled={isLoading || !hasTimeline || currentMomentIndex === moments.length - 1}
            className={cn(
              "p-0 hover:bg-neutral-100 transition-colors duration-200",
              isMobile ? "h-10 w-10" : "h-9 w-9"
            )}
          >
            <ChevronRight className={isMobile ? "h-5 w-5" : "h-4 w-4"} />
          </Button>

          {/* Step Counter */}
          <div className="text-xs text-neutral-500 font-mono flex-shrink-0 px-2 py-1 bg-neutral-100 rounded-md">
            {currentMomentIndex + 1}/{moments.length}
          </div>
        </div>
      </div>
    </div>
  );
}