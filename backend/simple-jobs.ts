import { WebSocket } from 'ws';
import JobDatabase from './database';
import Job from './job';
import WebSocketManager from './websocket-manager';
import { DatabaseJob } from './types';

export default class SimpleJobManager {
  private db: JobDatabase;
  public activeJobs: Map<string, Job> = new Map();
  private wsManager?: WebSocketManager;

  constructor(wsManager?: WebSocketManager) {
    this.db = new JobDatabase();
    this.wsManager = wsManager;
    this.cleanupOldJobs();
  }

  setWebSocketManager(wsManager: WebSocketManager): void {
    this.wsManager = wsManager;
  }

  private cleanupOldJobs(): void {
    // Mark any running jobs as failed on startup
    const runningJobs = this.db.getInterruptedJobs();
    runningJobs.forEach(job => {
      this.db.updateJobError(job.id, 'Server restarted');
    });
  }

  async createAndStartJob(command: string, websocket: WebSocket | null = null, jobType: string = 'general', prototypeId?: string, parameters?: any): Promise<string> {
    const job = new Job(command, this.db, websocket, jobType, prototypeId, parameters, this.wsManager, (completedJobId) => {
      // Remove completed/failed jobs from activeJobs to prevent cleanup race condition
      this.activeJobs.delete(completedJobId);
      console.log(`[JobManager] Removed completed job ${completedJobId} from active jobs`);
      
      // Register prototype in database if this was a successful prototype-create job
      if (jobType === 'prototype-create' && prototypeId) {
        const completedJob = this.db.getJob(completedJobId);
        if (completedJob && completedJob.status === 'completed') {
          try {
            const prototypeData = {
              id: prototypeId,
              title: parameters?.idea || 'New Prototype',
              description: `Prototype created from idea: ${parameters?.idea || 'No description'}`,
              tags: ['prototype', 'generated'],
              viewport: {
                responsive: true,
                targetPlatform: 'web' as const
              }
            };
            
            const dbPrototype = this.db.createPrototype(prototypeData);
            console.log(`[JobManager] Registered prototype ${dbPrototype.id} in database`);
            
            // Create the initial "current" iteration
            const iterationData = {
              prototypeId: prototypeId,
              version: 'current',
              title: 'Initial Implementation',
              description: `Initial prototype implementation for: ${parameters?.idea || 'New prototype'}`,
              notes: 'Automatically created from prototype-create job'
            };
            
            const dbIteration = this.db.createIteration(iterationData);
            console.log(`[JobManager] Created initial iteration ${dbIteration.id} for prototype ${prototypeId}`);
          } catch (error) {
            console.error(`[JobManager] Failed to register prototype ${prototypeId}:`, error);
          }
        }
      }
    });
    
    try {
      const jobId = await job.start();
      
      // Log job creation with metadata
      console.log(`[JobManager] Created job ${jobId}:`, {
        command: command.length > 100 ? command.substring(0, 100) + '...' : command,
        jobType,
        prototypeId,
        hasWebSocket: websocket !== null,
        hasParameters: parameters !== undefined
      });
      
      this.activeJobs.set(jobId, job);
      return jobId;
    } catch (error) {
      console.error(`[JobManager] Failed to start job:`, error);
      throw error;
    }
  }

  getJob(jobId: string): DatabaseJob | undefined {
    return this.db.getJob(jobId);
  }

  getJobs(limit: number = 50, offset: number = 0): DatabaseJob[] {
    return this.db.getJobs(limit, offset);
  }

  async stopJob(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId);
    if (job) {
      await job.stop();
      this.activeJobs.delete(jobId);
    }
  }

  isJobActive(jobId: string): boolean {
    return this.activeJobs.has(jobId);
  }

  getActiveJobs(): DatabaseJob[] {
    const activeJobIds = Array.from(this.activeJobs.keys());
    return activeJobIds.map(id => this.getJob(id)).filter(job => job !== undefined) as DatabaseJob[];
  }

  // Get jobs by type
  getJobsByType(jobType: string): DatabaseJob[] {
    return this.db.getJobsByType(jobType);
  }

  // Get jobs by prototype
  getJobsByPrototype(prototypeId: string): DatabaseJob[] {
    return this.db.getJobsByPrototype(prototypeId);
  }

  async cleanup(): Promise<void> {
    const stopPromises = [];
    for (const [, job] of this.activeJobs) {
      stopPromises.push(job.stop());
    }
    await Promise.all(stopPromises);
    this.activeJobs.clear();
    this.db.close();
  }
}