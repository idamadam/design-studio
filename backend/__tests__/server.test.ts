import request from 'supertest';
import express, { Express, Request, Response } from 'express';
import { DatabaseJob } from '../types';

// Mock dependencies before importing server
jest.mock('../simple-jobs');
import SimpleJobManager from '../simple-jobs';

const MockSimpleJobManager = SimpleJobManager as jest.MockedClass<typeof SimpleJobManager>;

// Mock job manager interface
interface MockJobManager {
  createAndStartJob: jest.MockedFunction<any>;
  getJob: jest.MockedFunction<any>;
  getJobs: jest.MockedFunction<any>;
  stopJob: jest.MockedFunction<any>;
  cleanup: jest.MockedFunction<any>;
  getActiveJobs: jest.MockedFunction<any>;
  isJobActive: jest.MockedFunction<any>;
}

// Create test app with same routes as server
const app: Express = express();
app.use(express.json());

const mockJobManager: MockJobManager = {
  createAndStartJob: jest.fn().mockResolvedValue('test-job-id'),
  getJob: jest.fn(),
  getJobs: jest.fn(),
  stopJob: jest.fn().mockResolvedValue(undefined),
  cleanup: jest.fn(),
  getActiveJobs: jest.fn().mockReturnValue([]),
  isJobActive: jest.fn().mockReturnValue(false)
};

MockSimpleJobManager.mockImplementation(() => mockJobManager as any);

// Add routes from server.js
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/jobs', async (req: Request, res: Response): Promise<void> => {
  try {
    const { type, params } = req.body;
    
    if (!type || !params) {
      res.status(400).json({ error: 'type and params are required' });
      return;
    }

    // Mock job creation with typed format
    const jobId: string = await mockJobManager.createAndStartJob(`mocked-command-${type}`);
    const job: DatabaseJob = mockJobManager.getJob(jobId);
    res.status(201).json(job);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create job' });
  }
});

// Add active jobs route before the parameterized route
app.get('/api/jobs/active', (_req: Request, res: Response) => {
  try {
    const activeJobs = mockJobManager.getActiveJobs();
    res.json(activeJobs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get active jobs' });
  }
});

app.get('/api/jobs', (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    
    const jobs: DatabaseJob[] = mockJobManager.getJobs(limit, offset);
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to list jobs' });
  }
});

app.get('/api/jobs/:id', (req: Request, res: Response): void => {
  try {
    const job: DatabaseJob | null = mockJobManager.getJob(req.params.id);
    
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }

    res.json(job);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get job' });
  }
});

