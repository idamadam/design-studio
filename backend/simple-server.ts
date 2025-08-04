import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { SimpleClaudeRunner } from './simple-claude-runner';
import { SimpleDatabase } from './simple-database';
import { requireAuth, logAuthAttempts } from './auth-middleware';

// Load environment variables
dotenv.config();

const app = express();
const claude = new SimpleClaudeRunner();
const db = new SimpleDatabase();

// Configure CORS with environment-based origins
const allowedOrigins = process.env.ALLOWED_ORIGINS ? 
  process.env.ALLOWED_ORIGINS.split(',') : 
  ['http://localhost:3000', 'http://127.0.0.1:3000'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests in development)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      console.warn(`🚫 CORS blocked request from origin: ${origin}`);
      return callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(express.json());

// Add authentication logging for all requests
app.use(logAuthAttempts);

// Request logging middleware
app.use((req, _res, next) => {
  const timestamp = new Date().toISOString();
  const origin = req.get('Origin') || 'no-origin';
  console.log(`📨 [${timestamp}] ${req.method} ${req.path} - Origin: ${origin} - IP: ${req.ip}`);
  next();
});

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Create new prototype (PROTECTED)
app.post('/api/prototypes/create', requireAuth, async (req, res) => {
  const { idea } = req.body;
  
  if (!idea || typeof idea !== 'string') {
    return res.status(400).json({ error: 'Invalid idea' });
  }
  
  try {
    await claude.runCreate(idea, res);
    return;
  } catch (error) {
    console.error('Failed to create prototype:', error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Failed to create prototype' });
    }
    return;
  }
});

// Modify existing prototype (PROTECTED)
app.post('/api/prototypes/:id/modify', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { prompt } = req.body;
  
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Invalid prompt' });
  }
  
  try {
    await claude.runModify(id, prompt, res);
    return;
  } catch (error) {
    console.error('Failed to modify prototype:', error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Failed to modify prototype' });
    }
    return;
  }
});

// List all prototypes (PROTECTED)
app.get('/api/prototypes', requireAuth, async (_req, res) => {
  try {
    const prototypes = await db.getAllPrototypes();
    return res.json(prototypes);
  } catch (error) {
    console.error('Failed to get prototypes:', error);
    return res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

// Get single prototype (PROTECTED)
app.get('/api/prototypes/:id', requireAuth, async (req, res) => {
  try {
    const prototype = await db.getPrototype(req.params.id);
    
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    return res.json(prototype);
  } catch (error) {
    console.error('Failed to get prototype:', error);
    return res.status(500).json({ error: 'Failed to get prototype' });
  }
});

// Get prototype history (PROTECTED)
app.get('/api/prototypes/:id/history', requireAuth, async (req, res) => {
  try {
    const history = await db.getPrototypeHistory(req.params.id);
    return res.json(history);
  } catch (error) {
    console.error('Failed to get prototype history:', error);
    return res.status(500).json({ error: 'Failed to get prototype history' });
  }
});

// Get prototype history metadata (PROTECTED) - for version dropdown
app.get('/api/prototypes/:id/history/metadata', requireAuth, async (req, res) => {
  try {
    const metadata = await db.getPrototypeHistoryMetadata(req.params.id);
    return res.json(metadata);
  } catch (error) {
    console.error('Failed to get prototype history metadata:', error);
    if (error instanceof Error && error.message === 'Prototype not found') {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    return res.status(500).json({ error: 'Failed to get prototype history metadata' });
  }
});

// Get specific prototype version files (PROTECTED) - for version switching
app.get('/api/prototype-files/:versionId', requireAuth, async (req, res) => {
  try {
    const versionData = await db.getPrototypeFiles(req.params.versionId);
    
    if (!versionData) {
      return res.status(404).json({ error: 'Prototype files not found' });
    }
    
    return res.json(versionData);
  } catch (error) {
    console.error('Failed to get prototype files:', error);
    return res.status(500).json({ error: 'Failed to get prototype files' });
  }
});

const PORT = parseInt(process.env.PORT || '3001', 10);

// Create HTTP server with WebSocket support
const server = createServer(app);
const wss = new WebSocketServer({ server });

// WebSocket connection handling
wss.on('connection', (ws, _req) => {
  console.log('🔌 WebSocket connection established');
  
  // Handle WebSocket messages
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('📨 WebSocket message:', message.type);
      
      if (message.type === 'create_prototype') {
        await claude.runCreateWS(message.idea, ws);
      } else if (message.type === 'modify_prototype') {
        await claude.runModifyWS(message.prototypeId, message.prompt, ws);
      }
    } catch (error) {
      console.error('❌ WebSocket message error:', error);
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
    }
  });
  
  ws.on('close', () => {
    console.log('🔌 WebSocket connection closed');
  });
  
  ws.on('error', (error) => {
    console.error('❌ WebSocket error:', error);
  });
  
  // Send connection confirmation
  ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket established' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Simple server running on port ${PORT}`);
  console.log(`📍 Accessible at:`);
  console.log(`   - Local: http://localhost:${PORT}`);
  console.log(`   - Network: http://0.0.0.0:${PORT}`);
  console.log(`🔍 Health check: /health`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  db.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  db.close();
  process.exit(0);
});