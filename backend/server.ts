import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { WebSocket, WebSocketServer } from 'ws';
import http from 'http';
import { randomUUID } from 'crypto';
import SimpleJobManager from './simple-jobs';
import WebSocketManager from './websocket-manager';
import { CreateJobRequest, WebSocketMessage, CreateJobRequestSchema } from './types';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Initialize job manager and WebSocket manager
const wsManager = new WebSocketManager();
const jobManager = new SimpleJobManager(wsManager);

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Create and start a job immediately (typed job requests only)
app.post('/api/jobs', async (req: Request<{}, any, CreateJobRequest>, res: Response) => {
  try {
    // Validate request body with Zod
    const validationResult = CreateJobRequestSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Invalid request body', 
        details: validationResult.error.issues 
      });
    }
    
    const { type, params } = validationResult.data;
    
    let jobCommand: string;
    let prototypeId: string | undefined;
    let version: string | undefined;
    
    switch (type) {
      case 'prototype-create':
        jobCommand = `/prototype "${params.idea}"`;
        break;
        
      case 'prototype-iterate':
        prototypeId = params.prototypeId;
        version = params.version || 'v1';
        jobCommand = params.createIteration 
          ? `/iteration "${prototypeId}/${version} ${params.feedback}"`
          : `"${prototypeId}/${version} ${params.feedback}"`;
        break;
        
      case 'prototype-modify':
        prototypeId = params.prototypeId;
        version = params.version || 'v1';
        jobCommand = `/modify "${prototypeId}/${version} ${JSON.stringify(params.changes)}"`;
        break;
        
      case 'general':
      case 'prototype-feedback':
        // For general and feedback jobs, expect a command parameter
        jobCommand = (params as any).command || JSON.stringify(params);
        break;
        
      default:
        return res.status(400).json({ error: `Unsupported job type: ${type}` });
    }
    
    const jobId = await jobManager.createAndStartJob(jobCommand, null, type, prototypeId, version, params);
    const job = jobManager.getJob(jobId);
    
    if (!job) {
      return res.status(500).json({ error: 'Failed to retrieve created job' });
    }
    
    return res.status(201).json({ job, message: 'Job created successfully' });
  } catch (err) {
    console.error('Error creating job:', err);
    return res.status(500).json({ error: 'Failed to create job' });
  }
});

// Get active jobs (jobs still running) - MUST be before /:id route
app.get('/api/jobs/active', (_req: Request, res: Response) => {
  try {
    const activeJobs = jobManager.getActiveJobs();
    res.json(activeJobs);
  } catch (err) {
    console.error('Error getting active jobs:', err);
    res.status(500).json({ error: 'Failed to get active jobs' });
  }
});

// Get job by ID
app.get('/api/jobs/:id', (req: Request, res: Response) => {
  try {
    const job = jobManager.getJob(req.params.id);
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    return res.json(job);
  } catch (err) {
    console.error('Error getting job:', err);
    return res.status(500).json({ error: 'Failed to get job' });
  }
});

// List jobs
app.get('/api/jobs', (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    
    const jobs = jobManager.getJobs(limit, offset);
    res.json(jobs);
  } catch (err) {
    console.error('Error listing jobs:', err);
    res.status(500).json({ error: 'Failed to list jobs' });
  }
});

// Create job with WebSocket streaming
app.post('/api/jobs/stream', async (req: Request<{}, any, CreateJobRequest>, res: Response) => {
  try {
    // Validate request body with Zod
    const validationResult = CreateJobRequestSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Invalid request body', 
        details: validationResult.error.issues 
      });
    }
    
    const { type, params } = validationResult.data;
    
    let jobCommand: string;
    let prototypeId: string | undefined;
    let version: string | undefined;
    
    switch (type) {
      case 'prototype-create':
        jobCommand = `/prototype "${params.idea}"`;
        break;
        
      case 'prototype-iterate':
        prototypeId = params.prototypeId;
        version = params.version || 'v1';
        jobCommand = params.createIteration 
          ? `/iteration "${prototypeId}/${version} ${params.feedback}"`
          : `"${prototypeId}/${version} ${params.feedback}"`;
        break;
        
      case 'prototype-modify':
        prototypeId = params.prototypeId;
        version = params.version || 'v1';
        jobCommand = `/modify "${prototypeId}/${version} ${JSON.stringify(params.changes)}"`;
        break;
        
      case 'general':
      case 'prototype-feedback':
        // For general and feedback jobs, expect a command parameter
        jobCommand = (params as any).command || JSON.stringify(params);
        break;
        
      default:
        return res.status(400).json({ error: `Unsupported job type: ${type}` });
    }

    // Return job ID immediately, WebSocket will handle streaming
    const jobId = await jobManager.createAndStartJob(jobCommand, null, type, prototypeId, version, params);
    return res.status(201).json({ jobId });
  } catch (err) {
    console.error('Error creating streaming job:', err);
    return res.status(500).json({ error: 'Failed to create job' });
  }
});

