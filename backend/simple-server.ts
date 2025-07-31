import express from 'express';
import cors from 'cors';
import { SimpleClaudeRunner } from './simple-claude-runner';
import { SimpleDatabase } from './simple-database';

const app = express();
const claude = new SimpleClaudeRunner();
const db = new SimpleDatabase();

app.use(cors());
app.use(express.json());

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

// Create new prototype
app.post('/api/prototypes/create', async (req, res) => {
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

// Modify existing prototype
app.post('/api/prototypes/:id/modify', async (req, res) => {
  const { id } = req.params;
  const { command } = req.body;
  
  if (!command || typeof command !== 'string') {
    return res.status(400).json({ error: 'Invalid command' });
  }
  
  try {
    await claude.runModify(id, command, res);
    return;
  } catch (error) {
    console.error('Failed to modify prototype:', error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Failed to modify prototype' });
    }
    return;
  }
});

// List all prototypes
app.get('/api/prototypes', async (_req, res) => {
  try {
    const prototypes = await db.getAllPrototypes();
    return res.json(prototypes);
  } catch (error) {
    console.error('Failed to get prototypes:', error);
    return res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

// Get single prototype
app.get('/api/prototypes/:id', async (req, res) => {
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

// Get prototype history (bonus endpoint)
app.get('/api/prototypes/:id/history', async (req, res) => {
  try {
    const history = await db.getPrototypeHistory(req.params.id);
    return res.json(history);
  } catch (error) {
    console.error('Failed to get prototype history:', error);
    return res.status(500).json({ error: 'Failed to get prototype history' });
  }
});

const PORT = parseInt(process.env.PORT || '3001', 10);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Simple server running on port ${PORT}`);
  console.log(`📍 Accessible at:`);
  console.log(`   - Local: http://localhost:${PORT}`);
  console.log(`   - Network: http://0.0.0.0:${PORT}`);
  console.log(`🔍 Health check: /health`);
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