/**
 * Frontend API Client for Backend Communication
 * 
 * Type-safe client for communicating with the Design Studio backend.
 * Handles prototype metadata, job creation, and WebSocket integration.
 */

import {
  Prototype,
  Iteration,
  Job,
  CreateJobRequest,
  JobsListResponse,
  JobDetailResponse,
  CreateJobResponse,
  isErrorResponse,
  isSuccessResponse,
  JobCompleteMessage
} from './types';

// Import Checkpoint type from frontend types
import type { Checkpoint } from './types';

// Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001';

// Error classes
export class APIError extends Error {
  constructor(
    message: string,
    public status?: number,
    public details?: unknown
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export class NetworkError extends Error {
  constructor(message: string, public originalError?: Error) {
    super(message);
    this.name = 'NetworkError';
  }
}

// HTTP client wrapper with error handling
class HTTPClient {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      // Handle HTTP errors
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorBody = await response.json();
          if (errorBody.error) {
            errorMessage = errorBody.error;
          }
        } catch {
          // Ignore JSON parsing errors for error responses
        }
        throw new APIError(errorMessage, response.status);
      }

      // Parse JSON response
      const data = await response.json();
      
      // Validate response format
      if (isErrorResponse(data)) {
        throw new APIError(data.error, undefined, data.details);
      }
      
      if (isSuccessResponse(data)) {
        return data.data as T;
      }
      
      // Assume successful response if no explicit success/error format
      return data as T;
      
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      
      // Handle network errors
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        throw new NetworkError('Unable to connect to backend server', error);
      }
      
      throw new APIError(
        `Request failed: ${error instanceof Error ? error.message : String(error)}`,
        undefined,
        error
      );
    }
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

// WebSocket client for real-time job updates
export class JobWebSocketClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<(message: any) => void>>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private isConnecting = false;
  private isConnected = false;

  connect(): Promise<void> {
    if (this.isConnected || this.isConnecting) {
      return Promise.resolve();
    }

    this.isConnecting = true;
    
    return new Promise((resolve, reject) => {
      try {
        console.log(`Attempting WebSocket connection to: ${WS_BASE_URL}`);
        this.ws = new WebSocket(WS_BASE_URL);
        
        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.isConnecting = false;
          this.isConnected = true;
          resolve();
        };
        
        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            console.log('WebSocket received message:', message);
            this.handleMessage(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };
        
        this.ws.onclose = (event) => {
          console.log('WebSocket disconnected:', event.code, event.reason);
          this.isConnected = false;
          this.isConnecting = false;
          
          // Don't try to reconnect if this was a manual disconnect
          if (event.code !== 1000) {
            this.handleReconnect();
          }
        };
        
        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnecting = false;
          this.isConnected = false;
          reject(new Error('WebSocket connection failed'));
        };
        
      } catch (error) {
        this.isConnecting = false;
        reject(error);
      }
    });
  }

  private handleMessage(message: any): void {
    const { type } = message;
    console.log(`WebSocket handling message type: ${type}, listeners for type:`, this.listeners.get(type)?.size || 0);
    
    const listeners = this.listeners.get(type);
    
    if (listeners) {
      console.log(`Calling ${listeners.size} listeners for message type: ${type}`);
      listeners.forEach(listener => listener(message));
    } else {
      console.log(`No listeners found for message type: ${type}`);
      console.log('Available listener types:', Array.from(this.listeners.keys()));
    }
    
    // Also notify generic listeners
    const genericListeners = this.listeners.get('*');
    if (genericListeners) {
      console.log(`Calling ${genericListeners.size} generic listeners`);
      genericListeners.forEach(listener => listener(message));
    }
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      
      setTimeout(() => {
        // Reset connection state before attempting to reconnect
        this.isConnected = false;
        this.isConnecting = false;
        this.ws = null;
        
        this.connect().catch(error => {
          console.error('Reconnection failed:', error);
        });
      }, this.reconnectDelay * this.reconnectAttempts);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  on(messageType: string, listener: (message: any) => void): void {
    if (!this.listeners.has(messageType)) {
      this.listeners.set(messageType, new Set());
    }
    this.listeners.get(messageType)!.add(listener);
  }

  off(messageType: string, listener: (message: any) => void): void {
    const listeners = this.listeners.get(messageType);
    if (listeners) {
      listeners.delete(listener);
      if (listeners.size === 0) {
        this.listeners.delete(messageType);
      }
    }
  }

  send(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.error('WebSocket not connected');
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close(1000, 'Manual disconnect'); // Use normal closure code
      this.ws = null;
    }
    this.isConnected = false;
    this.isConnecting = false;
    this.reconnectAttempts = 0; // Reset reconnection attempts
    this.listeners.clear();
  }

  subscribeToJob(jobId: string): void {
    console.log(`WebSocket subscribing to job: ${jobId}, connected: ${this.isConnected}`);
    if (!this.isConnected) {
      console.error(`Cannot subscribe to job ${jobId}: WebSocket not connected`);
      return;
    }
    this.send({
      type: 'subscribe',
      jobId
    });
  }

  unsubscribeFromJob(jobId: string): void {
    this.send({
      type: 'unsubscribe',
      jobId
    });
  }
}

