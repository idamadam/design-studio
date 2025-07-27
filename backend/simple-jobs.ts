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