/**
 * Timeline Message Bridge Service
 * 
 * Handles bidirectional communication between parent window and prototype iframe
 * for timeline navigation and state synchronization.
 */

import type { 
  TimelineMessage, 
  TimelineMessageType,
  TimelineMessagePayload 
} from '@/types/timeline';

export class TimelineMessageBridge {
  private iframe: HTMLIFrameElement | null = null;
  private messageListeners = new Map<TimelineMessageType, Set<(payload: TimelineMessagePayload) => void>>();
  private isListening = false;

  constructor() {
    this.handleMessage = this.handleMessage.bind(this);
  }

  /**
   * Initialize the bridge with an iframe reference
   */
  initialize(iframe: HTMLIFrameElement) {
    this.iframe = iframe;
    
    if (!this.isListening) {
      window.addEventListener('message', this.handleMessage);
      this.isListening = true;
    }
  }

  /**
   * Clean up event listeners
   */
  cleanup() {
    if (this.isListening) {
      window.removeEventListener('message', this.handleMessage);
      this.isListening = false;
    }
    this.messageListeners.clear();
    this.iframe = null;
  }

  /**
   * Send a message to the iframe
   */
  private sendToIframe(message: TimelineMessage) {
    if (!this.iframe?.contentWindow) {
      console.warn('Timeline bridge: No iframe content window available');
      return;
    }

    try {
      // Use same-origin policy since iframe is served from blob URL on same origin
      this.iframe.contentWindow.postMessage(message, window.location.origin);
    } catch (error) {
      console.error('Timeline bridge: Failed to send message to iframe:', error);
    }
  }

  /**
   * Handle incoming messages from iframe
   */
  private handleMessage(event: MessageEvent) {
    try {
      // Validate origin - only accept messages from same origin or blob URLs
      if (event.origin !== window.location.origin && !event.origin.startsWith('blob:')) {
        console.warn('Timeline bridge: Rejected message from untrusted origin:', event.origin);
        return;
      }

      // Basic message validation
      if (!event.data?.type?.startsWith?.('TIMELINE_')) {
        return;
      }

      const message = event.data as TimelineMessage;

      // Emit to registered listeners
      const listeners = this.messageListeners.get(message.type);
      if (listeners) {
        listeners.forEach(listener => {
          try {
            listener(message.payload);
          } catch (error) {
            console.error('Timeline bridge: Listener error:', error);
          }
        });
      }
    } catch (error) {
      console.error('Timeline bridge: Message handling error:', error);
    }
  }

  /**
   * Subscribe to messages of a specific type
   */
  on(messageType: TimelineMessageType, listener: (payload: TimelineMessagePayload) => void) {
    if (!this.messageListeners.has(messageType)) {
      this.messageListeners.set(messageType, new Set());
    }
    this.messageListeners.get(messageType)!.add(listener);

    // Return unsubscribe function
    return () => {
      const listeners = this.messageListeners.get(messageType);
      if (listeners) {
        listeners.delete(listener);
        if (listeners.size === 0) {
          this.messageListeners.delete(messageType);
        }
      }
    };
  }

  /**
   * Navigate to a specific moment
   */
  navigateToMoment(momentId: string, momentIndex?: number) {
    if (!this.isReady()) {
      console.warn('Timeline bridge: Cannot navigate - iframe not ready');
      return;
    }

    this.sendToIframe({
      type: 'TIMELINE_NAVIGATE_TO_MOMENT',
      payload: { momentId, momentIndex }
    });
  }

  /**
   * Request timeline data from iframe
   */
  requestTimelineData() {
    this.sendToIframe({
      type: 'TIMELINE_REQUEST_DATA',
      payload: {}
    });
  }

  /**
   * Check if iframe is ready for communication
   */
  isReady(): boolean {
    return this.iframe?.contentWindow != null;
  }

  /**
   * Wait for iframe to be ready
   */
  async waitForReady(timeoutMs: number = 5000): Promise<boolean> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const checkReady = () => {
        if (this.isReady()) {
          resolve(true);
          return;
        }
        
        if (Date.now() - startTime > timeoutMs) {
          resolve(false);
          return;
        }
        
        setTimeout(checkReady, 100);
      };
      
      checkReady();
    });
  }
}

/**
 * Singleton instance for the timeline message bridge
 */
export const timelineMessageBridge = new TimelineMessageBridge();