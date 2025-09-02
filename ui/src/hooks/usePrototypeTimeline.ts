/**
 * Timeline Hook for Real Prototype Integration
 * 
 * This hook integrates with the TimelineMessageBridge to control actual prototypes
 * via iframe communication, replacing the mock useTimeline hook.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { timelineMessageBridge } from '@/lib/services/TimelineMessageBridge';
import type { TimelineMoment, TimelineMessagePayload } from '@/types/timeline';

export interface UsePrototypeTimelineOptions {
  prototypeIframe?: HTMLIFrameElement | null;
  enabled?: boolean;
}

export function usePrototypeTimeline({ 
  prototypeIframe, 
  enabled = true 
}: UsePrototypeTimelineOptions = {}) {
  const [moments, setMoments] = useState<TimelineMoment[]>([]);
  const [currentMomentIndex, setCurrentMomentIndex] = useState(0);
  const [currentMoment, setCurrentMoment] = useState<TimelineMoment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const initializationAttempted = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize the message bridge when iframe is available
  useEffect(() => {
    if (!enabled || !prototypeIframe) return;

    // Skip if already initialized for this iframe
    if (initializationAttempted.current) return;

    initializationAttempted.current = true;
    setIsLoading(true);

    async function initializeBridge() {
      try {
        console.log('Initializing timeline bridge with iframe:', prototypeIframe);
        
        // Initialize the bridge - we know iframe is not null due to guard above
        timelineMessageBridge.initialize(prototypeIframe!);
        
        // Wait for iframe to be ready
        const isReady = await timelineMessageBridge.waitForReady(10000);
        if (!isReady) {
          console.warn('Timeline bridge: Iframe not ready after timeout');
          setIsLoading(false);
          return;
        }

        console.log('Timeline bridge: Iframe is ready, requesting timeline data');
        setIsConnected(true);
        
        // Request timeline data from the iframe
        timelineMessageBridge.requestTimelineData();
        
        // Give it some time to respond, then stop loading if no data received
        timeoutRef.current = setTimeout(() => {
          // Check current state instead of closure variable to avoid stale closure
          setIsLoading(prevLoading => {
            if (prevLoading) {
              console.log('Timeline bridge: No timeline data received, prototype may not have timeline');
              return false;
            }
            return prevLoading;
          });
          timeoutRef.current = null;
        }, 2000);

      } catch (error) {
        console.error('Timeline bridge initialization failed:', error);
        setIsLoading(false);
      }
    }

    initializeBridge();

    return () => {
      // Clear timeout if still pending
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      // Reset for next initialization
      initializationAttempted.current = false;
    };
  }, [enabled, prototypeIframe]); // Removed moments.length to prevent re-initialization loops

  // Listen for timeline data from iframe
  useEffect(() => {
    if (!enabled) return;

    const unsubscribeData = timelineMessageBridge.on('TIMELINE_DATA_RESPONSE', (payload: TimelineMessagePayload) => {
      console.log('Timeline bridge: Received timeline data:', payload);
      
      if (payload.moments && Array.isArray(payload.moments)) {
        setMoments(payload.moments);
        setIsLoading(false);
        
        // Set initial current moment
        if (payload.currentMoment) {
          const currentIndex = payload.moments.findIndex(m => m.id === payload.currentMoment?.id);
          if (currentIndex !== -1) {
            setCurrentMomentIndex(currentIndex);
            setCurrentMoment(payload.currentMoment);
          }
        } else if (payload.moments.length > 0) {
          setCurrentMomentIndex(0);
          setCurrentMoment(payload.moments[0]);
        }
      } else {
        // No timeline data available
        setMoments([]);
        setCurrentMoment(null);
        setCurrentMomentIndex(0);
        setIsLoading(false);
      }
    });

    const unsubscribeMoment = timelineMessageBridge.on('TIMELINE_MOMENT_REACHED', (payload: TimelineMessagePayload) => {
      console.log('Timeline bridge: Moment reached:', payload);
      
      if (payload.currentMoment && typeof payload.momentIndex === 'number') {
        setCurrentMoment(payload.currentMoment);
        setCurrentMomentIndex(payload.momentIndex);
      }
    });

    return () => {
      unsubscribeData();
      unsubscribeMoment();
    };
  }, [enabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Clear timeout if still pending
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      // Clean up message bridge
      timelineMessageBridge.cleanup();
      // Reset state
      setMoments([]);
      setCurrentMoment(null);
      setCurrentMomentIndex(0);
      setIsLoading(false);
      setIsConnected(false);
      initializationAttempted.current = false;
    };
  }, []);

  // Navigation functions
  const goToMoment = useCallback((index: number) => {
    if (!enabled || index < 0 || index >= moments.length) return;
    
    const moment = moments[index];
    if (moment) {
      console.log('Timeline bridge: Navigating to moment by index:', index, moment);
      timelineMessageBridge.navigateToMoment(moment.id, index);
    }
  }, [enabled, moments]);

  const goToMomentById = useCallback((momentId: string) => {
    if (!enabled) return;
    
    const index = moments.findIndex(moment => moment.id === momentId);
    if (index !== -1) {
      console.log('Timeline bridge: Navigating to moment by ID:', momentId, index);
      timelineMessageBridge.navigateToMoment(momentId, index);
    }
  }, [enabled, moments]);

  const nextMoment = useCallback(() => {
    if (currentMomentIndex < moments.length - 1) {
      goToMoment(currentMomentIndex + 1);
    }
  }, [currentMomentIndex, moments.length, goToMoment]);

  const prevMoment = useCallback(() => {
    if (currentMomentIndex > 0) {
      goToMoment(currentMomentIndex - 1);
    }
  }, [currentMomentIndex, goToMoment]);

  return {
    // State
    moments,
    currentMoment,
    currentMomentIndex,
    isLoading,
    isConnected,
    hasTimeline: moments.length > 0,
    
    // Navigation
    goToMoment,
    goToMomentById,
    nextMoment,
    prevMoment,
  };
}