// Main API client class
export class DesignStudioAPIClient {
  private http = new HTTPClient();
  private wsClient = new JobWebSocketClient();
  private static instance: DesignStudioAPIClient | null = null;
  
  constructor() {
    // Prevent multiple instances
    if (DesignStudioAPIClient.instance) {
      return DesignStudioAPIClient.instance;
    }
    DesignStudioAPIClient.instance = this;
  }

  // Prototype operations
  async getPrototypes(): Promise<Prototype[]> {
    const prototypes = await this.http.get<Prototype[]>('/api/prototypes');
    
    // Fetch iterations for each prototype to get the count
    const prototypesWithIterations = await Promise.all(
      prototypes.map(async (p) => {
        try {
          const iterations = await this.http.get<Iteration[]>(`/api/prototypes/${p.id}/iterations`);
          return {
            ...p,
            iterations: iterations.map(iter => ({
              ...iter,
              createdAt: new Date(iter.createdAt as any).toISOString()
            })),
            createdAt: new Date(p.createdAt as any).toISOString(),
            updatedAt: new Date(p.updatedAt as any).toISOString()
          };
        } catch (error) {
          // If iterations fetch fails, just return prototype without iterations
          return {
            ...p,
            iterations: [],
            createdAt: new Date(p.createdAt as any).toISOString(),
            updatedAt: new Date(p.updatedAt as any).toISOString()
          };
        }
      })
    );
    
    return prototypesWithIterations;
  }

  async getPrototype(id: string): Promise<Prototype> {
    const prototype = await this.http.get<Prototype>(`/api/prototypes/${id}`);
    // Transform timestamp numbers to ISO strings
    return {
      ...prototype,
      createdAt: new Date(prototype.createdAt as any).toISOString(),
      updatedAt: new Date(prototype.updatedAt as any).toISOString()
    };
  }

  async deletePrototype(id: string): Promise<void> {
    await this.http.delete(`/api/prototypes/${id}`);
  }

  // Iteration operations
  async getIterations(prototypeId: string): Promise<Iteration[]> {
    const iterations = await this.http.get<Iteration[]>(`/api/prototypes/${prototypeId}/iterations`);
    // Transform timestamp numbers to ISO strings
    return iterations.map(iter => ({
      ...iter,
      createdAt: new Date(iter.createdAt as any).toISOString()
    }));
  }

  async getIteration(prototypeId: string, version: string): Promise<Iteration> {
    const iteration = await this.http.get<Iteration>(`/api/prototypes/${prototypeId}/iterations/${version}`);
    // Transform timestamp numbers to ISO strings
    return {
      ...iteration,
      createdAt: new Date(iteration.createdAt as any).toISOString()
    };
  }

  async deleteIteration(prototypeId: string, version: string): Promise<void> {
    await this.http.delete(`/api/prototypes/${prototypeId}/iterations/${version}`);
  }

  // Checkpoint operations
  async getCheckpoints(prototypeId: string): Promise<Checkpoint[]> {
    const response = await this.http.get<{ checkpoints: Checkpoint[] }>(`/api/prototypes/${prototypeId}/checkpoints`);
    return response.checkpoints.map(checkpoint => ({
      ...checkpoint,
      createdAt: new Date(checkpoint.createdAt as any)
    }));
  }

  async getCheckpointContent(prototypeId: string, checkpointFilename: string): Promise<string> {
    return this.http.get<string>(`/api/prototypes/${prototypeId}/checkpoints/${checkpointFilename}/content`);
  }

