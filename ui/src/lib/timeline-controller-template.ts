/**
 * Timeline Controller Template
 * 
 * This template generates the timeline controller script that gets injected into prototypes.
 * It's cleaner to maintain as a separate template than inline in esm-transform.ts
 */

import type { TimelineData } from '@/types/timeline';

/**
 * Safely stringify timeline data with basic XSS prevention
 */
function safelyStringifyTimelineData(timelineData: TimelineData | null): string {
  if (!timelineData) return 'null';
  
  try {
    // Basic sanitization - remove scripts and functions
    const sanitized = JSON.stringify(timelineData, (_, value) => {
      if (typeof value === 'function' || typeof value === 'undefined') {
        return undefined;
      }
      if (typeof value === 'string') {
        return value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
      }
      return value;
    });
    
    return sanitized || 'null';
  } catch (error) {
    console.error('[Timeline] Failed to stringify timeline data:', error);
    return 'null';
  }
}

/**
 * Create the timeline controller script with injected data
 */
export function createTimelineControllerScript(timelineData: TimelineData | null): string {
  const safeTimelineData = safelyStringifyTimelineData(timelineData);
  
  return `
(function() {
  'use strict';

  const TIMELINE_DATA = ${safeTimelineData};
  
  class TimelineController {
    constructor() {
      this.timelineData = TIMELINE_DATA;
      this.currentMomentId = null;
      this.isInitialized = false;
      
      this.init();
    }

    async init() {
      try {
        this.setupMessageListener();
        this.setupEventListeners();
        this.reportReady();
        this.isInitialized = true;
        
        if (this.timelineData?.moments?.length > 0) {
          this.setCurrentMoment(this.timelineData.moments[0].id);
        }
        
        console.log('[Timeline] Initialized with', this.timelineData?.moments?.length || 0, 'moments');
      } catch (error) {
        console.warn('[Timeline] Failed to initialize:', error);
      }
    }

    setupMessageListener() {
      window.addEventListener('message', (event) => {
        if (!event.data?.type?.startsWith('TIMELINE_')) return;
        
        const { type, payload } = event.data;
        
        if (type === 'TIMELINE_NAVIGATE_TO_MOMENT' && payload.momentId) {
          this.navigateToMoment(payload.momentId);
        } else if (type === 'TIMELINE_REQUEST_DATA') {
          this.sendTimelineData();
        }
      });
    }

    setupEventListeners() {
      if (!this.timelineData?.moments) return;

      this.timelineData.moments.forEach(moment => {
        if (!moment.trigger?.selector) return;

        const elements = document.querySelectorAll(moment.trigger.selector);
        elements.forEach(element => {
          element.addEventListener(moment.trigger.type, () => {
            this.setCurrentMoment(moment.id);
          });
        });
      });
    }

    navigateToMoment(momentId) {
      const moment = this.findMoment(momentId);
      if (!moment) return;

      // Apply state changes via custom event with defensive merging
      const event = new CustomEvent('timeline-state-change', {
        detail: { 
          momentId, 
          state: moment.state || {},
          mergeStrategy: 'defensive' // Signal to component to merge safely
        }
      });
      window.dispatchEvent(event);

      this.setCurrentMoment(momentId);
    }

    setCurrentMoment(momentId) {
      this.currentMomentId = momentId;
      const moment = this.findMoment(momentId);
      const momentIndex = this.timelineData?.moments?.findIndex(m => m.id === momentId) || 0;
      
      this.sendMessage('TIMELINE_MOMENT_REACHED', {
        currentMoment: moment,
        momentIndex
      });
    }

    findMoment(momentId) {
      return this.timelineData?.moments?.find(m => m.id === momentId) || null;
    }

    sendTimelineData() {
      this.sendMessage('TIMELINE_DATA_RESPONSE', {
        moments: this.timelineData?.moments || [],
        currentMoment: this.findMoment(this.currentMomentId)
      });
    }

    reportReady() {
      this.sendMessage('TIMELINE_DATA_RESPONSE', {
        moments: this.timelineData?.moments || [],
        currentMoment: this.timelineData?.moments?.[0] || null
      });
    }

    sendMessage(type, payload) {
      try {
        window.parent.postMessage({ type, payload }, '*');
      } catch (error) {
        console.warn('[Timeline] Failed to send message:', error);
      }
    }
  }

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new TimelineController());
  } else {
    new TimelineController();
  }
})();
`;
}