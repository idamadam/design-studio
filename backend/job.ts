import { spawn, ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { WebSocket } from 'ws';
import JobDatabase from './database';
import WebSocketManager from './websocket-manager';
import WorkspaceManager from './workspace-manager';
import { checkpointManager } from './checkpoint-manager';
import { ClaudeAction, WebSocketMessage } from './types';

export default class Job {
  public readonly id: string;
  public readonly command: string;
  public readonly jobType: string;
  public readonly prototypeId?: string;
  public readonly parameters?: any;
  private db: JobDatabase;
  private websocket: WebSocket | null;
  private wsManager?: WebSocketManager;
  private workspaceManager: WorkspaceManager;
  private process: ChildProcess | null = null;
  private actions: ClaudeAction[] = [];
  private workspaceDir?: string;
  private onComplete?: (jobId: string) => void;

  constructor(command: string, db: JobDatabase, websocket: WebSocket | null = null, jobType: string = 'general', prototypeId?: string, parameters?: any, wsManager?: WebSocketManager, onComplete?: (jobId: string) => void) {
    this.id = randomUUID();
    this.command = command;
    this.jobType = jobType;
    this.prototypeId = prototypeId;
    this.parameters = parameters;
    this.db = db;
    this.websocket = websocket;
    this.wsManager = wsManager;
    this.workspaceManager = new WorkspaceManager();
    this.onComplete = onComplete;
  }

  async start(): Promise<string> {
    // Save to database as running
    this.db.createJob(this.id, this.command, this.jobType, this.prototypeId, this.parameters);
    this.db.updateJobStatus(this.id, 'running');
    
    // Create checkpoint before job starts (if prototypeId exists)
    if (this.prototypeId) {
      try {
        await checkpointManager.createCheckpoint(this.prototypeId, this.id);
        console.log(`[Job ${this.id}] Created checkpoint for prototype ${this.prototypeId}`);
      } catch (error) {
        console.warn(`[Job ${this.id}] Failed to create checkpoint for prototype ${this.prototypeId}:`, error);
        // Continue with job execution even if checkpoint creation fails
      }
    }

    try {
      // Create and initialize workspace
      this.workspaceDir = await this.workspaceManager.createWorkspace(this.id);
      await this.workspaceManager.initializeWorkspace(this.workspaceDir);
      
      console.log(`[Job ${this.id}] Using workspace: ${this.workspaceDir}`);
      
      // Get working directory for isolated workspace
      const workingDirectory = this.workspaceManager.getWorkingDirectory(this.id);
      
      // Run claude with stream-json output
      this.process = spawn('claude', ['-p', this.command, '--verbose', '--output-format', 'stream-json', "--permission-mode", "acceptEdits", "--model", "sonnet"], {
        cwd: workingDirectory,
        stdio: ["inherit", "pipe", "pipe"],
        env: {
          ...process.env,
          NODE_OPTIONS: undefined, // Remove debugger options
          VSCODE_INSPECTOR_OPTIONS: undefined // Remove VS Code inspector options
        }
      });
    } catch (error) {
      console.error(`[Job ${this.id}] Failed to initialize workspace:`, error);
      this.db.updateJobStatus(this.id, 'failed');
      this.db.updateJobError(this.id, `Workspace initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }

    if (this.process.pid) {
      this.db.updateJobPid(this.id, this.process.pid);
    }

    let buffer = '';

    // Parse JSON objects from stdout stream
    this.process.stdout?.on('data', (data: Buffer) => {
      const chunk = data.toString();
      buffer += chunk;
      
      // Log stdout data
      console.log(`[Job ${this.id}] stdout:`, chunk.trim());
      
      // Try to parse complete JSON objects
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line in buffer
      
      for (const line of lines) {
        if (line.trim()) {
          try {
            const action: ClaudeAction = JSON.parse(line);
            this.actions.push(action);
            
            // Log parsed action
            console.log(`[Job ${this.id}] action:`, action.type, action.parameters ? Object.keys(action.parameters) : 'no parameters');
            
            // Send to websocket (always try to send via WebSocket manager)
            this.sendWebSocketMessage('action', action);
          } catch (e) {
            // Not valid JSON, treat as regular output
            console.log(`[Job ${this.id}] output:`, line);
            this.sendWebSocketMessage('output', line);
          }
        }
      }
    });

    this.process.stderr?.on('data', (data: Buffer) => {
      const chunk = data.toString();
      
      // Log stderr data
      console.error(`[Job ${this.id}] stderr:`, chunk.trim());
      
      this.sendWebSocketMessage('error', chunk);
    });

    this.process.on('close', async (code: number | null) => {
      console.log(`[Job ${this.id}] Process closed with code:`, code);
      
      if (!this.db.isOpen()) {
        return; // Database is closed, skip database updates
      }
      
      try {
        // Sync changes back if job completed successfully
        if (code === 0 && this.workspaceDir) {
          await this.workspaceManager.syncChangesBack(this.workspaceDir);
        }
        
        // Cleanup workspace
        await this.workspaceManager.cleanupWorkspace(this.id);
        
        if (code === 0) {
          console.log(`[Job ${this.id}] Completed successfully with ${this.actions.length} actions`);
          this.db.updateJobOutput(this.id, JSON.stringify(this.actions));
          this.db.updateJobStatus(this.id, 'completed');
          
          this.sendWebSocketMessage('complete', {
            status: 'completed',
            actions: this.actions
          });
        } else {
          console.error(`[Job ${this.id}] Failed with exit code:`, code);
          this.db.updateJobStatus(this.id, 'failed');
          this.db.updateJobError(this.id, `Process exited with code ${code}`);
          
          this.sendWebSocketMessage('complete', {
            status: 'failed'
          });
        }
        
        // Notify job manager that this job is complete (success or failure)
        if (this.onComplete) {
          this.onComplete(this.id);
        }
      } catch (error) {
        console.error(`[Job ${this.id}] Error during cleanup:`, error);
        // Don't fail the job due to cleanup errors
      }
    });

    return this.id;
  }

  async stop(): Promise<void> {
    if (this.process) {
      this.process.kill('SIGTERM');
      if (this.db.isOpen()) {
        // Only set to cancelled if the job isn't already completed/failed
        const currentJob = this.db.getJob(this.id);
        if (currentJob && currentJob.status === 'running') {
          this.db.updateJobStatus(this.id, 'cancelled');
        }
      }
      
      // Cleanup workspace when job is stopped
      try {
        await this.workspaceManager.cleanupWorkspace(this.id);
      } catch (error) {
        console.error(`[Job ${this.id}] Error during stop cleanup:`, error);
      }
    }
  }

  private sendWebSocketMessage(type: WebSocketMessage['type'], data: any): void {
    const message: WebSocketMessage = {
      type,
      jobId: this.id,
      data,
      timestamp: Date.now()
    };

    console.log(`[Job ${this.id}] Sending WebSocket message:`, { type, hasData: !!data, hasWsManager: !!this.wsManager, hasDirectWs: !!this.websocket });

    // Send via WebSocket manager (to all subscribers)
    if (this.wsManager) {
      console.log(`[Job ${this.id}] Broadcasting to job subscribers via wsManager`);
      this.wsManager.broadcastToJob(this.id, message);
    } else {
      console.log(`[Job ${this.id}] No wsManager available for broadcasting`);
    }
    
    // Also send directly to websocket if provided (backward compatibility)
    if (this.websocket?.readyState === WebSocket.OPEN) {
      console.log(`[Job ${this.id}] Sending direct to websocket`);
      this.websocket.send(JSON.stringify(message));
    } else {
      console.log(`[Job ${this.id}] No direct websocket connection or not open`);
    }
  }
}