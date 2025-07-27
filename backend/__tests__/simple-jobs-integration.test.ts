import SimpleJobManager from '../simple-jobs';
import fs from 'fs';
import path from 'path';

// Integration test that verifies SimpleJobManager functionality
describe('SimpleJobManager Integration', () => {
  let jobManager: SimpleJobManager;
  const testDbPath = path.join(__dirname, '../test-jobs.db');

  beforeEach(() => {
    // Clean up any existing test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    // Set DB path for testing
    process.env.DB_PATH = testDbPath;
    jobManager = new SimpleJobManager();
  });

  afterEach(() => {
    if (jobManager) {
      jobManager.cleanup();
    }
    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    delete process.env.DB_PATH;
  });

  describe('constructor', () => {
    it('should initialize without errors', () => {
      expect(jobManager).toBeInstanceOf(SimpleJobManager);
      expect(jobManager.activeJobs).toBeInstanceOf(Map);
    });
  });

  describe('createAndStartJob', () => {
    it('should create and track a job', () => {
      const command = 'echo "test"';
      
      const jobId = jobManager.createAndStartJob(command);
      
      expect(typeof jobId).toBe('string');
      expect(jobId.length).toBeGreaterThan(0);
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
    });

    it('should work with websocket parameter', () => {
      const command = 'echo "test"';
      const mockWebSocket = { readyState: 1, send: jest.fn() } as any;
      
      const jobId = jobManager.createAndStartJob(command, mockWebSocket);
      
      expect(typeof jobId).toBe('string');
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
    });
  });

  describe('getJob', () => {
    it('should return job data from database', () => {
      const command = 'echo "test"';
      const jobId = jobManager.createAndStartJob(command);
      
      const result = jobManager.getJob(jobId);
      
      expect(result).toBeDefined();
      expect(result?.id).toBe(jobId);
      expect(result?.request).toBe(command);
    });

    it('should return undefined for non-existent job', () => {
      const result = jobManager.getJob('non-existent-id');
      expect(result).toBeUndefined();
    });
  });

  describe('getJobs', () => {
    it('should return list of jobs with defaults', () => {
      const command = 'echo "test"';
      jobManager.createAndStartJob(command);
      
      const result = jobManager.getJobs();
      
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should respect limit and offset parameters', () => {
      // Create multiple jobs
      for (let i = 0; i < 3; i++) {
        jobManager.createAndStartJob(`echo "test${i}"`);
      }
      
      const limitedResult = jobManager.getJobs(2, 0);
      const offsetResult = jobManager.getJobs(10, 1);
      
      expect(limitedResult.length).toBeLessThanOrEqual(2);
      expect(Array.isArray(offsetResult)).toBe(true);
    });
  });

  describe('stopJob', () => {
    it('should stop and remove active job', () => {
      const command = 'sleep 10'; // Long-running command
      const jobId = jobManager.createAndStartJob(command);
      
      expect(jobManager.activeJobs.has(jobId)).toBe(true);
      
      jobManager.stopJob(jobId);
      
      expect(jobManager.activeJobs.has(jobId)).toBe(false);
    });

    it('should handle stopping non-existent job gracefully', () => {
      expect(() => jobManager.stopJob('non-existent')).not.toThrow();
    });
  });

  describe('cleanup', () => {
    it('should stop all active jobs and clear the map', () => {
      // Create multiple jobs
      const job1Id = jobManager.createAndStartJob('sleep 10');
      const job2Id = jobManager.createAndStartJob('sleep 10');
      
      expect(jobManager.activeJobs.size).toBe(2);
      
      jobManager.cleanup();
      
      expect(jobManager.activeJobs.size).toBe(0);
      expect(jobManager.activeJobs.has(job1Id)).toBe(false);
      expect(jobManager.activeJobs.has(job2Id)).toBe(false);
    });
  });
});