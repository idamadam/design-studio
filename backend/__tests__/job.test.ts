import { ChildProcess } from 'child_process';
import { WebSocket } from 'ws';
import Job from '../job';
import JobDatabase from '../database';
import { ClaudeAction } from '../types';

// Mock child_process spawn before importing the Job class
jest.mock('child_process', () => ({
  spawn: jest.fn()
}));

// Mock checkpoint manager
jest.mock('../checkpoint-manager', () => ({
  checkpointManager: {
    createCheckpoint: jest.fn().mockResolvedValue('2025-01-27-10-30-00.tsx')
  }
}));

// Mock workspace manager
jest.mock('../workspace-manager', () => {
  return jest.fn().mockImplementation(() => ({
    createWorkspace: jest.fn().mockResolvedValue('/tmp/job-test'),
    initializeWorkspace: jest.fn().mockResolvedValue(undefined),
    getWorkingDirectory: jest.fn().mockReturnValue('/tmp/job-test'),
    syncChangesBack: jest.fn().mockResolvedValue(undefined),
    cleanupWorkspace: jest.fn().mockResolvedValue(undefined)
  }));
});

import { spawn } from 'child_process';
const mockSpawn = spawn as jest.MockedFunction<typeof spawn>;

import { checkpointManager } from '../checkpoint-manager';
const mockCheckpointManager = checkpointManager as jest.Mocked<typeof checkpointManager>;

// Mock database interface
interface MockDatabase {
  createJob: jest.MockedFunction<JobDatabase['createJob']>;
  updateJobStatus: jest.MockedFunction<JobDatabase['updateJobStatus']>;
  updateJobPid: jest.MockedFunction<JobDatabase['updateJobPid']>;
  updateJobOutput: jest.MockedFunction<JobDatabase['updateJobOutput']>;
  updateJobError: jest.MockedFunction<JobDatabase['updateJobError']>;
  isOpen: jest.MockedFunction<JobDatabase['isOpen']>;
}

// Mock database
const mockDb: MockDatabase = {
  createJob: jest.fn().mockReturnValue({
    id: 'test-job',
    status: 'pending',
    request: 'test command',
    job_type: 'general',
    prototype_id: null,
    version: null,
    parameters: null,
    output: null,
    error: null,
    process_pid: null,
    created_at: Date.now(),
    updated_at: Date.now()
  }),
  updateJobStatus: jest.fn(),
  updateJobPid: jest.fn(),
  updateJobOutput: jest.fn(),
  updateJobError: jest.fn(),
  isOpen: jest.fn().mockReturnValue(true)
};

// Mock WebSocket interface
interface MockWebSocket {
  readyState: number;
  send: jest.MockedFunction<WebSocket['send']>;
}

// Mock WebSocket
const mockWebSocket: MockWebSocket = {
  readyState: 1,
  send: jest.fn()
};

// Mock process interface
interface MockProcess {
  pid: number;
  stdout: { on: jest.MockedFunction<any> };
  stderr: { on: jest.MockedFunction<any> };
  on: jest.MockedFunction<any>;
  kill: jest.MockedFunction<any>;
}

