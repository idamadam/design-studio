"use client";

import React, { createContext, useContext, useEffect, useReducer, useCallback } from 'react';
import { webSocketManager, WebSocketMessage } from '@/lib/websocket-manager';
import { apiClient } from '@/lib/api-client';
import { Job, CreateJobRequest } from '@/lib/types';

export interface JobState {
  jobs: Map<string, Job>;
  activeJobs: Set<string>;
  subscribedJobs: Set<string>;
  isConnected: boolean;
  isConnecting: boolean;
}

export interface JobProgress {
  jobId: string;
  type: 'action' | 'output' | 'error';
  content: string;
  timestamp: Date;
  originalType?: 'stdout' | 'stderr' | 'assistant' | 'user';
}

export interface JobComplete {
  jobId: string;
  status: 'completed' | 'failed';
  error?: string;
  timestamp: Date;
}

type JobAction = 
  | { type: 'SET_CONNECTION_STATUS'; isConnected: boolean; isConnecting: boolean }
  | { type: 'ADD_JOB'; job: Job }
  | { type: 'UPDATE_JOB'; jobId: string; updates: Partial<Job> }
  | { type: 'REMOVE_JOB'; jobId: string }
  | { type: 'SET_ACTIVE'; jobId: string; active: boolean }
  | { type: 'SET_SUBSCRIBED'; jobId: string; subscribed: boolean }
  | { type: 'JOB_PROGRESS'; progress: JobProgress }
  | { type: 'JOB_COMPLETE'; completion: JobComplete };

const initialState: JobState = {
  jobs: new Map(),
  activeJobs: new Set(),
  subscribedJobs: new Set(),
  isConnected: false,
  isConnecting: false,
};

function jobReducer(state: JobState, action: JobAction): JobState {
  switch (action.type) {
    case 'SET_CONNECTION_STATUS':
      return {
        ...state,
        isConnected: action.isConnected,
        isConnecting: action.isConnecting,
      };

    case 'ADD_JOB': {
      const newJobs = new Map(state.jobs);
      newJobs.set(action.job.id, action.job);
      const newActiveJobs = new Set(state.activeJobs);
      if (action.job.status === 'running' || action.job.status === 'pending') {
        newActiveJobs.add(action.job.id);
      }
      return {
        ...state,
        jobs: newJobs,
        activeJobs: newActiveJobs,
      };
    }

    case 'UPDATE_JOB': {
      const job = state.jobs.get(action.jobId);
      if (!job) return state;
      
      const updatedJob = { ...job, ...action.updates };
      const newJobs = new Map(state.jobs);
      newJobs.set(action.jobId, updatedJob);
      
      const newActiveJobs = new Set(state.activeJobs);
      if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
        newActiveJobs.delete(action.jobId);
      } else if (updatedJob.status === 'running' || updatedJob.status === 'pending') {
        newActiveJobs.add(action.jobId);
      }
      
      return {
        ...state,
        jobs: newJobs,
        activeJobs: newActiveJobs,
      };
    }

    case 'REMOVE_JOB': {
      const newJobs = new Map(state.jobs);
      newJobs.delete(action.jobId);
      const newActiveJobs = new Set(state.activeJobs);
      newActiveJobs.delete(action.jobId);
      const newSubscribedJobs = new Set(state.subscribedJobs);
      newSubscribedJobs.delete(action.jobId);
      return {
        ...state,
        jobs: newJobs,
        activeJobs: newActiveJobs,
        subscribedJobs: newSubscribedJobs,
      };
    }

    case 'SET_ACTIVE': {
      const newActiveJobs = new Set(state.activeJobs);
      if (action.active) {
        newActiveJobs.add(action.jobId);
      } else {
        newActiveJobs.delete(action.jobId);
      }
      return {
        ...state,
        activeJobs: newActiveJobs,
      };
    }

    case 'SET_SUBSCRIBED': {
      const newSubscribedJobs = new Set(state.subscribedJobs);
      if (action.subscribed) {
        newSubscribedJobs.add(action.jobId);
      } else {
        newSubscribedJobs.delete(action.jobId);
      }
      return {
        ...state,
        subscribedJobs: newSubscribedJobs,
      };
    }

    default:
      return state;
  }
}

export interface JobContextValue {
  state: JobState;
  createJob: (type: CreateJobRequest['type'], params: CreateJobRequest['params']) => Promise<Job>;
  subscribeToJob: (jobId: string) => void;
  unsubscribeFromJob: (jobId: string) => void;
  getJob: (jobId: string) => Job | undefined;
  getActiveJobs: () => Job[];
  getActiveJobForPrototype: (prototypeId: string, version: string) => Job | null;
  refreshActiveJobs: () => Promise<void>;
  resumeJob: (jobId: string) => Promise<{ job: Job; isActive: boolean }>;
  onJobProgress: (callback: (progress: JobProgress) => void) => () => void;
  onJobComplete: (callback: (completion: JobComplete) => void) => () => void;
}