app.post('/api/jobs/stream', async (req: Request, res: Response): Promise<void> => {
  try {
    const { type, params } = req.body;
    
    if (!type || !params) {
      res.status(400).json({ error: 'type and params are required' });
      return;
    }

    const jobId: string = await mockJobManager.createAndStartJob(`mocked-command-${type}`);
    res.status(201).json({ jobId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create job' });
  }
});

// Add resume job route before stop route
app.post('/api/jobs/:id/resume', (req: Request, res: Response) => {
  try {
    const job = mockJobManager.getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const isActive = mockJobManager.isJobActive(req.params.id);
    
    return res.json({ 
      job,
      isActive,
      message: isActive ? 'Job is still running - you can subscribe to updates via WebSocket' : 'Job has completed'
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to resume job' });
  }
});

app.post('/api/jobs/:id/stop', async (req: Request, res: Response) => {
  try {
    await mockJobManager.stopJob(req.params.id);
    res.json({ message: 'Job stopped' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});



// Add prototype management routes
app.get('/api/prototypes', (_req: Request, res: Response) => {
  try {
    const prototypes = (mockJobManager as any)['db']?.getAllPrototypes() || [];
    return res.json(prototypes);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

app.get('/api/prototypes/:id', (req: Request, res: Response) => {
  try {
    const prototype = (mockJobManager as any)['db']?.getPrototype(req.params.id);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    return res.json(prototype);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to get prototype' });
  }
});

// Keep only DELETE for prototypes (simple CRUD operation)
app.delete('/api/prototypes/:id', (req: Request, res: Response) => {
  try {
    const existing = (mockJobManager as any)['db']?.getPrototype(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    (mockJobManager as any)['db']?.deletePrototype(req.params.id);
    return res.json({ message: 'Prototype deleted' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete prototype' });
  }
});

// Add iteration management routes
app.get('/api/prototypes/:id/iterations', (req: Request, res: Response) => {
  try {
    const prototype = (mockJobManager as any)['db']?.getPrototype(req.params.id);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    const iterations = (mockJobManager as any)['db']?.getIterationsByPrototype(req.params.id) || [];
    return res.json(iterations);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to get iterations' });
  }
});

app.get('/api/prototypes/:id/iterations/:version', (req: Request, res: Response) => {
  try {
    const iteration = (mockJobManager as any)['db']?.getIterationByVersion(req.params.id, req.params.version);
    if (!iteration) {
      return res.status(404).json({ error: 'Iteration not found' });
    }
    return res.json(iteration);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to get iteration' });
  }
});

// Keep only DELETE for iterations (simple CRUD operation)
app.delete('/api/prototypes/:id/iterations/:version', (req: Request, res: Response) => {
  try {
    const iteration = (mockJobManager as any)['db']?.getIterationByVersion(req.params.id, req.params.version);
    if (!iteration) {
      return res.status(404).json({ error: 'Iteration not found' });
    }
    
    (mockJobManager as any)['db']?.deleteIteration(iteration.id);
    return res.json({ message: 'Iteration deleted' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete iteration' });
  }
});

// Add specialized prototype job routes
app.post('/api/prototypes/create-job', async (req: Request, res: Response) => {
  try {
    const { idea } = req.body;
    
    if (!idea || typeof idea !== 'string' || idea.trim().length === 0) {
      return res.status(400).json({ error: 'Prototype idea is required' });
    }

    const command = `/prototype "${idea.trim()}"`;
    const jobId = await mockJobManager.createAndStartJob(
      command, 
      null, 
      'prototype-create', 
      undefined, 
      undefined, 
      { idea: idea.trim() }
    );
    
    const job = mockJobManager.getJob(jobId);
    return res.status(201).json(job);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create prototype job' });
  }
});

app.post('/api/prototypes/:id/iterations/create-job', async (req: Request, res: Response) => {
  try {
    const { version = 'v1', feedback, createIteration = false } = req.body;
    const prototypeId = req.params.id;
    
    if (!feedback || typeof feedback !== 'string' || feedback.trim().length === 0) {
      return res.status(400).json({ error: 'Feedback is required' });
    }

    const prototype = (mockJobManager as any)['db']?.getPrototype(prototypeId);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }

    const command = createIteration 
      ? `/iteration "${prototypeId}/${version} ${feedback}"`
      : `"${prototypeId}/${version} ${feedback}"`;
    
    const jobId = await mockJobManager.createAndStartJob(
      command, 
      null, 
      'prototype-iterate', 
      prototypeId, 
      version, 
      { feedback: feedback.trim(), createIteration }
    );
    
    const job = mockJobManager.getJob(jobId);
    return res.status(201).json(job);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create iteration job' });
  }
});

app.post('/api/prototypes/:id/feedback-job', async (req: Request, res: Response) => {
  try {
    const { version = 'v1', feedback, createIteration = false } = req.body;
    const prototypeId = req.params.id;
    
    if (!feedback || typeof feedback !== 'string' || feedback.trim().length === 0) {
      return res.status(400).json({ error: 'Feedback is required' });
    }

    const prototype = (mockJobManager as any)['db']?.getPrototype(prototypeId);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }

    const command = createIteration 
      ? `/iteration "${prototypeId}/${version} ${feedback}"`
      : `"${prototypeId}/${version} ${feedback}"`;
    
    const jobId = await mockJobManager.createAndStartJob(
      command, 
      null, 
      'prototype-feedback', 
      prototypeId, 
      version, 
      { feedback: feedback.trim(), createIteration }
    );
    
    return res.status(201).json({ jobId });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create feedback job' });
  }
});

describe('Server API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'ok',
        timestamp: expect.any(String)
      });
    });
  });

  describe('POST /api/jobs', () => {
    it('should create and start job successfully', async () => {
      const mockJob: Partial<DatabaseJob> = { id: 'test-job-id', status: 'running' };
      mockJobManager.createAndStartJob.mockResolvedValue('test-job-id');
      mockJobManager.getJob.mockReturnValue(mockJob);

      const response = await request(app)
        .post('/api/jobs')
        .send({ type: 'general', params: { command: 'test command' } })
        .expect(201);

      expect(mockJobManager.createAndStartJob).toHaveBeenCalledWith('mocked-command-general');
      expect(mockJobManager.getJob).toHaveBeenCalledWith('test-job-id');
      expect(response.body).toEqual(mockJob);
    });

    it('should return 400 if type and params are missing', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .send({})
        .expect(400);

      expect(response.body).toEqual({ error: 'type and params are required' });
      expect(mockJobManager.createAndStartJob).not.toHaveBeenCalled();
    });

    it('should handle job creation errors', async () => {
      mockJobManager.createAndStartJob.mockRejectedValue(new Error('Job creation failed'));

      const response = await request(app)
        .post('/api/jobs')
        .send({ type: 'general', params: { command: 'test command' } })
        .expect(500);

      expect(response.body).toEqual({ error: 'Failed to create job' });
    });
  });

  describe('GET /api/jobs/:id', () => {
    it('should return job by id', async () => {
      const mockJob: Partial<DatabaseJob> = { id: 'test-job-id', status: 'completed' };
      mockJobManager.getJob.mockReturnValue(mockJob);

      const response = await request(app)
        .get('/api/jobs/test-job-id')
        .expect(200);

      expect(mockJobManager.getJob).toHaveBeenCalledWith('test-job-id');
      expect(response.body).toEqual(mockJob);
    });

    it('should return 404 if job not found', async () => {
      mockJobManager.getJob.mockReturnValue(null);

      const response = await request(app)
        .get('/api/jobs/non-existent')
        .expect(404);

      expect(response.body).toEqual({ error: 'Job not found' });
    });
  });

  describe('GET /api/jobs', () => {
    it('should list jobs with default pagination', async () => {
      const mockJobs: Partial<DatabaseJob>[] = [{ id: 'job1' }, { id: 'job2' }];
      mockJobManager.getJobs.mockReturnValue(mockJobs);

      const response = await request(app)
        .get('/api/jobs')
        .expect(200);

      expect(mockJobManager.getJobs).toHaveBeenCalledWith(50, 0);
      expect(response.body).toEqual(mockJobs);
    });

    it('should handle custom pagination', async () => {
      const mockJobs: Partial<DatabaseJob>[] = [{ id: 'job1' }];
      mockJobManager.getJobs.mockReturnValue(mockJobs);

      const response = await request(app)
        .get('/api/jobs?limit=10&offset=20')
        .expect(200);

      expect(mockJobManager.getJobs).toHaveBeenCalledWith(10, 20);
      expect(response.body).toEqual(mockJobs);
    });
  });

  describe('POST /api/jobs/stream', () => {
    it('should create streaming job', async () => {
      mockJobManager.createAndStartJob.mockResolvedValue('stream-job-id');

      const response = await request(app)
        .post('/api/jobs/stream')
        .send({ type: 'prototype-create', params: { idea: 'todo app' } })
        .expect(201);

      expect(mockJobManager.createAndStartJob).toHaveBeenCalledWith('mocked-command-prototype-create');
      expect(response.body).toEqual({ jobId: 'stream-job-id' });
    });

    it('should return 400 if type and params are missing', async () => {
      const response = await request(app)
        .post('/api/jobs/stream')
        .send({})
        .expect(400);

      expect(response.body).toEqual({ error: 'type and params are required' });
    });
  });

  describe('POST /api/jobs/:id/stop', () => {
    it('should stop job successfully', async () => {
      const response = await request(app)
        .post('/api/jobs/test-job-id/stop')
        .expect(200);

      expect(mockJobManager.stopJob).toHaveBeenCalledWith('test-job-id');
      expect(response.body).toEqual({ message: 'Job stopped' });
    });

    it('should handle stop errors', async () => {
      mockJobManager.stopJob.mockRejectedValue(new Error('Stop failed'));

      const response = await request(app)
        .post('/api/jobs/test-job-id/stop')
        .expect(500);

      expect(response.body).toEqual({ error: 'Stop failed' });
    });
  });

  describe('GET /api/jobs/active', () => {
    it('should return active jobs', async () => {
      const mockActiveJobs = [{ id: 'active-job-1', status: 'running' }];
      mockJobManager.getActiveJobs.mockReturnValue(mockActiveJobs);

      const response = await request(app)
        .get('/api/jobs/active')
        .expect(200);

      expect(mockJobManager.getActiveJobs).toHaveBeenCalled();
      expect(response.body).toEqual(mockActiveJobs);
    });
  });

  describe('POST /api/jobs/:id/resume', () => {
    it('should resume active job', async () => {
      const mockJob = { id: 'test-job', status: 'running' };
      mockJobManager.getJob.mockReturnValue(mockJob);
      mockJobManager.isJobActive.mockReturnValue(true);

      const response = await request(app)
        .post('/api/jobs/test-job/resume')
        .expect(200);

      expect(mockJobManager.getJob).toHaveBeenCalledWith('test-job');
      expect(mockJobManager.isJobActive).toHaveBeenCalledWith('test-job');
      expect(response.body.job).toEqual(mockJob);
      expect(response.body.isActive).toBe(true);
    });

    it('should return 404 for non-existent job', async () => {
      mockJobManager.getJob.mockReturnValue(null);

      const response = await request(app)
        .post('/api/jobs/non-existent/resume')
        .expect(404);

      expect(response.body).toEqual({ error: 'Job not found' });
    });
  });

  describe('Prototype Management APIs', () => {
    let mockDb: any;

    beforeEach(() => {
      mockDb = {
        getAllPrototypes: jest.fn(),
        getPrototype: jest.fn(),
        createPrototype: jest.fn(),
        updatePrototype: jest.fn(),
        deletePrototype: jest.fn(),
        getIterationsByPrototype: jest.fn(),
        getIterationByVersion: jest.fn(),
        createIteration: jest.fn(),
        updateIteration: jest.fn(),
        deleteIteration: jest.fn(),
        getIteration: jest.fn()
      };
      (mockJobManager as any)['db'] = mockDb;
    });

    describe('GET /api/prototypes', () => {
      it('should return all prototypes', async () => {
        const mockPrototypes = [
          { id: 'proto1', title: 'Prototype 1' },
          { id: 'proto2', title: 'Prototype 2' }
        ];
        mockDb.getAllPrototypes.mockReturnValue(mockPrototypes);

        const response = await request(app)
          .get('/api/prototypes')
          .expect(200);

        expect(mockDb.getAllPrototypes).toHaveBeenCalled();
        expect(response.body).toEqual(mockPrototypes);
      });
    });

    describe('GET /api/prototypes/:id', () => {
      it('should return specific prototype', async () => {
        const mockPrototype = { id: 'proto1', title: 'Prototype 1' };
        mockDb.getPrototype.mockReturnValue(mockPrototype);

        const response = await request(app)
          .get('/api/prototypes/proto1')
          .expect(200);

        expect(mockDb.getPrototype).toHaveBeenCalledWith('proto1');
        expect(response.body).toEqual(mockPrototype);
      });

      it('should return 404 for non-existent prototype', async () => {
        mockDb.getPrototype.mockReturnValue(null);

        const response = await request(app)
          .get('/api/prototypes/non-existent')
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });

    describe('POST /api/prototypes', () => {
      it('should create new prototype', async () => {
        const prototypeData = {
          id: 'new-proto',
          title: 'New Prototype',
          description: 'A new prototype'
        };
        const createdPrototype = { ...prototypeData, created_at: Date.now() };
        mockDb.createPrototype.mockReturnValue(createdPrototype);

        const response = await request(app)
          .post('/api/prototypes')
          .send(prototypeData)
          .expect(201);

        expect(mockDb.createPrototype).toHaveBeenCalledWith(prototypeData);
        expect(response.body).toEqual(createdPrototype);
      });
    });

    describe('PUT /api/prototypes/:id', () => {
      it('should update existing prototype', async () => {
        const existingPrototype = { id: 'proto1', title: 'Old Title' };
        const updates = { title: 'New Title', description: 'Updated' };
        const updatedPrototype = { ...existingPrototype, ...updates };

        mockDb.getPrototype.mockReturnValue(existingPrototype);
        mockDb.getPrototype.mockReturnValueOnce(existingPrototype).mockReturnValueOnce(updatedPrototype);

        const response = await request(app)
          .put('/api/prototypes/proto1')
          .send(updates)
          .expect(200);

        expect(mockDb.updatePrototype).toHaveBeenCalledWith('proto1', updates);
        expect(response.body).toEqual(updatedPrototype);
      });

      it('should return 404 for non-existent prototype', async () => {
        mockDb.getPrototype.mockReturnValue(null);

        const response = await request(app)
          .put('/api/prototypes/non-existent')
          .send({ title: 'New Title' })
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });

    describe('DELETE /api/prototypes/:id', () => {
      it('should delete existing prototype', async () => {
        const existingPrototype = { id: 'proto1', title: 'To Delete' };
        mockDb.getPrototype.mockReturnValue(existingPrototype);

        const response = await request(app)
          .delete('/api/prototypes/proto1')
          .expect(200);

        expect(mockDb.deletePrototype).toHaveBeenCalledWith('proto1');
        expect(response.body).toEqual({ message: 'Prototype deleted' });
      });

      it('should return 404 for non-existent prototype', async () => {
        mockDb.getPrototype.mockReturnValue(null);

        const response = await request(app)
          .delete('/api/prototypes/non-existent')
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });
  });

  describe('Iteration Management APIs', () => {
    let mockDb: any;

    beforeEach(() => {
      mockDb = {
        getPrototype: jest.fn(),
        getIterationsByPrototype: jest.fn(),
        getIterationByVersion: jest.fn(),
        createIteration: jest.fn(),
        updateIteration: jest.fn(),
        deleteIteration: jest.fn(),
        getIteration: jest.fn()
      };
      (mockJobManager as any)['db'] = mockDb;
    });

    describe('GET /api/prototypes/:id/iterations', () => {
      it('should return iterations for existing prototype', async () => {
        const mockPrototype = { id: 'proto1', title: 'Prototype 1' };
        const mockIterations = [
          { id: 'iter1', version: 'v1', title: 'First' },
          { id: 'iter2', version: 'v2', title: 'Second' }
        ];
        
        mockDb.getPrototype.mockReturnValue(mockPrototype);
        mockDb.getIterationsByPrototype.mockReturnValue(mockIterations);

        const response = await request(app)
          .get('/api/prototypes/proto1/iterations')
          .expect(200);

        expect(mockDb.getIterationsByPrototype).toHaveBeenCalledWith('proto1');
        expect(response.body).toEqual(mockIterations);
      });

      it('should return 404 for non-existent prototype', async () => {
        mockDb.getPrototype.mockReturnValue(null);

        const response = await request(app)
          .get('/api/prototypes/non-existent/iterations')
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });

    describe('GET /api/prototypes/:id/iterations/:version', () => {
      it('should return specific iteration', async () => {
        const mockIteration = { id: 'iter1', version: 'v1', title: 'First' };
        mockDb.getIterationByVersion.mockReturnValue(mockIteration);

        const response = await request(app)
          .get('/api/prototypes/proto1/iterations/v1')
          .expect(200);

        expect(mockDb.getIterationByVersion).toHaveBeenCalledWith('proto1', 'v1');
        expect(response.body).toEqual(mockIteration);
      });

      it('should return 404 for non-existent iteration', async () => {
        mockDb.getIterationByVersion.mockReturnValue(null);

        const response = await request(app)
          .get('/api/prototypes/proto1/iterations/v999')
          .expect(404);

        expect(response.body).toEqual({ error: 'Iteration not found' });
      });
    });

    describe('POST /api/prototypes/:id/iterations', () => {
      it('should create new iteration', async () => {
        const mockPrototype = { id: 'proto1', title: 'Prototype 1' };
        const iterationData = { version: 'v1', title: 'First', description: 'First iteration' };
        const createdIteration = { ...iterationData, id: 'iter1', prototype_id: 'proto1' };
        
        mockDb.getPrototype.mockReturnValue(mockPrototype);
        mockDb.createIteration.mockReturnValue(createdIteration);

        const response = await request(app)
          .post('/api/prototypes/proto1/iterations')
          .send(iterationData)
          .expect(201);

        expect(mockDb.createIteration).toHaveBeenCalledWith({
          ...iterationData,
          prototype_id: 'proto1'
        });
        expect(response.body).toEqual(createdIteration);
      });

      it('should return 404 for non-existent prototype', async () => {
        mockDb.getPrototype.mockReturnValue(null);

        const response = await request(app)
          .post('/api/prototypes/non-existent/iterations')
          .send({ version: 'v1', title: 'Test' })
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });

    describe('PUT /api/prototypes/:id/iterations/:version', () => {
      it('should update existing iteration', async () => {
        const existingIteration = { id: 'iter1', version: 'v1', title: 'Old Title' };
        const updates = { title: 'New Title', description: 'Updated' };
        const updatedIteration = { ...existingIteration, ...updates };

        mockDb.getIterationByVersion.mockReturnValue(existingIteration);
        mockDb.getIteration.mockReturnValue(updatedIteration);

        const response = await request(app)
          .put('/api/prototypes/proto1/iterations/v1')
          .send(updates)
          .expect(200);

        expect(mockDb.updateIteration).toHaveBeenCalledWith('iter1', updates);
        expect(response.body).toEqual(updatedIteration);
      });

      it('should return 404 for non-existent iteration', async () => {
        mockDb.getIterationByVersion.mockReturnValue(null);

        const response = await request(app)
          .put('/api/prototypes/proto1/iterations/v999')
          .send({ title: 'New Title' })
          .expect(404);

        expect(response.body).toEqual({ error: 'Iteration not found' });
      });
    });

    describe('DELETE /api/prototypes/:id/iterations/:version', () => {
      it('should delete existing iteration', async () => {
        const existingIteration = { id: 'iter1', version: 'v1', title: 'To Delete' };
        mockDb.getIterationByVersion.mockReturnValue(existingIteration);

        const response = await request(app)
          .delete('/api/prototypes/proto1/iterations/v1')
          .expect(200);

        expect(mockDb.deleteIteration).toHaveBeenCalledWith('iter1');
        expect(response.body).toEqual({ message: 'Iteration deleted' });
      });

      it('should return 404 for non-existent iteration', async () => {
        mockDb.getIterationByVersion.mockReturnValue(null);

        const response = await request(app)
          .delete('/api/prototypes/proto1/iterations/v999')
          .expect(404);

        expect(response.body).toEqual({ error: 'Iteration not found' });
      });
    });
  });

  describe('Specialized Prototype Job APIs', () => {
    beforeEach(() => {
      mockJobManager.getJob.mockImplementation((id: string) => ({ id, status: 'pending' }));
    });

    describe('POST /api/prototypes/create-job', () => {
      it('should create prototype job', async () => {
        mockJobManager.createAndStartJob.mockResolvedValue('job-123');

        const response = await request(app)
          .post('/api/prototypes/create-job')
          .send({ idea: 'todo app' })
          .expect(201);

        expect(mockJobManager.createAndStartJob).toHaveBeenCalledWith(
          '/prototype "todo app"',
          null,
          'prototype-create',
          undefined,
          undefined,
          { idea: 'todo app' }
        );
        expect(response.body.id).toBe('job-123');
      });

      it('should return 400 for missing idea', async () => {
        const response = await request(app)
          .post('/api/prototypes/create-job')
          .send({})
          .expect(400);

        expect(response.body).toEqual({ error: 'Prototype idea is required' });
      });

      it('should return 400 for empty idea', async () => {
        const response = await request(app)
          .post('/api/prototypes/create-job')
          .send({ idea: '   ' })
          .expect(400);

        expect(response.body).toEqual({ error: 'Prototype idea is required' });
      });
    });

    describe('POST /api/prototypes/:id/iterations/create-job', () => {
      beforeEach(() => {
        const mockDb = {
          getPrototype: jest.fn().mockReturnValue({ id: 'proto1', title: 'Test Proto' })
        };
        (mockJobManager as any)['db'] = mockDb;
      });

      it('should create iteration job', async () => {
        mockJobManager.createAndStartJob.mockResolvedValue('job-456');

        const response = await request(app)
          .post('/api/prototypes/proto1/iterations/create-job')
          .send({ version: 'v2', feedback: 'add validation', createIteration: true })
          .expect(201);

        expect(mockJobManager.createAndStartJob).toHaveBeenCalledWith(
          '/iteration "proto1/v2 add validation"',
          null,
          'prototype-iterate',
          'proto1',
          'v2',
          { feedback: 'add validation', createIteration: true }
        );
        expect(response.body.id).toBe('job-456');
      });

      it('should return 404 for non-existent prototype', async () => {
        const mockDb = {
          getPrototype: jest.fn().mockReturnValue(null)
        };
        (mockJobManager as any)['db'] = mockDb;

        const response = await request(app)
          .post('/api/prototypes/non-existent/iterations/create-job')
          .send({ feedback: 'test feedback' })
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });

      it('should return 400 for missing feedback', async () => {
        const response = await request(app)
          .post('/api/prototypes/proto1/iterations/create-job')
          .send({})
          .expect(400);

        expect(response.body).toEqual({ error: 'Feedback is required' });
      });
    });

    describe('POST /api/prototypes/:id/feedback-job', () => {
      beforeEach(() => {
        const mockDb = {
          getPrototype: jest.fn().mockReturnValue({ id: 'proto1', title: 'Test Proto' })
        };
        (mockJobManager as any)['db'] = mockDb;
      });

      it('should create feedback job', async () => {
        mockJobManager.createAndStartJob.mockResolvedValue('job-789');

        const response = await request(app)
          .post('/api/prototypes/proto1/feedback-job')
          .send({ feedback: 'improve design' })
          .expect(201);

        expect(mockJobManager.createAndStartJob).toHaveBeenCalledWith(
          '"proto1/v1 improve design"',
          null,
          'prototype-feedback',
          'proto1',
          'v1',
          { feedback: 'improve design', createIteration: false }
        );
        expect(response.body).toEqual({ jobId: 'job-789' });
      });

      it('should return 404 for non-existent prototype', async () => {
        const mockDb = {
          getPrototype: jest.fn().mockReturnValue(null)
        };
        (mockJobManager as any)['db'] = mockDb;

        const response = await request(app)
          .post('/api/prototypes/non-existent/feedback-job')
          .send({ feedback: 'test feedback' })
          .expect(404);

        expect(response.body).toEqual({ error: 'Prototype not found' });
      });
    });
  });
});