"use client";

import { useCallback, useEffect, useRef } from 'react';
import { useJobContext, JobProgress, JobComplete } from '@/contexts/JobContext';
import { Job, CreateJobRequest } from '@/lib/types';

export interface UseJobsReturn {
  // Connection status
  isConnected: boolean;
  isConnecting: boolean;
  
  // Job management
  createJob: (type: CreateJobRequest['type'], params: CreateJobRequest['params']) => Promise<Job>;
  subscribeToJob: (jobId: string) => void;
  unsubscribeFromJob: (jobId: string) => void;
  getJob: (jobId: string) => Job | undefined;
  getActiveJobs: () => Job[];
  getActiveJobForPrototype: (prototypeId: string, version: string) => Job | null;
  refreshActiveJobs: () => Promise<void>;
  resumeJob: (jobId: string) => Promise<{ job: Job; isActive: boolean }>;
  
  // State queries
  isJobActive: (jobId: string) => boolean;
  isJobSubscribed: (jobId: string) => boolean;
  
  // Event handlers
  onJobProgress: (jobId: string | null, callback: (progress: JobProgress) => void) => () => void;
  onJobComplete: (jobId: string | null, callback: (completion: JobComplete) => void) => () => void;
}

export interface UseJobsOptions {
  autoConnect?: boolean;
}

/**
 * Hook for interacting with the centralized job management system.
 * Provides a clean interface for components to create jobs, subscribe to updates,
 * and handle job lifecycle events.
 */
export function useJobs(options: UseJobsOptions = {}): UseJobsReturn {
  const { autoConnect = true } = options;
  const context = useJobContext();
  const { state, ...contextMethods } = context;

  // Job state queries
  const isJobActive = useCallback((jobId: string) => {
    return state.activeJobs.has(jobId);
  }, [state.activeJobs]);

  const isJobSubscribed = useCallback((jobId: string) => {
    return state.subscribedJobs.has(jobId);
  }, [state.subscribedJobs]);

  // Enhanced event handlers with optional job filtering
  const onJobProgress = useCallback((
    jobId: string | null,
    callback: (progress: JobProgress) => void
  ) => {
    return context.onJobProgress((progress) => {
      // If jobId is specified, only call callback for that job
      if (jobId === null || progress.jobId === jobId) {
        callback(progress);
      }
    });
  }, [context]);

  const onJobComplete = useCallback((
    jobId: string | null,
    callback: (completion: JobComplete) => void
  ) => {
    return context.onJobComplete((completion) => {
      // If jobId is specified, only call callback for that job
      if (jobId === null || completion.jobId === jobId) {
        callback(completion);
      }
    });
  }, [context]);

  return {
    // Connection status
    isConnected: state.isConnected,
    isConnecting: state.isConnecting,
    
    // Job management
    createJob: contextMethods.createJob,
    subscribeToJob: contextMethods.subscribeToJob,
    unsubscribeFromJob: contextMethods.unsubscribeFromJob,
    getJob: contextMethods.getJob,
    getActiveJobs: contextMethods.getActiveJobs,
    getActiveJobForPrototype: contextMethods.getActiveJobForPrototype,
    refreshActiveJobs: contextMethods.refreshActiveJobs,
    resumeJob: contextMethods.resumeJob,
    
    // State queries
    isJobActive,
    isJobSubscribed,
    
    // Event handlers
    onJobProgress,
    onJobComplete,
  };
}

/**
 * Hook for managing a specific job's lifecycle in a component.
 * Handles subscription/unsubscription automatically.
 */
export function useJob(jobId: string | null) {
  const jobs = useJobs();
  const jobIdRef = useRef<string | null>(null);

  // Auto-subscribe/unsubscribe when jobId changes
  useEffect(() => {
    // Unsubscribe from previous job
    if (jobIdRef.current && jobIdRef.current !== jobId) {
      jobs.unsubscribeFromJob(jobIdRef.current);
    }

    // Subscribe to new job
    if (jobId && jobId !== jobIdRef.current) {
      jobs.subscribeToJob(jobId);
    }

    jobIdRef.current = jobId;

    // Cleanup on unmount
    return () => {
      if (jobIdRef.current) {
        jobs.unsubscribeFromJob(jobIdRef.current);
      }
    };
  }, [jobId, jobs]);

  const job = jobId ? jobs.getJob(jobId) : undefined;
  const isActive = jobId ? jobs.isJobActive(jobId) : false;
  const isSubscribed = jobId ? jobs.isJobSubscribed(jobId) : false;

  return {
    job,
    isActive,
    isSubscribed,
    jobId,
  };
}

/**
 * Hook for creating prototype jobs with common patterns.
 */
export function usePrototypeJobs() {
  const jobs = useJobs();

  const createPrototype = useCallback(async (idea: string) => {
    return jobs.createJob('prototype-create', { idea });
  }, [jobs]);

  const iteratePrototype = useCallback(async (
    prototypeId: string,
    feedback: string,
    version: string,
    createIteration = false
  ) => {
    return jobs.createJob('prototype-iterate', {
      prototypeId,
      feedback,
      version,
      createIteration
    });
  }, [jobs]);

  const modifyPrototype = useCallback(async (
    prototypeId: string,
    changes: Record<string, unknown>,
    version: string = 'v1'
  ) => {
    return jobs.createJob('prototype-modify', {
      prototypeId,
      changes,
      version
    });
  }, [jobs]);

  return {
    createPrototype,
    iteratePrototype,
    modifyPrototype,
    ...jobs,
  };
}