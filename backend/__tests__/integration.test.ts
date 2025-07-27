import request from 'supertest';
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import JobDatabase from '../database';
import { Job } from '../types';

describe('Integration Tests', () => {
  let app: Express;
  let testDbPath: string;

  beforeAll(() => {
    // Create test database
    testDbPath = path.join(__dirname, `integration-test-${Date.now()}.db`);

    // Create Express app similar to server.js
    app = express();
    app.use(cors());
    app.use(express.json());

    // Simple in-memory job tracking for testing
    const jobs = new Map<string, Partial<Job>>();
    let jobCounter = 0;

    // Mock job creation that doesn't spawn processes
    const createMockJob = (command: string): Partial<Job> => {
      const jobId = `test-job-${++jobCounter}`;
      const job: Partial<Job> = {
        id: jobId,
        request: command,
        status: 'pending',
        created_at: Date.now(),
        updated_at: Date.now(),
        output: null,
        error: null,
        process_pid: null
      };
      
      jobs.set(jobId, job);
      
      // Simulate job progression
      setTimeout(() => {
        job.status = 'running';
        job.updated_at = Date.now();
        job.process_pid = 12345;
        
        setTimeout(() => {
          job.status = 'completed';
          job.updated_at = Date.now();
          job.output = JSON.stringify([
            { type: 'tool_use', name: 'edit', content: 'Creating prototype...' },
            { type: 'tool_result', content: 'Prototype created successfully' }
          ]);
        }, 50);
      }, 10);
      
      return job;
    };

    // Add API routes
    app.get('/health', (_req: Request, res: Response) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    app.post('/api/jobs', (req: Request, res: Response): void => {
      const { command } = req.body;
      
      if (!command) {
        res.status(400).json({ error: 'Command is required' });
        return;
      }

      const job = createMockJob(command);
      res.status(201).json(job);
    });

    // Add active jobs route before parameterized routes
    app.get('/api/jobs/active', (_req: Request, res: Response) => {
      const activeJobs = Array.from(jobs.values())
        .filter(job => job.status === 'running' || job.status === 'pending');
      res.json(activeJobs);
    });

    app.get('/api/jobs', (_req: Request, res: Response) => {
      const jobList = Array.from(jobs.values())
        .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      res.json(jobList);
    });

    app.get('/api/jobs/:id', (req: Request, res: Response): void => {
      const job = jobs.get(req.params.id);
      
      if (!job) {
        res.status(404).json({ error: 'Job not found' });
        return;
      }

      res.json(job);
    });

    app.post('/api/jobs/:id/stop', (req: Request, res: Response): void => {
      const job = jobs.get(req.params.id);
      
      if (!job) {
        res.status(404).json({ error: 'Job not found' });
        return;
      }

      job.status = 'cancelled';
      job.updated_at = Date.now();
      res.json({ message: 'Job stopped' });
    });

    // Add prototype management routes for integration testing
    const prototypes = new Map();
    const iterations = new Map();
    let prototypeCounter = 0;
    let iterationCounter = 0;

    // Prototype management routes
    app.get('/api/prototypes', (_req: Request, res: Response) => {
      const allPrototypes = Array.from(prototypes.values());
      res.json(allPrototypes);
    });

    app.get('/api/prototypes/:id', (req: Request, res: Response) => {
      const prototype = prototypes.get(req.params.id);
      if (!prototype) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      return res.json(prototype);
    });

    app.post('/api/prototypes', (req: Request, res: Response) => {
      const prototypeId = req.body.id || `proto-${++prototypeCounter}`;
      const prototype = {
        id: prototypeId,
        title: req.body.title || 'Test Prototype',
        description: req.body.description || 'Integration test prototype',
        created_at: Date.now(),
        updated_at: Date.now(),
        iterations: [],
        ...req.body
      };
      prototypes.set(prototypeId, prototype);
      res.status(201).json(prototype);
    });

    app.put('/api/prototypes/:id', (req: Request, res: Response) => {
      const prototype = prototypes.get(req.params.id);
      if (!prototype) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      
      Object.assign(prototype, req.body, { updated_at: Date.now() });
      prototypes.set(req.params.id, prototype);
      return res.json(prototype);
    });

    app.delete('/api/prototypes/:id', (req: Request, res: Response) => {
      if (!prototypes.has(req.params.id)) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      prototypes.delete(req.params.id);
      return res.json({ message: 'Prototype deleted' });
    });

    // Iteration management routes
    app.get('/api/prototypes/:id/iterations', (req: Request, res: Response) => {
      const prototype = prototypes.get(req.params.id);
      if (!prototype) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      
      const prototypeIterations = Array.from(iterations.values())
        .filter((iter: any) => iter.prototype_id === req.params.id);
      return res.json(prototypeIterations);
    });

    app.get('/api/prototypes/:id/iterations/:version', (req: Request, res: Response) => {
      const iterationKey = `${req.params.id}_${req.params.version}`;
      const iteration = iterations.get(iterationKey);
      if (!iteration) {
        return res.status(404).json({ error: 'Iteration not found' });
      }
      return res.json(iteration);
    });

    app.post('/api/prototypes/:id/iterations', (req: Request, res: Response) => {
      const prototype = prototypes.get(req.params.id);
      if (!prototype) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      
      const iterationKey = `${req.params.id}_${req.body.version}`;
      const iteration = {
        id: `iter-${++iterationCounter}`,
        prototype_id: req.params.id,
        version: req.body.version,
        title: req.body.title,
        description: req.body.description,
        created_at: Date.now(),
        states: req.body.states || [],
        ...req.body
      };
      
      iterations.set(iterationKey, iteration);
      return res.status(201).json(iteration);
    });

    // Specialized prototype job routes
    app.post('/api/prototypes/create-job', (req: Request, res: Response) => {
      const { idea } = req.body;
      if (!idea) {
        return res.status(400).json({ error: 'Prototype idea is required' });
      }
      
      const job = createMockJob(`/prototype "${idea}"`);
      job.job_type = 'prototype-create';
      job.parameters = JSON.stringify({ idea });
      return res.status(201).json(job);
    });

    app.post('/api/prototypes/:id/iterations/create-job', (req: Request, res: Response) => {
      const { feedback, version = 'v1', createIteration = false } = req.body;
      const prototype = prototypes.get(req.params.id);
      
      if (!prototype) {
        return res.status(404).json({ error: 'Prototype not found' });
      }
      
      if (!feedback) {
        return res.status(400).json({ error: 'Feedback is required' });
      }
      
      const command = createIteration 
        ? `/iteration "${req.params.id}/${version} ${feedback}"`
        : `"${req.params.id}/${version} ${feedback}"`;
      
      const job = createMockJob(command);
      job.job_type = 'prototype-iterate';
      job.prototype_id = req.params.id;
      job.version = version;
      job.parameters = JSON.stringify({ feedback, createIteration });
      
      return res.status(201).json(job);
    });

    // Job resumption route

    app.post('/api/jobs/:id/resume', (req: Request, res: Response) => {
      const job = jobs.get(req.params.id);
      if (!job) {
        return res.status(404).json({ error: 'Job not found' });
      }
      
      const isActive = job.status === 'running' || job.status === 'pending';
      return res.json({
        job,
        isActive,
        message: isActive ? 'Job is still running' : 'Job has completed'
      });
    });

    // Integration tests complete
  });

  afterAll(() => {
    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('API Integration', () => {
    it('should have working health check', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
    });

    it('should create and track a job end-to-end', async () => {
      // Create a job
      const createResponse = await request(app)
        .post('/api/jobs')
        .send({ command: '/prototype "integration test app"' })
        .expect(201);

      expect(createResponse.body.id).toBeDefined();
      expect(createResponse.body.status).toBe('pending');
      
      const jobId: string = createResponse.body.id;

      // Wait for job to start running
      await new Promise(resolve => setTimeout(resolve, 20));

      // Check job status
      const statusResponse = await request(app)
        .get(`/api/jobs/${jobId}`)
        .expect(200);

      expect(statusResponse.body.status).toBe('running');
      expect(statusResponse.body.process_pid).toBe(12345);

      // Wait for completion
      await new Promise(resolve => setTimeout(resolve, 100));

      // Check final status
      const finalResponse = await request(app)
        .get(`/api/jobs/${jobId}`)
        .expect(200);

      expect(finalResponse.body.status).toBe('completed');
      expect(finalResponse.body.output).toBeDefined();
      const output = JSON.parse(finalResponse.body.output);
      expect(output).toHaveLength(2);
      expect(output[0].type).toBe('tool_use');
    });

    it('should list multiple jobs', async () => {
      // Create multiple jobs
      await request(app)
        .post('/api/jobs')
        .send({ command: '/prototype "job 1"' })
        .expect(201);

      await request(app)
        .post('/api/jobs')
        .send({ command: '/prototype "job 2"' })
        .expect(201);

      // List jobs
      const response = await request(app)
        .get('/api/jobs')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThanOrEqual(2);
      
      // Should be sorted by creation time (newest first)
      const jobs: Partial<Job>[] = response.body;
      expect(jobs[0].created_at).toBeGreaterThanOrEqual(jobs[1].created_at || 0);
    });

    it('should stop a job', async () => {
      // Create a job
      const createResponse = await request(app)
        .post('/api/jobs')
        .send({ command: '/prototype "stoppable job"' })
        .expect(201);

      const jobId: string = createResponse.body.id;

      // Stop the job
      await request(app)
        .post(`/api/jobs/${jobId}/stop`)
        .expect(200);

      // Check job was cancelled
      const statusResponse = await request(app)
        .get(`/api/jobs/${jobId}`)
        .expect(200);

      expect(statusResponse.body.status).toBe('cancelled');
    });

    it('should handle validation errors', async () => {
      // Missing command
      await request(app)
        .post('/api/jobs')
        .send({})
        .expect(400);

      // Non-existent job
      await request(app)
        .get('/api/jobs/non-existent-id')
        .expect(404);
    });
  });

  describe('Database Integration', () => {
    it('should persist data correctly', () => {
      const db = new JobDatabase(testDbPath);

      try {
        // Create a job
        const jobId = `db-test-${Date.now()}`;
        const job: Job = db.createJob(jobId, '/prototype "database test"');

        expect(job.id).toBe(jobId);
        expect(job.status).toBe('pending');

        // Update job status
        db.updateJobStatus(jobId, 'running');
        const updatedJob = db.getJob(jobId);
        expect(updatedJob?.status).toBe('running');

        // Update job output
        const output = JSON.stringify([{ action: 'test' }]);
        db.updateJobOutput(jobId, output);
        const jobWithOutput = db.getJob(jobId);
        expect(jobWithOutput?.output).toBe(output);

        // List jobs
        const jobs: Job[] = db.getJobs(10, 0);
        const ourJob = jobs.find(j => j.id === jobId);
        expect(ourJob).toBeDefined();
        expect(ourJob?.output).toBe(output);
      } finally {
        db.close();
      }
    });

    it('should handle prototype management operations', () => {
      const db = new JobDatabase(testDbPath + '-prototypes');

      try {
        // Create a prototype
        const prototypeData = {
          id: 'integration-test-proto',
          title: 'Integration Test Prototype',
          description: 'A prototype for integration testing',
          tags: ['test', 'integration'],
          viewport: {
            responsive: true,
            targetPlatform: 'web'
          }
        };

        const prototype = db.createPrototype(prototypeData);
        expect(prototype.id).toBe(prototypeData.id);
        expect(prototype.title).toBe(prototypeData.title);
        expect(prototype.viewport.responsive).toBe(true);

        // Create iterations
        const iterationData = {
          prototype_id: prototype.id,
          version: 'v1',
          title: 'First Iteration',
          description: 'Initial prototype version',
          notes: 'Integration test iteration',
          states: [
            {
              id: 'empty',
              name: 'Empty State',
              description: 'Empty form state',
              props: { data: {} }
            }
          ]
        };

        const iteration = db.createIteration(iterationData);
        expect(iteration.prototype_id).toBe(prototype.id);
        expect(iteration.version).toBe('v1');
        expect(iteration.states).toHaveLength(1);

        // Test retrieval
        const retrievedPrototype = db.getPrototype(prototype.id);
        expect(retrievedPrototype.iterations).toHaveLength(1);
        expect(retrievedPrototype.iterations[0].version).toBe('v1');

        // Test iteration by version
        const iterationByVersion = db.getIterationByVersion(prototype.id, 'v1');
        expect(iterationByVersion).toBeDefined();
        expect(iterationByVersion.states).toHaveLength(1);

      } finally {
        db.close();
        // Clean up test database
        const prototypeTestDbPath = testDbPath + '-prototypes';
        if (fs.existsSync(prototypeTestDbPath)) {
          fs.unlinkSync(prototypeTestDbPath);
        }
      }
    });
  });

  describe('Prototype Management Integration', () => {
    it('should create and manage prototypes end-to-end', async () => {
      // Create a prototype
      const prototypeData = {
        id: 'integration-proto-1',
        title: 'Integration Test Prototype',
        description: 'End-to-end prototype test',
        tags: ['integration', 'test']
      };

      const createResponse = await request(app)
        .post('/api/prototypes')
        .send(prototypeData)
        .expect(201);

      expect(createResponse.body.id).toBe(prototypeData.id);
      expect(createResponse.body.title).toBe(prototypeData.title);

      // Retrieve the prototype
      const getResponse = await request(app)
        .get(`/api/prototypes/${prototypeData.id}`)
        .expect(200);

      expect(getResponse.body.id).toBe(prototypeData.id);

      // Update the prototype
      const updates = {
        title: 'Updated Integration Prototype',
        description: 'Updated description'
      };

      const updateResponse = await request(app)
        .put(`/api/prototypes/${prototypeData.id}`)
        .send(updates)
        .expect(200);

      expect(updateResponse.body.title).toBe(updates.title);
      expect(updateResponse.body.description).toBe(updates.description);

      // List all prototypes
      const listResponse = await request(app)
        .get('/api/prototypes')
        .expect(200);

      expect(Array.isArray(listResponse.body)).toBe(true);
      expect(listResponse.body.find((p: any) => p.id === prototypeData.id)).toBeDefined();

      // Delete the prototype
      await request(app)
        .delete(`/api/prototypes/${prototypeData.id}`)
        .expect(200);

      // Verify deletion
      await request(app)
        .get(`/api/prototypes/${prototypeData.id}`)
        .expect(404);
    });

    it('should manage iterations for prototypes', async () => {
      // Create a prototype first
      const prototypeData = {
        id: 'proto-with-iterations',
        title: 'Prototype with Iterations',
        description: 'Testing iteration management'
      };

      await request(app)
        .post('/api/prototypes')
        .send(prototypeData)
        .expect(201);

      // Create an iteration
      const iterationData = {
        version: 'v1',
        title: 'First Iteration',
        description: 'Initial version',
        notes: 'First implementation',
        states: [
          {
            id: 'default',
            name: 'Default State',
            description: 'Default component state'
          }
        ]
      };

      const createIterResponse = await request(app)
        .post(`/api/prototypes/${prototypeData.id}/iterations`)
        .send(iterationData)
        .expect(201);

      expect(createIterResponse.body.version).toBe('v1');
      expect(createIterResponse.body.prototype_id).toBe(prototypeData.id);

      // Get iterations for prototype
      const listIterResponse = await request(app)
        .get(`/api/prototypes/${prototypeData.id}/iterations`)
        .expect(200);

      expect(Array.isArray(listIterResponse.body)).toBe(true);
      expect(listIterResponse.body).toHaveLength(1);

      // Get specific iteration
      const getIterResponse = await request(app)
        .get(`/api/prototypes/${prototypeData.id}/iterations/v1`)
        .expect(200);

      expect(getIterResponse.body.version).toBe('v1');
      expect(getIterResponse.body.title).toBe(iterationData.title);
    });
  });

  describe('Enhanced Job System Integration', () => {
    it('should create prototype creation jobs', async () => {
      const createJobResponse = await request(app)
        .post('/api/prototypes/create-job')
        .send({ idea: 'todo list app' })
        .expect(201);

      expect(createJobResponse.body.id).toBeDefined();
      expect(createJobResponse.body.job_type).toBe('prototype-create');
      expect(createJobResponse.body.request).toBe('/prototype "todo list app"');
      
      const parameters = JSON.parse(createJobResponse.body.parameters);
      expect(parameters.idea).toBe('todo list app');
    });

    it('should create iteration jobs for existing prototypes', async () => {
      // Create a prototype first
      const prototypeData = {
        id: 'proto-for-iteration-job',
        title: 'Prototype for Iteration Job',
        description: 'Testing iteration job creation'
      };

      await request(app)
        .post('/api/prototypes')
        .send(prototypeData)
        .expect(201);

      // Create an iteration job
      const iterationJobResponse = await request(app)
        .post(`/api/prototypes/${prototypeData.id}/iterations/create-job`)
        .send({
          feedback: 'add validation to forms',
          version: 'v2',
          createIteration: true
        })
        .expect(201);

      expect(iterationJobResponse.body.id).toBeDefined();
      expect(iterationJobResponse.body.job_type).toBe('prototype-iterate');
      expect(iterationJobResponse.body.prototype_id).toBe(prototypeData.id);
      expect(iterationJobResponse.body.version).toBe('v2');
      
      const parameters = JSON.parse(iterationJobResponse.body.parameters);
      expect(parameters.feedback).toBe('add validation to forms');
      expect(parameters.createIteration).toBe(true);
    });

    it('should manage active jobs and job resumption', async () => {
      // Create a job
      const createResponse = await request(app)
        .post('/api/jobs')
        .send({ command: '/prototype "active job test"' })
        .expect(201);

      const jobId = createResponse.body.id;

      // Wait for job to start running
      await new Promise(resolve => setTimeout(resolve, 20));

      // Check active jobs
      const activeJobsResponse = await request(app)
        .get('/api/jobs/active')
        .expect(200);

      expect(Array.isArray(activeJobsResponse.body)).toBe(true);
      const activeJob = activeJobsResponse.body.find((job: any) => job.id === jobId);
      expect(activeJob).toBeDefined();
      expect(['pending', 'running']).toContain(activeJob.status);

      // Test job resumption
      const resumeResponse = await request(app)
        .post(`/api/jobs/${jobId}/resume`)
        .expect(200);

      expect(resumeResponse.body.job).toBeDefined();
      expect(resumeResponse.body.isActive).toBeDefined();
      expect(resumeResponse.body.message).toBeDefined();
    });

    it('should handle job metadata and filtering', async () => {
      // Create various types of jobs
      const prototypeJobResponse = await request(app)
        .post('/api/prototypes/create-job')
        .send({ idea: 'metadata test app' })
        .expect(201);

      const generalJobResponse = await request(app)
        .post('/api/jobs')
        .send({ command: 'general test command' })
        .expect(201);

      // Wait for jobs to process
      await new Promise(resolve => setTimeout(resolve, 100));

      // List all jobs and verify metadata
      const allJobsResponse = await request(app)
        .get('/api/jobs')
        .expect(200);

      const prototypeJob = allJobsResponse.body.find((job: any) => job.id === prototypeJobResponse.body.id);
      const generalJob = allJobsResponse.body.find((job: any) => job.id === generalJobResponse.body.id);

      expect(prototypeJob).toBeDefined();
      expect(prototypeJob.job_type).toBe('prototype-create');
      expect(prototypeJob.parameters).toBeDefined();

      expect(generalJob).toBeDefined();
      expect(generalJob.request).toBe('general test command');
    });
  });

  describe('End-to-End Prototype Workflow', () => {
    it('should complete a full prototype development cycle', async () => {
      // Step 1: Create a prototype via job
      const createJobResponse = await request(app)
        .post('/api/prototypes/create-job')
        .send({ idea: 'e2e workflow app' })
        .expect(201);

      const createJobId = createJobResponse.body.id;

      // Wait for job completion
      await new Promise(resolve => setTimeout(resolve, 100));

      // Verify job completed
      const completedJobResponse = await request(app)
        .get(`/api/jobs/${createJobId}`)
        .expect(200);

      expect(completedJobResponse.body.status).toBe('completed');

      // Step 2: Create the prototype record
      const prototypeData = {
        id: 'e2e-workflow-proto',
        title: 'E2E Workflow App',
        description: 'End-to-end workflow prototype',
        tags: ['e2e', 'workflow']
      };

      await request(app)
        .post('/api/prototypes')
        .send(prototypeData)
        .expect(201);

      // Step 3: Create first iteration
      const iterationV1 = {
        version: 'v1',
        title: 'Initial Implementation',
        description: 'Basic app structure',
        states: [
          { id: 'loading', name: 'Loading State', description: 'App loading' },
          { id: 'ready', name: 'Ready State', description: 'App ready for use' }
        ]
      };

      await request(app)
        .post(`/api/prototypes/${prototypeData.id}/iterations`)
        .send(iterationV1)
        .expect(201);

      // Step 4: Create iteration job for improvements
      const iterateJobResponse = await request(app)
        .post(`/api/prototypes/${prototypeData.id}/iterations/create-job`)
        .send({
          feedback: 'add error handling and better UX',
          version: 'v2',
          createIteration: true
        })
        .expect(201);

      // Wait for iteration job completion
      await new Promise(resolve => setTimeout(resolve, 100));

      // Step 5: Create second iteration based on feedback
      const iterationV2 = {
        version: 'v2',
        title: 'Enhanced Version',
        description: 'Added error handling and better UX',
        states: [
          { id: 'loading', name: 'Loading State', description: 'App loading with progress' },
          { id: 'ready', name: 'Ready State', description: 'App ready with enhanced UX' },
          { id: 'error', name: 'Error State', description: 'Error handling state' }
        ]
      };

      await request(app)
        .post(`/api/prototypes/${prototypeData.id}/iterations`)
        .send(iterationV2)
        .expect(201);

      // Step 6: Verify complete workflow
      const finalPrototypeResponse = await request(app)
        .get(`/api/prototypes/${prototypeData.id}`)
        .expect(200);

      expect(finalPrototypeResponse.body.id).toBe(prototypeData.id);

      const iterationsResponse = await request(app)
        .get(`/api/prototypes/${prototypeData.id}/iterations`)
        .expect(200);

      expect(iterationsResponse.body).toHaveLength(2);
      expect(iterationsResponse.body.find((i: any) => i.version === 'v1')).toBeDefined();
      expect(iterationsResponse.body.find((i: any) => i.version === 'v2')).toBeDefined();

      // Verify jobs were tracked properly
      const allJobsResponse = await request(app)
        .get('/api/jobs')
        .expect(200);

      const workflowJobs = allJobsResponse.body.filter((job: any) => 
        job.id === createJobId || job.id === iterateJobResponse.body.id
      );
      expect(workflowJobs).toHaveLength(2);
      expect(workflowJobs.every((job: any) => job.status === 'completed')).toBe(true);
    });
  });
});