// Stop a job
app.post('/api/jobs/:id/stop', async (req: Request, res: Response) => {
  try {
    await jobManager.stopJob(req.params.id);
    res.json({ message: 'Job stopped' });
  } catch (err) {
    console.error('Error stopping job:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

// Resume job (connect to existing job for updates)
app.post('/api/jobs/:id/resume', (req: Request, res: Response) => {
  try {
    const job = jobManager.getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check if job is still active
    const isActive = jobManager.isJobActive(req.params.id);
    
    return res.json({ 
      job,
      isActive,
      message: isActive ? 'Job is still running - you can subscribe to updates via WebSocket' : 'Job has completed'
    });
  } catch (err) {
    console.error('Error resuming job:', err);
    return res.status(500).json({ error: 'Failed to resume job' });
  }
});


// Prototype Management APIs

// Read-only prototype endpoints (kept as per ADR)
// Get all prototypes
app.get('/api/prototypes', (_req: Request, res: Response) => {
  try {
    const prototypes = jobManager['db'].getAllPrototypes();
    return res.json(prototypes);
  } catch (err) {
    console.error('Error getting prototypes:', err);
    return res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

// Get prototype by ID
app.get('/api/prototypes/:id', (req: Request, res: Response) => {
  try {
    const prototype = jobManager['db'].getPrototype(req.params.id);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    return res.json(prototype);
  } catch (err) {
    console.error('Error getting prototype:', err);
    return res.status(500).json({ error: 'Failed to get prototype' });
  }
});

// Read-only iteration endpoints (kept as per ADR)
// Get all iterations for a prototype
app.get('/api/prototypes/:id/iterations', (req: Request, res: Response) => {
  try {
    const prototype = jobManager['db'].getPrototype(req.params.id);
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    const iterations = jobManager['db'].getIterationsByPrototype(req.params.id);
    return res.json(iterations);
  } catch (err) {
    console.error('Error getting iterations:', err);
    return res.status(500).json({ error: 'Failed to get iterations' });
  }
});

// Get specific iteration by version
app.get('/api/prototypes/:id/iterations/:version', (req: Request, res: Response) => {
  try {
    const iteration = jobManager['db'].getIterationByVersion(req.params.id, req.params.version);
    if (!iteration) {
      return res.status(404).json({ error: 'Iteration not found' });
    }
    return res.json(iteration);
  } catch (err) {
    console.error('Error getting iteration:', err);
    return res.status(500).json({ error: 'Failed to get iteration' });
  }
});

// Delete prototype (simple CRUD operation)
app.delete('/api/prototypes/:id', (req: Request, res: Response) => {
  try {
    const existing = jobManager['db'].getPrototype(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    jobManager['db'].deletePrototype(req.params.id);
    return res.json({ message: 'Prototype deleted' });
  } catch (err) {
    console.error('Error deleting prototype:', err);
    return res.status(500).json({ error: 'Failed to delete prototype' });
  }
});

// Delete iteration (simple CRUD operation)
app.delete('/api/prototypes/:id/iterations/:version', (req: Request, res: Response) => {
  try {
    const iteration = jobManager['db'].getIterationByVersion(req.params.id, req.params.version);
    if (!iteration) {
      return res.status(404).json({ error: 'Iteration not found' });
    }
    
    jobManager['db'].deleteIteration(iteration.id);
    return res.json({ message: 'Iteration deleted' });
  } catch (err) {
    console.error('Error deleting iteration:', err);
    return res.status(500).json({ error: 'Failed to delete iteration' });
  }
});


// WebSocket connection handling with subscriptions
wss.on('connection', (ws: WebSocket) => {
  const clientId = randomUUID();
  wsManager.addClient(ws, clientId);
  
  // Send client ID to client
  wsManager.sendToClient(clientId, {
    type: 'client-connected',
    clientId,
    timestamp: Date.now()
  });

  ws.on('message', async (message: Buffer) => {
    try {
      const data: WebSocketMessage = JSON.parse(message.toString());
      
      switch (data.type) {
        case 'start-job':
          if (data.data) {
            // Validate WebSocket job data with Zod
            const validationResult = CreateJobRequestSchema.safeParse(data.data);
            
            if (!validationResult.success) {
              ws.send(JSON.stringify({ 
                type: 'error', 
                data: { error: 'Invalid job request', details: validationResult.error.issues } 
              }));
              return;
            }
            
            const { type: jobType, params } = validationResult.data;
            
            // Convert to command format (same logic as REST API)
            let jobCommand: string;
            let prototypeId: string | undefined;
            let version: string | undefined;
            
            switch (jobType) {
              case 'prototype-create':
                jobCommand = `/prototype "${params.idea}"`;
                break;
                
              case 'prototype-iterate':
                prototypeId = params.prototypeId;
                version = params.version || 'v1';
                jobCommand = params.createIteration 
                  ? `/iteration "${prototypeId}/${version} ${params.feedback}"`
                  : `"${prototypeId}/${version} ${params.feedback}"`;
                break;
                
              case 'prototype-modify':
                prototypeId = params.prototypeId;
                version = params.version || 'v1';
                jobCommand = `/modify "${prototypeId}/${version} ${JSON.stringify(params.changes)}"`;
                break;
                
              case 'general':
              case 'prototype-feedback':
                // For general and feedback jobs, expect a command parameter
                jobCommand = (params as any).command || JSON.stringify(params);
                break;
                
              default:
                ws.send(JSON.stringify({ type: 'error', data: { error: `Unsupported job type: ${jobType}` } }));
                return;
            }
            
            console.log(`Starting job with WebSocket streaming: ${jobCommand}`);
            try {
              const jobId = await jobManager.createAndStartJob(jobCommand, ws, jobType, prototypeId, version, params);
              
              // Auto-subscribe client to the job they started
              wsManager.subscribeToJob(clientId, jobId);
              
              wsManager.sendToClient(clientId, { type: 'job-started', jobId, timestamp: Date.now() });
            } catch (error) {
              console.error('Error starting job:', error);
              ws.send(JSON.stringify({ type: 'error', data: { error: 'Failed to start job' } }));
            }
          } else {
            ws.send(JSON.stringify({ type: 'error', data: { error: 'start-job requires type and params fields' } }));
          }
          break;

        case 'subscribe':
          if (data.jobId) {
            const success = wsManager.subscribeToJob(clientId, data.jobId);
            wsManager.sendToClient(clientId, {
              type: 'subscribed',
              jobId: data.jobId,
              data: { success },
              timestamp: Date.now()
            });
          }
          break;

        case 'unsubscribe':
          if (data.jobId) {
            const success = wsManager.unsubscribeFromJob(clientId, data.jobId);
            wsManager.sendToClient(clientId, {
              type: 'unsubscribed',
              jobId: data.jobId,
              data: { success },
              timestamp: Date.now()
            });
          }
          break;

        default:
          wsManager.sendToClient(clientId, {
            type: 'error',
            data: { error: 'Unknown message type' },
            timestamp: Date.now()
          });
      }
    } catch (err) {
      console.error('WebSocket message error:', err);
      wsManager.sendToClient(clientId, {
        type: 'error',
        data: { error: 'Invalid message format' },
        timestamp: Date.now()
      });
    }
  });

  ws.on('close', () => {
    wsManager.removeClient(clientId);
  });

  ws.on('error', (err: Error) => {
    console.error('WebSocket error:', err);
    wsManager.removeClient(clientId);
  });
});

// Start the server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server running on ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await jobManager.cleanup();
  wsManager.cleanup();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down...');
  await jobManager.cleanup();
  wsManager.cleanup();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});