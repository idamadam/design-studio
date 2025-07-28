const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
app.use(cors());
app.use(express.json());

// Initialize database
const db = new Database('prototypes.db');

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// List all prototypes
app.get('/api/prototypes', (req, res) => {
  try {
    const stmt = db.prepare('SELECT id, title, description, created_at, updated_at FROM prototypes ORDER BY updated_at DESC');
    const prototypes = stmt.all();
    res.json(prototypes);
  } catch (error) {
    console.error('Failed to get prototypes:', error);
    res.status(500).json({ error: 'Failed to get prototypes' });
  }
});

// Get single prototype
app.get('/api/prototypes/:id', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM prototypes WHERE id = ?');
    const result = stmt.get(req.params.id);
    
    if (!result) {
      return res.status(404).json({ error: 'Prototype not found' });
    }
    
    // Parse files_json if present
    if (result.files_json) {
      result.files = JSON.parse(result.files_json);
    }
    
    res.json(result);
  } catch (error) {
    console.error('Failed to get prototype:', error);
    res.status(500).json({ error: 'Failed to get prototype' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Test server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  db.close();
  process.exit(0);
});