describe('Job', () => {
  let mockProcess: MockProcess;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock process with event emitter behavior
    mockProcess = {
      pid: 12345,
      stdout: { on: jest.fn() },
      stderr: { on: jest.fn() },
      on: jest.fn(),
      kill: jest.fn()
    };
    
    mockSpawn.mockReturnValue(mockProcess as unknown as ChildProcess);
  });

  describe('constructor', () => {
    it('should create job with required properties', () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      
      expect(job.command).toBe('test command');
      expect(job.jobType).toBe('general');
      expect(job.prototypeId).toBeUndefined();
      expect(job.parameters).toBeUndefined();
      expect((job as any).db).toBe(mockDb);
      expect((job as any).websocket).toBe(null);
      expect(job.id).toBeDefined();
      expect((job as any).actions).toEqual([]);
    });

    it('should accept websocket parameter', () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase, mockWebSocket as unknown as WebSocket);
      
      expect((job as any).websocket).toBe(mockWebSocket);
    });

    it('should accept job metadata parameters', () => {
      const job = new Job(
        'test command', 
        mockDb as unknown as JobDatabase, 
        null, 
        'prototype-create', 
        'test-proto', 
        { idea: 'test idea' }
      );
      
      expect(job.jobType).toBe('prototype-create');
      expect(job.prototypeId).toBe('test-proto');
      expect(job.parameters).toEqual({ idea: 'test idea' });
    });
  });

  describe('start', () => {
    it('should create and start a job successfully', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      
      const jobId: string = await job.start();
      
      expect(jobId).toBe(job.id);
      expect(mockDb.createJob).toHaveBeenCalledWith(job.id, 'test command', 'general', undefined, undefined);
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'running');
      expect(mockSpawn).toHaveBeenCalledWith('claude', [
        '-p', 'test command',
        '--verbose',
        '--output-format', 'stream-json',
        '--permission-mode', 'acceptEdits'
      ], expect.objectContaining({
        stdio: ["inherit", "pipe", "pipe"]
      }));
      expect(mockDb.updateJobPid).toHaveBeenCalledWith(job.id, 12345);
    });

    it('should create checkpoint when job has prototypeId', async () => {
      const job = new Job(
        'test command', 
        mockDb as unknown as JobDatabase, 
        null, 
        'prototype-iterate', 
        'test-proto',
        { feedback: 'test feedback' }
      );
      
      await job.start();
      
      expect(mockCheckpointManager.createCheckpoint).toHaveBeenCalledWith('test-proto', job.id);
    });

    it('should not create checkpoint when job has no prototypeId', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      
      await job.start();
      
      expect(mockCheckpointManager.createCheckpoint).not.toHaveBeenCalled();
    });

    it('should set up process event handlers', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      await job.start();
      
      expect(mockProcess.stdout.on).toHaveBeenCalledWith('data', expect.any(Function));
      expect(mockProcess.stderr.on).toHaveBeenCalledWith('data', expect.any(Function));
      expect(mockProcess.on).toHaveBeenCalledWith('close', expect.any(Function));
    });
  });

  describe('stdout processing', () => {
    it('should parse JSON actions from stdout', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase, mockWebSocket as unknown as WebSocket);
      await job.start();
      
      // Get the stdout data handler
      const stdoutHandler = mockProcess.stdout.on.mock.calls.find(
        (call: any[]) => call[0] === 'data'
      )![1];
      
      // Simulate JSON output
      const jsonAction: ClaudeAction = { type: 'tool_use', name: 'edit', content: 'test' };
      stdoutHandler(Buffer.from(JSON.stringify(jsonAction) + '\n'));
      
      expect((job as any).actions).toContainEqual(jsonAction);
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"type":"action"'));
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"data":{"type":"tool_use","name":"edit","content":"test"}'));
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"timestamp":'));
    });

    it('should handle non-JSON output', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase, mockWebSocket as unknown as WebSocket);
      await job.start();
      
      const stdoutHandler = mockProcess.stdout.on.mock.calls.find(
        (call: any[]) => call[0] === 'data'
      )![1];
      
      stdoutHandler(Buffer.from('regular text output\n'));
      
      expect((job as any).actions).toHaveLength(0);
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"type":"output"'));
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"data":"regular text output"'));
      expect(mockWebSocket.send).toHaveBeenCalledWith(expect.stringContaining('"timestamp":'));
    });
  });

  describe('process completion', () => {
    it('should handle successful completion', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase, mockWebSocket as unknown as WebSocket);
      await job.start();
      
      // Add some actions
      (job as any).actions.push({ action: 'test' });
      
      // Get the close handler
      const closeHandler = mockProcess.on.mock.calls.find(
        (call: any[]) => call[0] === 'close'
      )![1];
      
      await closeHandler(0); // Exit code 0 and wait for async operations
      
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'running');
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'completed');
    });

    it('should handle failed completion', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase, mockWebSocket as unknown as WebSocket);
      await job.start();
      
      const closeHandler = mockProcess.on.mock.calls.find(
        (call: any[]) => call[0] === 'close'
      )![1];
      
      await closeHandler(1); // Exit code 1 and wait for async operations
      
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'running');
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'failed');
    });
  });

  describe('stop', () => {
    it('should kill process and update status', async () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      await job.start();
      
      job.stop();
      
      expect(mockProcess.kill).toHaveBeenCalledWith('SIGTERM');
      expect(mockDb.updateJobStatus).toHaveBeenCalledWith(job.id, 'cancelled');
    });

    it('should handle stop when no process exists', () => {
      const job = new Job('test command', mockDb as unknown as JobDatabase);
      
      expect(() => job.stop()).not.toThrow();
    });
  });
});