  async getCurrentContent(prototypeId: string): Promise<string> {
    return this.http.get<string>(`/api/prototypes/${prototypeId}/current/content`);
  }

  async restoreCheckpoint(prototypeId: string, checkpointFilename: string): Promise<void> {
    await this.http.post(`/api/prototypes/${prototypeId}/checkpoints/${checkpointFilename}/restore`);
  }

  // Job operations
  async getJobs(limit = 50, offset = 0): Promise<JobsListResponse> {
    return this.http.get<JobsListResponse>(`/api/jobs?limit=${limit}&offset=${offset}`);
  }

  async getJob(id: string): Promise<Job> {
    const response = await this.http.get<JobDetailResponse>(`/api/jobs/${id}`);
    return response.job;
  }

  async getActiveJobs(): Promise<Job[]> {
    return this.http.get<Job[]>('/api/jobs/active');
  }

  async getActiveJobForPrototype(prototypeId: string, version: string): Promise<Job | null> {
    const activeJobs = await this.getActiveJobs();
    const matchingJob = activeJobs.find(job => 
      job.prototypeId === prototypeId && 
      job.version === version &&
      (job.status === 'running' || job.status === 'pending')
    );
    return matchingJob || null;
  }

  async resumeJob(jobId: string): Promise<{ job: Job; isActive: boolean }> {
    const response = await this.http.post<{ job: Job; isActive: boolean; message: string }>(`/api/jobs/${jobId}/resume`);
    return { job: response.job, isActive: response.isActive };
  }

  async createJob(request: CreateJobRequest): Promise<Job> {
    const response = await this.http.post<CreateJobResponse>('/api/jobs', request);
    return response.job;
  }

  // Convenience methods for specific job types
  async createPrototype(idea: string): Promise<Job> {
    return this.createJob({
      type: 'prototype-create',
      params: { idea }
    });
  }

  async iteratePrototype(prototypeId: string, feedback: string, version: string, createIteration = false): Promise<Job> {
    return this.createJob({
      type: 'prototype-iterate',
      params: {
        prototypeId,
        feedback,
        version,
        createIteration
      }
    });
  }

  async modifyPrototype(prototypeId: string, changes: Record<string, unknown>, version: string = 'v1'): Promise<Job> {
    return this.createJob({
      type: 'prototype-modify',
      params: {
        prototypeId,
        changes,
        version
      }
    });
  }

  // WebSocket operations
  async connectWebSocket(): Promise<void> {
    return this.wsClient.connect();
  }

  disconnectWebSocket(): void {
    this.wsClient.disconnect();
  }

  onJobProgress(listener: (message: any) => void): void {
    // Listen for all job-related message types from backend
    this.wsClient.on('action', listener);
    this.wsClient.on('output', listener);
    this.wsClient.on('error', listener);
  }

  onJobComplete(listener: (message: any) => void): void {
    this.wsClient.on('complete', listener);
  }

  offJobProgress(listener: (message: any) => void): void {
    this.wsClient.off('action', listener);
    this.wsClient.off('output', listener);
    this.wsClient.off('error', listener);
  }

  offJobComplete(listener: (message: any) => void): void {
    this.wsClient.off('complete', listener);
  }

  subscribeToJob(jobId: string): void {
    this.wsClient.subscribeToJob(jobId);
  }

  unsubscribeFromJob(jobId: string): void {
    this.wsClient.unsubscribeFromJob(jobId);
  }

  // Stream job creation (alternative to WebSocket for some use cases)
  async createJobStream(request: CreateJobRequest): Promise<ReadableStream<any>> {
    const response = await fetch(`${API_BASE_URL}/api/jobs/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new APIError(`HTTP ${response.status}: ${response.statusText}`, response.status);
    }

    return response.body!;
  }
}

// Export singleton instance
export const apiClient = new DesignStudioAPIClient();

// Classes are already exported above, no need to re-export

// Utility function for handling API errors in components
export function handleAPIError(error: unknown): string {
  if (error instanceof APIError) {
    return error.message;
  }
  
  if (error instanceof NetworkError) {
    return 'Unable to connect to server. Please check your connection.';
  }
  
  return error instanceof Error ? error.message : 'An unexpected error occurred';
}