const JobContext = createContext<JobContextValue | null>(null);

export interface JobProviderProps {
  children: React.ReactNode;
}

export function JobProvider({ children }: JobProviderProps) {
  const [state, dispatch] = useReducer(jobReducer, initialState);

  // WebSocket connection management and initial active jobs fetch
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      if (!mounted) return;
      
      dispatch({ type: 'SET_CONNECTION_STATUS', isConnected: false, isConnecting: true });
      
      try {
        // Connect WebSocket
        await webSocketManager.connect();
        if (mounted) {
          dispatch({ type: 'SET_CONNECTION_STATUS', isConnected: true, isConnecting: false });
        }

        // Fetch existing active jobs and populate state
        try {
          const activeJobs = await apiClient.getActiveJobs();
          console.log(`JobProvider: Initial fetch found ${activeJobs.length} active jobs:`, activeJobs);
          if (mounted && activeJobs.length > 0) {
            activeJobs.forEach(job => {
              dispatch({ type: 'ADD_JOB', job });
            });
          }
        } catch (error) {
          console.error('JobProvider: Failed to fetch active jobs:', error);
        }
      } catch (error) {
        console.error('JobProvider: Failed to connect WebSocket:', error);
        if (mounted) {
          dispatch({ type: 'SET_CONNECTION_STATUS', isConnected: false, isConnecting: false });
        }
      }
    };

    initialize();

    // Set up WebSocket message listeners
    const handleJobProgress = (message: WebSocketMessage) => {
      if (message.type === 'action' || message.type === 'output' || message.type === 'error') {
        // Convert message.data to string, let MessageParser handle the parsing and filtering
        let content = '';
        if (typeof message.data === 'string') {
          content = message.data;
        } else if (message.data) {
          content = JSON.stringify(message.data);
        }
        
        const progress: JobProgress = {
          jobId: message.jobId!,
          type: message.type,
          content,
          timestamp: new Date(message.timestamp),
          originalType: message.type === 'error' ? 'stderr' : 'stdout'
        };
        
        dispatch({ type: 'JOB_PROGRESS', progress });
      }
    };

    const handleJobComplete = (message: WebSocketMessage) => {
      if (message.type === 'complete') {
        const completion: JobComplete = {
          jobId: message.jobId!,
          status: message.data?.status === 'completed' ? 'completed' : 'failed',
          error: message.data?.error,
          timestamp: new Date(message.timestamp)
        };
        
        dispatch({ type: 'JOB_COMPLETE', completion });
        dispatch({ type: 'UPDATE_JOB', jobId: message.jobId!, updates: { status: completion.status } });
      }
    };

    const handleConnectionStatus = (message: WebSocketMessage) => {
      if (message.type === 'client-connected') {
        console.log('JobProvider: Client connected to WebSocket server');
      }
    };

    // Register listeners
    webSocketManager.on('action', handleJobProgress);
    webSocketManager.on('output', handleJobProgress);
    webSocketManager.on('error', handleJobProgress);
    webSocketManager.on('complete', handleJobComplete);
    webSocketManager.on('client-connected', handleConnectionStatus);

    return () => {
      mounted = false;
      // Clean up listeners
      webSocketManager.off('action', handleJobProgress);
      webSocketManager.off('output', handleJobProgress);
      webSocketManager.off('error', handleJobProgress);
      webSocketManager.off('complete', handleJobComplete);
      webSocketManager.off('client-connected', handleConnectionStatus);
    };
  }, []);

  const createJob = useCallback(async (type: CreateJobRequest['type'], params: CreateJobRequest['params']): Promise<Job> => {
    const request: CreateJobRequest = { type, params };
    const job = await apiClient.createJob(request);
    
    dispatch({ type: 'ADD_JOB', job });
    
    // Auto-subscribe to the job we just created
    if (state.isConnected) {
      webSocketManager.subscribeToJob(job.id);
      dispatch({ type: 'SET_SUBSCRIBED', jobId: job.id, subscribed: true });
    }
    
    return job;
  }, [state.isConnected]);

  const subscribeToJob = useCallback((jobId: string) => {
    if (state.isConnected) {
      webSocketManager.subscribeToJob(jobId);
      dispatch({ type: 'SET_SUBSCRIBED', jobId, subscribed: true });
    } else {
      console.warn('JobProvider: Cannot subscribe to job - WebSocket not connected');
    }
  }, [state.isConnected]);

  const unsubscribeFromJob = useCallback((jobId: string) => {
    webSocketManager.unsubscribeFromJob(jobId);
    dispatch({ type: 'SET_SUBSCRIBED', jobId, subscribed: false });
  }, []);

  const getJob = useCallback((jobId: string) => {
    return state.jobs.get(jobId);
  }, [state.jobs]);

  const getActiveJobs = useCallback(() => {
    return Array.from(state.activeJobs).map(jobId => state.jobs.get(jobId)!).filter(Boolean);
  }, [state.activeJobs, state.jobs]);

  const getActiveJobForPrototype = useCallback((prototypeId: string, version: string) => {
    for (const jobId of state.activeJobs) {
      const job = state.jobs.get(jobId);
      if (job && job.prototypeId === prototypeId && job.version === version) {
        return job;
      }
    }
    return null;
  }, [state.activeJobs, state.jobs]);

  const refreshActiveJobs = useCallback(async () => {
    try {
      console.log('JobProvider: Refreshing active jobs from API');
      const activeJobs = await apiClient.getActiveJobs();
      console.log(`JobProvider: Refresh found ${activeJobs.length} active jobs:`, activeJobs);
      
      // Clear existing active jobs and reload from API
      activeJobs.forEach(job => {
        console.log(`JobProvider: Adding job ${job.id} to state:`, job);
        dispatch({ type: 'ADD_JOB', job });
      });
    } catch (error) {
      console.error('JobProvider: Failed to refresh active jobs:', error);
    }
  }, []);

  const resumeJob = useCallback(async (jobId: string) => {
    const result = await apiClient.resumeJob(jobId);
    
    // Update job in our state
    dispatch({ type: 'ADD_JOB', job: result.job });
    
    // Subscribe if the job is still active
    if (result.isActive && state.isConnected) {
      webSocketManager.subscribeToJob(jobId);
      dispatch({ type: 'SET_SUBSCRIBED', jobId, subscribed: true });
    }
    
    return result;
  }, [state.isConnected]);

  // Event subscription helpers
  const onJobProgress = useCallback((callback: (progress: JobProgress) => void) => {
    const listeners = new Set<(progress: JobProgress) => void>();
    listeners.add(callback);
    
    const handleProgress = (message: WebSocketMessage) => {
      if (message.type === 'action' || message.type === 'output' || message.type === 'error') {
        // Convert message.data to string, let MessageParser handle the parsing and filtering
        let content = '';
        if (typeof message.data === 'string') {
          content = message.data;
        } else if (message.data) {
          content = JSON.stringify(message.data);
        }
        
        const progress: JobProgress = {
          jobId: message.jobId!,
          type: message.type,
          content,
          timestamp: new Date(message.timestamp),
          originalType: message.type === 'error' ? 'stderr' : 'stdout'
        };
        
        listeners.forEach(listener => listener(progress));
      }
    };
    
    webSocketManager.on('action', handleProgress);
    webSocketManager.on('output', handleProgress);
    webSocketManager.on('error', handleProgress);
    
    return () => {
      webSocketManager.off('action', handleProgress);
      webSocketManager.off('output', handleProgress);
      webSocketManager.off('error', handleProgress);
    };
  }, []);

  const onJobComplete = useCallback((callback: (completion: JobComplete) => void) => {
    const listeners = new Set<(completion: JobComplete) => void>();
    listeners.add(callback);
    
    const handleComplete = (message: WebSocketMessage) => {
      if (message.type === 'complete') {
        const completion: JobComplete = {
          jobId: message.jobId!,
          status: message.data?.status === 'completed' ? 'completed' : 'failed',
          error: message.data?.error,
          timestamp: new Date(message.timestamp)
        };
        
        listeners.forEach(listener => listener(completion));
      }
    };
    
    webSocketManager.on('complete', handleComplete);
    
    return () => {
      webSocketManager.off('complete', handleComplete);
    };
  }, []);

  const contextValue: JobContextValue = {
    state,
    createJob,
    subscribeToJob,
    unsubscribeFromJob,
    getJob,
    getActiveJobs,
    getActiveJobForPrototype,
    refreshActiveJobs,
    resumeJob,
    onJobProgress,
    onJobComplete,
  };

  return (
    <JobContext.Provider value={contextValue}>
      {children}
    </JobContext.Provider>
  );
}

export function useJobContext() {
  const context = useContext(JobContext);
  if (!context) {
    throw new Error('useJobContext must be used within a JobProvider');
  }
  return context;
}