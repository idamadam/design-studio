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

  createAndStartJob(command: string, websocket: WebSocket | null = null, jobType: string = 'general', prototypeId?: string, version?: string, parameters?: any): string {
    const job = new Job(command, this.db, websocket, jobType, prototypeId, version, parameters, this.wsManager);
    const jobId = job.start();
    
    // Log job creation with metadata
    console.log(`[JobManager] Created job ${jobId}:`, {
      command: command.length > 100 ? command.substring(0, 100) + '...' : command,
      jobType,
      prototypeId,
      version,
      hasWebSocket: websocket !== null,
      hasParameters: parameters !== undefined
    });
    
    this.activeJobs.set(jobId, job);
    return jobId;
  }

  getJob(jobId: string): DatabaseJob | undefined {
    return this.db.getJob(jobId);
  }

  getJobs(limit: number = 50, offset: number = 0): DatabaseJob[] {
    return this.db.getJobs(limit, offset);
  }

  stopJob(jobId: string): void {
    const job = this.activeJobs.get(jobId);
    if (job) {
      job.stop();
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

  cleanup(): void {
    for (const [, job] of this.activeJobs) {
      job.stop();
    }
    this.activeJobs.clear();
    this.db.close();
  }
}