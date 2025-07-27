import fs from 'fs';
import path from 'path';
import JobDatabase from '../database';
import { DatabaseJob, DatabasePrototype, DatabaseIteration, JobStatus, TestDataFactory } from '../types';

describe('JobDatabase', () => {
  let db: JobDatabase;
  let testDbPath: string;

  beforeEach(() => {
    // Use a unique test database file for each test
    testDbPath = path.join(__dirname, `test-${Date.now()}-${Math.random()}.db`);
    
    // Create database instance with test path
    db = new JobDatabase(testDbPath);
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
    
    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('createJob', () => {
    it('should create a new job with pending status', () => {
      const jobId = `test-job-${Date.now()}`;
      const request = 'test command';
      
      const job: DatabaseJob = db.createJob(jobId, request);
      
      expect(job.id).toBe(jobId);
      expect(job.request).toBe(request);
      expect(job.status).toBe('pending');
      expect(job.jobType).toBe('general');
      expect(job.prototypeId).toBeNull();
      expect(job.version).toBeNull();
      expect(job.parameters).toBeNull();
      expect(typeof job.createdAt).toBe('number');
      expect(typeof job.updatedAt).toBe('number');
      expect(job.output).toBeNull();
      expect(job.error).toBeNull();
      expect(job.processPid).toBeNull();
    });

    it('should create a job with prototype metadata', () => {
      const jobId = `prototype-job-${Date.now()}`;
      const request = '/prototype "test app"';
      const parameters = { idea: 'test app' };
      
      const job: DatabaseJob = db.createJob(jobId, request, 'prototype-create', 'test-proto', 'v1', parameters);
      
      expect(job.id).toBe(jobId);
      expect(job.jobType).toBe('prototype-create');
      expect(job.prototypeId).toBe('test-proto');
      expect(job.version).toBe('v1');
      expect(job.parameters).toBe(JSON.stringify(parameters));
    });
  });

  describe('getJob', () => {
    it('should retrieve existing job', () => {
      const jobId = `test-job-${Date.now()}`;
      const createdJob: DatabaseJob = db.createJob(jobId, 'test command');
      
      const retrievedJob: DatabaseJob | undefined = db.getJob(jobId);
      
      expect(retrievedJob).toEqual(createdJob);
    });

    it('should return undefined for non-existent job', () => {
      const job: DatabaseJob | undefined = db.getJob('non-existent');
      
      expect(job).toBeUndefined();
    });
  });

  describe('updateJobStatus', () => {
    it('should update job status', () => {
      const jobId = `test-job-${Date.now()}`;
      db.createJob(jobId, 'test command');
      
      const newStatus: JobStatus = 'running';
      db.updateJobStatus(jobId, newStatus);
      
      const job: DatabaseJob | undefined = db.getJob(jobId);
      expect(job?.status).toBe('running');
    });
  });

  describe('updateJobPid', () => {
    it('should update process PID', () => {
      const jobId = `test-job-${Date.now()}`;
      db.createJob(jobId, 'test command');
      
      const pid = 12345;
      db.updateJobPid(jobId, pid);
      
      const job: DatabaseJob | undefined = db.getJob(jobId);
      expect(job?.processPid).toBe(pid);
    });
  });

  describe('updateJobOutput', () => {
    it('should update job output', () => {
      const jobId = `test-job-${Date.now()}`;
      db.createJob(jobId, 'test command');
      
      const output = JSON.stringify([{ action: 'test' }]);
      db.updateJobOutput(jobId, output);
      
      const job: DatabaseJob | undefined = db.getJob(jobId);
      expect(job?.output).toBe(output);
    });
  });

  describe('updateJobError', () => {
    it('should update job error and set status to failed', () => {
      const jobId = `test-job-${Date.now()}`;
      db.createJob(jobId, 'test command');
      
      const errorMessage = 'Process failed';
      db.updateJobError(jobId, errorMessage);
      
      const job: DatabaseJob | undefined = db.getJob(jobId);
      expect(job?.error).toBe(errorMessage);
      expect(job?.status).toBe('failed');
    });
  });

  describe('getJobs', () => {
    it('should return jobs in reverse chronological order', () => {
      const job1Id = `job1-${Date.now()}`;
      const job2Id = `job2-${Date.now() + 1}`;
      
      db.createJob(job1Id, 'command 1');
      db.createJob(job2Id, 'command 2');
      
      const jobs: DatabaseJob[] = db.getJobs(10, 0);
      
      expect(jobs.length).toBeGreaterThanOrEqual(2);
      expect(jobs[0].id).toBe(job2Id); // Most recent first
      expect(jobs[1].id).toBe(job1Id);
    });
  });

  describe('getInterruptedJobs', () => {
    it('should find jobs with running status and process PID', () => {
      const jobId = `interrupted-${Date.now()}`;
      db.createJob(jobId, 'test command');
      db.updateJobStatus(jobId, 'running');
      db.updateJobPid(jobId, 12345);
      
      const interruptedJobs: DatabaseJob[] = db.getInterruptedJobs();
      
      const ourJob = interruptedJobs.find(job => job.id === jobId);
      expect(ourJob).toBeDefined();
      expect(ourJob?.status).toBe('running');
      expect(ourJob?.processPid).toBe(12345);
    });
  });

  describe('getJobsByType', () => {
    it('should filter jobs by type', () => {
      const generalJobId = `general-${Date.now()}`;
      const prototypeJobId = `prototype-${Date.now()}`;
      
      db.createJob(generalJobId, 'general command', 'general');
      db.createJob(prototypeJobId, 'prototype command', 'prototype-create');
      
      const prototypeJobs = db.getJobsByType('prototype-create');
      const ourJob = prototypeJobs.find(job => job.id === prototypeJobId);
      
      expect(ourJob).toBeDefined();
      expect(ourJob?.jobType).toBe('prototype-create');
    });
  });

  describe('getJobsByPrototype', () => {
    it('should filter jobs by prototype ID', () => {
      const prototypeId = 'test-prototype';
      const jobId1 = `job1-${Date.now()}`;
      const jobId2 = `job2-${Date.now()}`;
      
      db.createJob(jobId1, 'command 1', 'prototype-create', prototypeId);
      db.createJob(jobId2, 'command 2', 'general'); // No prototypeId
      
      const prototypeJobs = db.getJobsByPrototype(prototypeId);
      
      expect(prototypeJobs.length).toBeGreaterThanOrEqual(1);
      expect(prototypeJobs.find(job => job.id === jobId1)).toBeDefined();
      expect(prototypeJobs.find(job => job.id === jobId2)).toBeUndefined();
    });
  });

  describe('Prototype Management', () => {
    describe('createPrototype', () => {
      it('should create a new prototype', () => {
        const prototypeData = {
          id: `test-prototype-${Date.now()}`,
          title: 'Test Prototype',
          description: 'A test prototype',
          thumbnail: '/thumbnails/test.svg',
          tags: ['test', 'prototype'],
          viewport: {
            responsive: true,
            targetPlatform: 'web'
          }
        };
        
        const prototype = db.createPrototype(prototypeData);
        
        expect(prototype.id).toBe(prototypeData.id);
        expect(prototype.title).toBe(prototypeData.title);
        expect(prototype.description).toBe(prototypeData.description);
        expect(prototype.tags).toEqual(prototypeData.tags);
        expect(prototype.viewport.responsive).toBe(true);
        expect(prototype.viewport.targetPlatform).toBe('web');
        expect(typeof prototype.createdAt).toBe('number');
        expect(typeof prototype.updatedAt).toBe('number');
      });

      it('should create prototype with default viewport settings', () => {
        const prototypeData = {
          id: `minimal-prototype-${Date.now()}`,
          title: 'Minimal Prototype',
          description: 'Minimal test data'
        };
        
        const prototype = db.createPrototype(prototypeData);
        
        expect(prototype.viewport.responsive).toBe(false);
        expect(prototype.viewport.targetPlatform).toBe('web');
        expect(prototype.tags).toEqual([]);
      });
    });

    describe('getPrototype', () => {
      it('should retrieve existing prototype with iterations', () => {
        const prototypeId = `get-test-${Date.now()}`;
        const prototypeData = {
          id: prototypeId,
          title: 'Get Test Prototype',
          description: 'Test prototype for retrieval'
        };
        
        db.createPrototype(prototypeData);
        const retrieved = db.getPrototype(prototypeId);
        
        expect(retrieved).toBeDefined();
        expect(retrieved.id).toBe(prototypeId);
        expect(retrieved.title).toBe(prototypeData.title);
        expect(Array.isArray(retrieved.iterations)).toBe(true);
      });

      it('should return undefined for non-existent prototype', () => {
        const prototype = db.getPrototype('non-existent');
        expect(prototype).toBeUndefined();
      });
    });

    describe('updatePrototype', () => {
      it('should update prototype properties', () => {
        const prototypeId = `update-test-${Date.now()}`;
        const originalData = {
          id: prototypeId,
          title: 'Original Title',
          description: 'Original description'
        };
        
        db.createPrototype(originalData);
        
        const updates = {
          title: 'Updated Title',
          description: 'Updated description',
          tags: ['updated', 'test']
        };
        
        db.updatePrototype(prototypeId, updates);
        const updated = db.getPrototype(prototypeId);
        
        expect(updated.title).toBe(updates.title);
        expect(updated.description).toBe(updates.description);
        expect(updated.tags).toEqual(updates.tags);
      });
    });

    describe('deletePrototype', () => {
      it('should delete prototype', () => {
        const prototypeId = `delete-test-${Date.now()}`;
        const prototypeData = {
          id: prototypeId,
          title: 'Delete Test',
          description: 'To be deleted'
        };
        
        db.createPrototype(prototypeData);
        expect(db.getPrototype(prototypeId)).toBeDefined();
        
        db.deletePrototype(prototypeId);
        expect(db.getPrototype(prototypeId)).toBeUndefined();
      });
    });

    describe('getAllPrototypes', () => {
      it('should return all prototypes', () => {
        const prototype1Id = `all-test-1-${Date.now()}`;
        const prototype2Id = `all-test-2-${Date.now()}`;
        
        db.createPrototype({ id: prototype1Id, title: 'Prototype 1', description: 'First' });
        db.createPrototype({ id: prototype2Id, title: 'Prototype 2', description: 'Second' });
        
        const allPrototypes = db.getAllPrototypes();
        
        expect(allPrototypes.length).toBeGreaterThanOrEqual(2);
        expect(allPrototypes.find(p => p.id === prototype1Id)).toBeDefined();
        expect(allPrototypes.find(p => p.id === prototype2Id)).toBeDefined();
      });
    });
  });

  describe('Iteration Management', () => {
    let prototypeId: string;
    
    beforeEach(() => {
      prototypeId = `iteration-test-${Date.now()}`;
      db.createPrototype({
        id: prototypeId,
        title: 'Iteration Test Prototype',
        description: 'For testing iterations'
      });
    });

    describe('createIteration', () => {
      it('should create iteration with states', () => {
        const iterationData = {
          prototypeId: prototypeId,
          version: 'v1',
          title: 'First Iteration',
          description: 'Initial version',
          notes: 'Test notes',
          states: [
            {
              stateId: 'empty',
              name: 'Empty State',
              description: 'Empty form',
              props: { data: {} }
            },
            {
              stateId: 'filled',
              name: 'Filled State',
              description: 'Form with data',
              props: { data: { name: 'test' } }
            }
          ]
        };
        
        const iteration = db.createIteration(iterationData);
        
        expect(iteration.prototypeId).toBe(prototypeId);
        expect(iteration.version).toBe('v1');
        expect(iteration.title).toBe('First Iteration');
        // Get states separately since our new schema doesn't auto-include them
        const states = db.getStatesByIteration(iteration.id);
        expect(states).toHaveLength(2);
        expect(states[0].name).toBe('Empty State');
        expect(states[1].props).toEqual({ data: { name: 'test' } });
      });
    });

    describe('getIterationByVersion', () => {
      it('should retrieve iteration by version', () => {
        const iterationData = {
          prototypeId: prototypeId,
          version: 'v2',
          title: 'Second Iteration',
          description: 'Version 2'
        };
        
        db.createIteration(iterationData);
        const retrieved = db.getIterationByVersion(prototypeId, 'v2');
        
        expect(retrieved).toBeDefined();
        expect(retrieved.version).toBe('v2');
        expect(retrieved.title).toBe('Second Iteration');
      });
    });

    describe('getIterationsByPrototype', () => {
      it('should get all iterations for prototype', () => {
        db.createIteration({
          prototypeId: prototypeId,
          version: 'v1',
          title: 'First',
          description: 'First iteration'
        });
        
        db.createIteration({
          prototypeId: prototypeId,
          version: 'v2',
          title: 'Second',
          description: 'Second iteration'
        });
        
        const iterations = db.getIterationsByPrototype(prototypeId);
        
        expect(iterations.length).toBe(2);
        expect(iterations.find(i => i.version === 'v1')).toBeDefined();
        expect(iterations.find(i => i.version === 'v2')).toBeDefined();
      });
    });

    describe('updateIteration', () => {
      it('should update iteration properties', () => {
        const iterationData = {
          prototypeId: prototypeId,
          version: 'v1',
          title: 'Original',
          description: 'Original description'
        };
        
        const iteration = db.createIteration(iterationData);
        
        const updates = {
          title: 'Updated Title',
          description: 'Updated description',
          notes: 'Added notes'
        };
        
        db.updateIteration(iteration.id, updates);
        const updated = db.getIteration(iteration.id);
        
        expect(updated.title).toBe(updates.title);
        expect(updated.description).toBe(updates.description);
        expect(updated.notes).toBe(updates.notes);
      });
    });

    describe('deleteIteration', () => {
      it('should delete iteration and its states', () => {
        const iterationData = {
          prototypeId: prototypeId,
          version: 'v1',
          title: 'To Delete',
          description: 'Will be deleted',
          states: [
            { stateId: 'state1', name: 'State 1', description: 'First state', props: {} }
          ]
        };
        
        const iteration = db.createIteration(iterationData);
        expect(db.getIteration(iteration.id)).toBeDefined();
        
        db.deleteIteration(iteration.id);
        expect(db.getIteration(iteration.id)).toBeUndefined();
      });
    });
  });

  describe('State Management', () => {
    let iterationId: string;
    
    beforeEach(() => {
      const prototypeId = `state-test-${Date.now()}`;
      db.createPrototype({
        id: prototypeId,
        title: 'State Test Prototype',
        description: 'For testing states'
      });
      
      const iteration = db.createIteration({
        prototypeId: prototypeId,
        version: 'v1',
        title: 'State Test Iteration',
        description: 'For testing states'
      });
      
      iterationId = iteration.id;
    });

    describe('createState', () => {
      it('should create state for iteration', () => {
        const stateData = {
          id: 'test-state',
          name: 'Test State',
          description: 'A test state',
          props: { formData: { name: 'test' } }
        };
        
        db.createState(iterationId, stateData);
        const states = db.getStatesByIteration(iterationId);
        
        expect(states).toHaveLength(1);
        expect(states[0].name).toBe('Test State');
        expect(states[0].props).toEqual({ formData: { name: 'test' } });
      });
    });

    describe('getStatesByIteration', () => {
      it('should retrieve all states for iteration', () => {
        db.createState(iterationId, {
          stateId: 'state1',
          name: 'State 1',
          description: 'First state',
          props: {}
        });
        
        db.createState(iterationId, {
          stateId: 'state2',
          name: 'State 2',
          description: 'Second state',
          props: {}
        });
        
        const states = db.getStatesByIteration(iterationId);
        
        expect(states).toHaveLength(2);
        expect(states.find(s => s.stateId === 'state1')).toBeDefined();
        expect(states.find(s => s.stateId === 'state2')).toBeDefined();
      });
    });

    describe('deleteStatesByIteration', () => {
      it('should delete all states for iteration', () => {
        db.createState(iterationId, {
          stateId: 'state1',
          name: 'State 1',
          description: 'First state',
          props: {}
        });
        
        db.createState(iterationId, {
          stateId: 'state2',
          name: 'State 2',
          description: 'Second state',
          props: {}
        });
        
        expect(db.getStatesByIteration(iterationId)).toHaveLength(2);
        
        db.deleteStatesByIteration(iterationId);
        expect(db.getStatesByIteration(iterationId)).toHaveLength(0);
      });
    });
  });
});