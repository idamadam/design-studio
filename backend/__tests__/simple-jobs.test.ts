import fs from 'fs';
import path from 'path';
import { WebSocket } from 'ws';
import SimpleJobManager from '../simple-jobs';
import WebSocketManager from '../websocket-manager';
import JobDatabase from '../database';
import Job from '../job';
import { DatabaseJob } from '../types';

// Mock the Job class
jest.mock('../job');
const MockJob = Job as jest.MockedClass<typeof Job>;

// Mock WebSocket interface
interface MockWebSocket {
  readyState: number;
  send: jest.MockedFunction<any>;
  close: jest.MockedFunction<any>;
}

describe('SimpleJobManager', () => {
  let jobManager: SimpleJobManager;
  let mockWsManager: WebSocketManager;
  let mockWebSocket: MockWebSocket;
  let testDbPath: string;

  beforeEach(() => {
    // Create unique test database for each test
    testDbPath = path.join(__dirname, `simple-jobs-test-${Date.now()}-${Math.random()}.db`);
    
    // Mock WebSocket
    mockWebSocket = {
      readyState: 1, // OPEN
      send: jest.fn(),
      close: jest.fn()
    };

    // Create WebSocket manager
    mockWsManager = new WebSocketManager();
    
    // Clear Job mock before each test
    MockJob.mockClear();
    
    let jobIdCounter = 0;
    
    // Mock Job constructor and methods
    MockJob.mockImplementation((command, _db, _ws, jobType, prototypeId, version, parameters, _wsManager) => {
      const jobId = `mock-job-${++jobIdCounter}`;
      const mockJob = {
        command,
        jobType: jobType || 'general',
        prototypeId,
        version,
        parameters,
        id: jobId,
        start: jest.fn().mockReturnValue(jobId),
        stop: jest.fn()
      };
      return mockJob as any;
    });

    // Override database constructor to use test database
    jest.spyOn(JobDatabase.prototype, 'constructor' as any).mockImplementation(function(this: JobDatabase) {
      return new (JobDatabase as any)(testDbPath);
    });

    jobManager = new SimpleJobManager(mockWsManager);
  });

  afterEach(() => {
    if (jobManager) {
      jobManager.cleanup();
    }
    
    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    
    jest.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with WebSocket manager', () => {
      const manager = new SimpleJobManager(mockWsManager);
      expect(manager).toBeDefined();
      expect(manager.activeJobs).toBeInstanceOf(Map);
      expect(manager.activeJobs.size).toBe(0);
    });

    it('should initialize without WebSocket manager', () => {
      const manager = new SimpleJobManager();
      expect(manager).toBeDefined();
      expect(manager.activeJobs).toBeInstanceOf(Map);
    });

    it('should clean up old jobs on startup', () => {
      // This test verifies that the cleanupOldJobs method is called
      const spy = jest.spyOn(SimpleJobManager.prototype as any, 'cleanupOldJobs');
      new SimpleJobManager(mockWsManager);
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('setWebSocketManager', () => {
    it('should set WebSocket manager', () => {
      const manager = new SimpleJobManager();
      const newWsManager = new WebSocketManager();
      
      manager.setWebSocketManager(newWsManager);
      // Can't directly test private property, but we can test through behavior
      expect(() => manager.setWebSocketManager(newWsManager)).not.toThrow();
    });
  });

  describe('createAndStartJob', () => {
    it('should create and start a basic job', async () => {
      const command = 'test command';
      
      const jobId = await jobManager.createAndStartJob(command);
      
      expect(MockJob).toHaveBeenCalledWith(
        command,
        expect.any(JobDatabase),
        null,
        'general',
        undefined,
        undefined,
        undefined,
        mockWsManager
      );
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
      expect(jobId).toBe('mock-job-1'); // First job created
    });

    it('should create job with WebSocket', async () => {
      const command = '/prototype "test app"';
      
      const jobId = await jobManager.createAndStartJob(command, mockWebSocket as unknown as WebSocket);
      
      expect(MockJob).toHaveBeenCalledWith(
        command,
        expect.any(JobDatabase),
        mockWebSocket,
        'general',
        undefined,
        undefined,
        undefined,
        mockWsManager
      );
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
    });

    it('should create job with metadata', async () => {
      const command = '/prototype "test app"';
      const jobType = 'prototype-create';
      const prototypeId = 'test-proto';
      const version = 'v1';
      const parameters = { idea: 'test app' };
      
      const jobId = await jobManager.createAndStartJob(command, null, jobType, prototypeId, version, parameters);
      
      expect(MockJob).toHaveBeenCalledWith(
        command,
        expect.any(JobDatabase),
        null,
        jobType,
        prototypeId,
        version,
        parameters,
        mockWsManager
      );
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
    });

    it('should handle multiple concurrent jobs', async () => {
      const job1Id = await jobManager.createAndStartJob('command 1');
      const job2Id = await jobManager.createAndStartJob('command 2');
      const job3Id = await jobManager.createAndStartJob('command 3');
      
      expect(jobManager.activeJobs.size).toBe(3);
      expect(jobManager.activeJobs.has(job1Id)).toBe(true);
      expect(jobManager.activeJobs.has(job2Id)).toBe(true);
      expect(jobManager.activeJobs.has(job3Id)).toBe(true);
    });
  });

  describe('getJob', () => {
    it('should retrieve job from database', () => {
      // Since we're mocking the database, we need to set up the mock
      const mockJobData: DatabaseJob = {
        id: 'test-job-123',
        status: 'pending',
        request: 'test command',
        jobType: 'general',
        prototypeId: null,
        version: null,
        parameters: null,
        output: null,
        error: null,
        processPid: null,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Mock the database getJob method
      jest.spyOn(jobManager['db'], 'getJob').mockReturnValue(mockJobData);
      
      const result = jobManager.getJob('test-job-123');
      expect(result).toEqual(mockJobData);
      expect(jobManager['db'].getJob).toHaveBeenCalledWith('test-job-123');
    });

    it('should return undefined for non-existent job', () => {
      jest.spyOn(jobManager['db'], 'getJob').mockReturnValue(undefined);
      
      const result = jobManager.getJob('non-existent');
      expect(result).toBeUndefined();
    });
  });

  describe('getJobs', () => {
    it('should retrieve jobs with default pagination', () => {
      const mockJobs: DatabaseJob[] = [
        { id: 'job1', status: 'completed', request: 'cmd1' } as DatabaseJob,
        { id: 'job2', status: 'running', request: 'cmd2' } as DatabaseJob
      ];
      
      jest.spyOn(jobManager['db'], 'getJobs').mockReturnValue(mockJobs);
      
      const result = jobManager.getJobs();
      expect(result).toEqual(mockJobs);
      expect(jobManager['db'].getJobs).toHaveBeenCalledWith(50, 0);
    });

    it('should retrieve jobs with custom pagination', () => {
      const mockJobs: DatabaseJob[] = [
        { id: 'job3', status: 'pending', request: 'cmd3' } as DatabaseJob
      ];
      
      jest.spyOn(jobManager['db'], 'getJobs').mockReturnValue(mockJobs);
      
      const result = jobManager.getJobs(10, 20);
      expect(result).toEqual(mockJobs);
      expect(jobManager['db'].getJobs).toHaveBeenCalledWith(10, 20);
    });
  });

  describe('stopJob', () => {
    it('should stop active job', async () => {
      const mockJobId = 'job-to-stop';
      const mockJob = {
        stop: jest.fn()
      };
      
      // Add job to active jobs
      jobManager.activeJobs.set(mockJobId, mockJob as any);
      
      await jobManager.stopJob(mockJobId);
      
      expect(mockJob.stop).toHaveBeenCalled();
      expect(jobManager.activeJobs.has(mockJobId)).toBe(false);
    });

    it('should handle stopping non-existent job', async () => {
      await expect(async () => {
        await jobManager.stopJob('non-existent-job');
      }).not.toThrow();
    });

    it('should handle stopping inactive job', async () => {
      const inactiveJobId = 'inactive-job';
      
      await expect(async () => {
        await jobManager.stopJob(inactiveJobId);
      }).not.toThrow();
      
      expect(jobManager.activeJobs.has(inactiveJobId)).toBe(false);
    });
  });

  describe('isJobActive', () => {
    it('should return true for active job', () => {
      const activeJobId = 'active-job';
      const mockJob = { stop: jest.fn() };
      jobManager.activeJobs.set(activeJobId, mockJob as any);
      
      expect(jobManager.isJobActive(activeJobId)).toBe(true);
    });

    it('should return false for inactive job', () => {
      expect(jobManager.isJobActive('inactive-job')).toBe(false);
    });
  });

  describe('getActiveJobs', () => {
    it('should return all active jobs', () => {
      const activeJobId1 = 'active-1';
      const activeJobId2 = 'active-2';
      
      const mockJobData1: DatabaseJob = {
        id: activeJobId1,
        status: 'running',
        request: 'cmd1',
        jobType: 'general',
        prototypeId: null,
        version: null,
        parameters: null,
        output: null,
        error: null,
        processPid: 123,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      const mockJobData2: DatabaseJob = {
        id: activeJobId2,
        status: 'running',
        request: 'cmd2',
        jobType: 'prototype-create',
        prototypeId: 'proto1',
        version: 'v1',
        parameters: '{"idea": "test"}',
        output: null,
        error: null,
        processPid: 124,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Add to active jobs
      jobManager.activeJobs.set(activeJobId1, { stop: jest.fn() } as any);
      jobManager.activeJobs.set(activeJobId2, { stop: jest.fn() } as any);
      
      // Mock database getJob calls
      jest.spyOn(jobManager['db'], 'getJob')
        .mockReturnValueOnce(mockJobData1)
        .mockReturnValueOnce(mockJobData2);
      
      const activeJobs = jobManager.getActiveJobs();
      
      expect(activeJobs).toHaveLength(2);
      expect(activeJobs[0]).toEqual(mockJobData1);
      expect(activeJobs[1]).toEqual(mockJobData2);
    });

    it('should return empty array when no active jobs', () => {
      const activeJobs = jobManager.getActiveJobs();
      expect(activeJobs).toEqual([]);
    });

    it('should filter out undefined jobs', () => {
      const activeJobId = 'active-but-missing';
      
      jobManager.activeJobs.set(activeJobId, { stop: jest.fn() } as any);
      
      // Mock database to return undefined (job deleted from DB but still in active map)
      jest.spyOn(jobManager['db'], 'getJob').mockReturnValue(undefined);
      
      const activeJobs = jobManager.getActiveJobs();
      expect(activeJobs).toEqual([]);
    });
  });

  describe('getJobsByType', () => {
    it('should return jobs filtered by type', () => {
      const mockJobs: DatabaseJob[] = [
        { id: 'proto-job-1', jobType: 'prototype-create', request: '/prototype "app1"' } as DatabaseJob,
        { id: 'proto-job-2', jobType: 'prototype-create', request: '/prototype "app2"' } as DatabaseJob
      ];
      
      jest.spyOn(jobManager['db'], 'getJobsByType').mockReturnValue(mockJobs);
      
      const result = jobManager.getJobsByType('prototype-create');
      expect(result).toEqual(mockJobs);
      expect(jobManager['db'].getJobsByType).toHaveBeenCalledWith('prototype-create');
    });

    it('should return empty array for type with no jobs', () => {
      jest.spyOn(jobManager['db'], 'getJobsByType').mockReturnValue([]);
      
      const result = jobManager.getJobsByType('non-existent-type');
      expect(result).toEqual([]);
    });
  });

  describe('getJobsByPrototype', () => {
    it('should return jobs filtered by prototype ID', () => {
      const prototypeId = 'test-prototype';
      const mockJobs: DatabaseJob[] = [
        { id: 'job1', prototypeId: prototypeId, jobType: 'prototype-create' } as DatabaseJob,
        { id: 'job2', prototypeId: prototypeId, jobType: 'prototype-iterate' } as DatabaseJob
      ];
      
      jest.spyOn(jobManager['db'], 'getJobsByPrototype').mockReturnValue(mockJobs);
      
      const result = jobManager.getJobsByPrototype(prototypeId);
      expect(result).toEqual(mockJobs);
      expect(jobManager['db'].getJobsByPrototype).toHaveBeenCalledWith(prototypeId);
    });

    it('should return empty array for prototype with no jobs', () => {
      jest.spyOn(jobManager['db'], 'getJobsByPrototype').mockReturnValue([]);
      
      const result = jobManager.getJobsByPrototype('no-jobs-prototype');
      expect(result).toEqual([]);
    });
  });

  describe('cleanup', () => {
    it('should stop all active jobs and close database', () => {
      const mockJob1 = { stop: jest.fn() };
      const mockJob2 = { stop: jest.fn() };
      
      jobManager.activeJobs.set('job1', mockJob1 as any);
      jobManager.activeJobs.set('job2', mockJob2 as any);
      
      const dbCloseSpy = jest.spyOn(jobManager['db'], 'close').mockImplementation();
      
      jobManager.cleanup();
      
      expect(mockJob1.stop).toHaveBeenCalled();
      expect(mockJob2.stop).toHaveBeenCalled();
      expect(jobManager.activeJobs.size).toBe(0);
      expect(dbCloseSpy).toHaveBeenCalled();
    });

    it('should handle cleanup when no active jobs', () => {
      const dbCloseSpy = jest.spyOn(jobManager['db'], 'close').mockImplementation();
      
      jobManager.cleanup();
      
      expect(jobManager.activeJobs.size).toBe(0);
      expect(dbCloseSpy).toHaveBeenCalled();
    });
  });

  describe('job lifecycle integration', () => {
    it('should handle complete job lifecycle', async () => {
      // Create job
      const jobId = await jobManager.createAndStartJob('/prototype "lifecycle test"', null, 'prototype-create', 'test-proto', 'v1', { idea: 'test' });
      
      // Verify job is active
      expect(jobManager.isJobActive(jobId)).toBe(true);
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
      
      // Stop job
      await jobManager.stopJob(jobId);
      
      // Verify job is no longer active
      expect(jobManager.isJobActive(jobId)).toBe(false);
      expect(jobManager.activeJobs.has(jobId)).toBe(false);
    });

    it('should handle multiple job types concurrently', async () => {
      const generalJobId = await jobManager.createAndStartJob('general command', null, 'general');
      const prototypeJobId = await jobManager.createAndStartJob('/prototype "test app"', null, 'prototype-create', 'proto1', 'v1');
      const iterateJobId = await jobManager.createAndStartJob('/iterate "improve UX"', null, 'prototype-iterate', 'proto1', 'v2');
      
      expect(jobManager.activeJobs.size).toBe(3);
      expect(jobManager.isJobActive(generalJobId)).toBe(true);
      expect(jobManager.isJobActive(prototypeJobId)).toBe(true);
      expect(jobManager.isJobActive(iterateJobId)).toBe(true);
      
      // Stop prototype job only
      await jobManager.stopJob(prototypeJobId);
      
      expect(jobManager.activeJobs.size).toBe(2);
      expect(jobManager.isJobActive(generalJobId)).toBe(true);
      expect(jobManager.isJobActive(prototypeJobId)).toBe(false);
      expect(jobManager.isJobActive(iterateJobId)).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should handle Job constructor throwing error', async () => {
      MockJob.mockImplementationOnce(() => {
        throw new Error('Job creation failed');
      });
      
      await expect(async () => {
        await jobManager.createAndStartJob('failing command');
      }).rejects.toThrow('Job creation failed');
    });

    it('should handle Job start method throwing error', async () => {
      // Override the mock to throw on start
      MockJob.mockImplementationOnce(() => {
        return {
          start: jest.fn().mockImplementation(() => {
            throw new Error('Job start failed');
          }),
          stop: jest.fn()
        } as any;
      });
      
      await expect(async () => {
        await jobManager.createAndStartJob('command with start failure');
      }).rejects.toThrow('Job start failed');
    });

    it('should handle Job stop method throwing error', async () => {
      const jobId = 'error-stop-job';
      const mockJob = {
        stop: jest.fn().mockImplementation(() => {
          throw new Error('Stop failed');
        })
      };
      
      jobManager.activeJobs.set(jobId, mockJob as any);
      
      await expect(async () => {
        await jobManager.stopJob(jobId);
      }).rejects.toThrow('Stop failed');
      
      // Clean up this specific test case to avoid affecting afterEach
      jobManager.activeJobs.clear();
    });
  });

  describe('WebSocket integration', () => {
    it('should create job with WebSocket and WebSocket manager', async () => {
      const command = '/prototype "websocket test"';
      
      const jobId = await jobManager.createAndStartJob(command, mockWebSocket as unknown as WebSocket);
      
      expect(MockJob).toHaveBeenCalledWith(
        command,
        expect.any(JobDatabase),
        mockWebSocket,
        'general',
        undefined,
        undefined,
        undefined,
        mockWsManager
      );
      expect(jobId).toMatch(/^mock-job-\d+$/);
    });

    it('should work without WebSocket manager', async () => {
      const managerWithoutWs = new SimpleJobManager();
      const command = '/prototype "no websocket test"';
      
      await expect(async () => {
        await managerWithoutWs.createAndStartJob(command);
      }).not.toThrow();
      
      managerWithoutWs.cleanup();
    });
  });
});