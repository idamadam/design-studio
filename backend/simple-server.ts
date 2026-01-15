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
const db = new SimpleDatabase(); // Will use DB_PATH env var if set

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

// NOTE: Prototype creation and modification now handled via WebSocket
// See WebSocket connection handling below for streaming operations

// List all prototypes (PROTECTED)
app.get('/api/prototypes', requireAuth, async (req, res) => {
  try {
    const prototypes = await db.getAllPrototypes(req.auth?.effectiveUserId);
    return res.json(prototypes);
  } catch (error) {
    console.error('Failed to get prototypes:', error);
    return res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

// Get single prototype (PROTECTED)
app.get('/api/prototypes/:id', requireAuth, async (req, res) => {
  try {
    const id = req.params.id as string;
    const prototype = await db.getPrototype(id, req.auth?.effectiveUserId);
    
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
    const id = req.params.id as string;
    const history = await db.getPrototypeHistory(id);
    return res.json(history);
  } catch (error) {
    console.error('Failed to get prototype history:', error);
    return res.status(500).json({ error: 'Failed to get prototype history' });
  }
});

// Get prototype history metadata (PROTECTED) - for version dropdown
app.get('/api/prototypes/:id/history/metadata', requireAuth, async (req, res) => {
  try {
    const id = req.params.id as string;
    const metadata = await db.getPrototypeHistoryMetadata(id);
    return res.json(metadata);
  } catch (error) {
    console.error('Failed to get prototype history metadata:', error);
    if (error instanceof Error && error.message === 'Prototype not found') {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    return res.status(500).json({ error: 'Failed to get prototype history metadata' });
  }
});

// Get conversation history for Phase 3 (PROTECTED) - for conversation UI
app.get('/api/prototypes/:id/conversation-history', requireAuth, async (req, res) => {
  try {
    const id = req.params.id as string;
    const conversationHistory = await db.getConversationHistory(id);
    return res.json(conversationHistory);
  } catch (error) {
    console.error('Failed to get conversation history:', error);
    return res.status(500).json({ error: 'Failed to get conversation history' });
  }
});

// Get user usage stats (PROTECTED)
app.get('/api/user/usage', requireAuth, async (req, res) => {
  try {
    const userId = req.auth!.effectiveUserId;
    
    // Get today's spending
    const todaySpent = await db.getUserDailyCost(userId);
    
    // Get this month's spending
    const monthSpent = await db.getUserMonthlyCost(userId);
    
    return res.json({
      totalSpentToday: parseFloat(todaySpent.toFixed(2)),
      totalSpentMonth: parseFloat(monthSpent.toFixed(2))
    });
  } catch (error) {
    console.error('Failed to get user usage:', error);
    return res.status(500).json({ error: 'Failed to get user usage' });
  }
});

// Get specific prototype version files (PROTECTED) - for version switching
app.get('/api/prototype-files/:versionId', requireAuth, async (req, res) => {
  try {
    const versionId = req.params.versionId as string;
    const versionData = await db.getPrototypeFiles(versionId);
    
    if (!versionData) {
      return res.status(404).json({ error: 'Prototype files not found' });
    }
    
    return res.json(versionData);
  } catch (error) {
    console.error('Failed to get prototype files:', error);
    return res.status(500).json({ error: 'Failed to get prototype files' });
  }
});

// Get compiled modules for a prototype (PROTECTED) - for modern renderer
app.get('/api/prototypes/:id/compiled', requireAuth, async (req, res) => {
  try {
    const { compileModules } = await import('./compiled-modules');
    await compileModules(req, res);
  } catch (error) {
    console.error('Failed to compile modules:', error);
    res.status(500).json({ error: 'Failed to compile modules' });
  }
});

// Get compiled modules for a specific version (PROTECTED) - for historical version viewing
app.get('/api/versions/:id/compiled', requireAuth, async (req, res) => {
  try {
    const { compileModulesForVersion } = await import('./compiled-modules');
    await compileModulesForVersion(req, res);
  } catch (error) {
    console.error('Failed to compile modules for version:', error);
    res.status(500).json({ error: 'Failed to compile modules for version' });
  }
});

// Get all users for admin masquerade dropdown (ADMIN ONLY)
app.get('/api/admin/users', requireAuth, async (req, res) => {
  try {
    // Check if user is admin
    if (!req.auth?.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const users = await db.getAllUsers();
    return res.json(users);
  } catch (error) {
    console.error('Failed to get users:', error);
    return res.status(500).json({ error: 'Failed to get users' });
  }
});

// PUBLIC API ENDPOINTS - No authentication required
// Get prototype data for public sharing (latest version only)
app.get('/api/public/prototypes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get prototype without user filtering (public access)
    const prototype = await db.getPrototype(id);
    
    if (!prototype) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    // Return only the data needed for rendering (no user info, no edit capabilities)
    const publicPrototype = {
      id: prototype.id,
      title: prototype.title,
      description: prototype.description,
      files: prototype.files,
      compiled_js: prototype.compiled_js,
      compiled_css: prototype.compiled_css,
      design_system: prototype.design_system || 'default'
    };
    
    return res.json(publicPrototype);
  } catch (error) {
    console.error('Failed to get public prototype:', error);
    return res.status(500).json({ error: 'Failed to get prototype' });
  }
});

const PORT = parseInt(process.env.PORT || '3001', 10);

// Create HTTP server with WebSocket support
const server = createServer(app);
const wss = new WebSocketServer({ server });

// WebSocket connection handling
wss.on('connection', (ws, req) => {
  console.log('🔌 WebSocket connection established');
  
  // Handle WebSocket messages
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('📨 WebSocket message:', message.type);
      
      // Extract Clerk token and get user ID
      let userId: string | null = null;
      let sessionId: string | null = null;
      
      try {
        const token = message.token || req.headers.authorization?.replace('Bearer ', '');
        if (token) {
          const { verifyToken } = await import('@clerk/backend');
          const decoded = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY!,
          });
          userId = decoded.sub;
          sessionId = decoded.sid;
        }
      } catch (authError) {
        console.warn('🔒 WebSocket auth failed:', authError instanceof Error ? authError.message : 'Unknown error');
        // Continue without user ID for now (could be made stricter)
      }
      
      if (message.type === 'create_prototype') {
        // For creation, use the authenticated user ID (not masquerading allowed for creation)
        const theme = message.theme || 'default';
        const images = message.images || []; // Optional images array
        await claude.runCreateWS(message.idea, ws, userId, sessionId, theme, images);
      } else if (message.type === 'modify_prototype') {
        // For modification, use the authenticated user ID (not masquerading allowed for modification)
        const images = message.images || []; // Optional images array
        await claude.runModifyWS(message.prototypeId, message.prompt, ws, userId, sessionId, images);
      } else if (message.type === 'retry_with_error') {
        // Handle retry with error context for intelligent fixes
        await claude.runRetryWithError(message.prototypeId, message.errorContext, ws, userId, sessionId);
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