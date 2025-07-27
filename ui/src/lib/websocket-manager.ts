/**
 * Centralized WebSocket Manager
 * 
 * Provides a singleton WebSocket connection for the entire application.
 * Handles connection management, reconnection logic, and message routing.
 */

const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001';

export interface WebSocketMessage {
  type: string;
  jobId?: string;
  clientId?: string;
  data?: any;
  timestamp: number;
}

type MessageListener = (message: WebSocketMessage) => void;

export class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<MessageListener>>();
  private connectionPromise: Promise<void> | null = null;
  private isConnected = false;
  private isConnecting = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private shouldReconnect = true;

  constructor() {
    // Enforce singleton pattern
    if (WebSocketManager.instance) {
      return WebSocketManager.instance;
    }
    WebSocketManager.instance = this;
  }

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  async connect(): Promise<void> {
    // Return existing connection promise if already connecting
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    if (this.isConnected) {
      return Promise.resolve();
    }

    this.connectionPromise = this.createConnection();
    return this.connectionPromise;
  }

  private createConnection(): Promise<void> {
    this.isConnecting = true;
    
    return new Promise((resolve, reject) => {
      try {
        console.log(`WebSocketManager: Connecting to ${WS_BASE_URL}`);
        this.ws = new WebSocket(WS_BASE_URL);
        
        this.ws.onopen = () => {
          console.log('WebSocketManager: Connected successfully');
          this.reconnectAttempts = 0;
          this.isConnecting = false;
          this.isConnected = true;
          this.connectionPromise = null;
          resolve();
        };
        
        this.ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            console.log('WebSocketManager: Received message:', message);
            this.handleMessage(message);
          } catch (error) {
            console.error('WebSocketManager: Failed to parse message:', error);
          }
        };
        
        this.ws.onclose = (event) => {
          console.log(`WebSocketManager: Disconnected (${event.code}): ${event.reason}`);
          this.isConnected = false;
          this.isConnecting = false;
          this.connectionPromise = null;
          
          // Don't reconnect on manual disconnect (code 1000)
          if (event.code !== 1000 && this.shouldReconnect) {
            this.handleReconnect();
          }
        };
        
        this.ws.onerror = (error) => {
          console.error('WebSocketManager: Connection error:', error);
          this.isConnecting = false;
          this.isConnected = false;
          this.connectionPromise = null;
          reject(new Error('WebSocket connection failed'));
        };
        
      } catch (error) {
        this.isConnecting = false;
        this.connectionPromise = null;
        reject(error);
      }
    });
  }

  private handleMessage(message: WebSocketMessage): void {
    const { type } = message;
    
    // Route to specific listeners for this message type
    const listeners = this.listeners.get(type);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(message);
        } catch (error) {
          console.error(`WebSocketManager: Listener error for type ${type}:`, error);
        }
      });
    }
    
    // Also notify generic listeners
    const genericListeners = this.listeners.get('*');
    if (genericListeners) {
      genericListeners.forEach(listener => {
        try {
          listener(message);
        } catch (error) {
          console.error('WebSocketManager: Generic listener error:', error);
        }
      });
    }
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts && this.shouldReconnect) {
      this.reconnectAttempts++;
      console.log(`WebSocketManager: Reconnecting (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      
      setTimeout(() => {
        if (this.shouldReconnect) {
          this.connect().catch(error => {
            console.error('WebSocketManager: Reconnection failed:', error);
          });
        }
      }, this.reconnectDelay * this.reconnectAttempts);
    } else {
      console.error('WebSocketManager: Max reconnection attempts reached or reconnection disabled');
    }
  }

  on(messageType: string, listener: MessageListener): void {
    if (!this.listeners.has(messageType)) {
      this.listeners.set(messageType, new Set());
    }
    this.listeners.get(messageType)!.add(listener);
    console.log(`WebSocketManager: Added listener for type: ${messageType}`);
  }

  off(messageType: string, listener: MessageListener): void {
    const listeners = this.listeners.get(messageType);
    if (listeners) {
      listeners.delete(listener);
      if (listeners.size === 0) {
        this.listeners.delete(messageType);
      }
      console.log(`WebSocketManager: Removed listener for type: ${messageType}`);
    }
  }

  send(message: Omit<WebSocketMessage, 'timestamp'>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const messageWithTimestamp: WebSocketMessage = {
        ...message,
        timestamp: Date.now()
      };
      this.ws.send(JSON.stringify(messageWithTimestamp));
      console.log('WebSocketManager: Sent message:', messageWithTimestamp);
    } else {
      console.error('WebSocketManager: Cannot send message - WebSocket not connected');
    }
  }

  subscribeToJob(jobId: string): void {
    console.log(`WebSocketManager: Subscribing to job: ${jobId}`);
    if (!this.isConnected) {
      console.error(`WebSocketManager: Cannot subscribe to job ${jobId} - not connected`);
      return;
    }
    this.send({
      type: 'subscribe',
      jobId
    });
  }

  unsubscribeFromJob(jobId: string): void {
    console.log(`WebSocketManager: Unsubscribing from job: ${jobId}`);
    this.send({
      type: 'unsubscribe',
      jobId
    });
  }

  disconnect(): void {
    console.log('WebSocketManager: Manual disconnect requested');
    this.shouldReconnect = false;
    this.reconnectAttempts = 0;
    
    if (this.ws) {
      this.ws.close(1000, 'Manual disconnect');
      this.ws = null;
    }
    
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
  }

  cleanup(): void {
    console.log('WebSocketManager: Cleaning up');
    this.disconnect();
    this.listeners.clear();
  }

  // Getters for status
  get connected(): boolean {
    return this.isConnected;
  }

  get connecting(): boolean {
    return this.isConnecting;
  }
}

// Export singleton instance
export const webSocketManager = WebSocketManager.getInstance();