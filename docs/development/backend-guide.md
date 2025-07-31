# Backend Development Guide

The Design Studio backend is a Node.js/TypeScript Express server that provides direct Claude execution with real-time streaming (Phase 1 of radical simplification completed).

**Related**: [Getting Started](../getting-started.md), [Radical Simplification](../decisions/adr-004-unified-database-architecture.md)

## Simplified Architecture Overview

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │  Simple Backend │    │   Temp          │
│   Fetch + SSE   │◄──►│   4 Endpoints   │◄──►│   Claude CLI    │
│   Streaming     │    │   Direct Exec   │    │   Process       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                    ┌─────────────────┐
                    │   SQLite DB     │
                    │   2 Tables      │
                    │   prototypes +  │
                    │   history       │
                    └─────────────────┘
```

### Core Components (Simplified)

- **Direct Claude Execution**: No job queues, spawn Claude CLI directly with SSE
- **Server-Sent Events**: Real-time streaming output from Claude commands
- **Simple Database**: 2-table SQLite schema storing component code directly
- **4 Essential Endpoints**: Create, modify, list, get prototypes
- **Temporary Workspaces**: Auto-cleanup after each Claude operation

### Key Files

- `simple-claude-runner.ts` - Direct Claude CLI execution with SSE streaming
- `simple-server.ts` - Express server with 4 endpoints
- `simple-database.ts` - 2-table SQLite database layer
- `scripts/migrate-to-simple.ts` - Migration from complex to simple schema

## Quick Start

### Prerequisites
- Node.js 18+
- Claude Code CLI installed and configured
- SQLite (included with Node.js)

### Setup
```bash
cd backend
npm install

# Build TypeScript files
npm run build

# Start simplified server
npm run start:simple    # Production (compiled)
npm run dev:simple      # Development (ts-node)

# Start legacy server (will be removed in Phase 4)
npm run dev             # Legacy complex system
```

### Environment Configuration
```bash
# .env (optional for development)
PORT=3001
# No additional config needed for simplified system
```

### Database Migration
If migrating from the complex system:
```bash
# Creates backup and migrates to simplified schema
npx ts-node scripts/migrate-to-simple.ts

# Verify migration
sqlite3 prototypes.db "SELECT COUNT(*) FROM prototypes;"
```

### Verify Setup
```bash
# Test API health
curl http://localhost:3001/health
# Should return: {"status":"ok","timestamp":"..."}

# Test list prototypes
curl http://localhost:3001/api/prototypes
# Should return: [{"id":"...", "title":"...", ...}]

# Test get single prototype
curl http://localhost:3001/api/prototypes/{id}
# Should return prototype with component_code
```

## API Reference (Simplified)

### Prototype Management

#### Create Prototype with Streaming
```http
POST /api/prototypes/create
Content-Type: application/json
Accept: text/event-stream

{
  "idea": "A modern contact form with validation"
}
```

**Response**: Server-Sent Events stream with real-time Claude output
```
data: {"type": "output", "message": "Creating prototype..."}
data: {"type": "complete", "id": "uuid-here"}
```

#### Modify Prototype with Streaming
```http
POST /api/prototypes/{id}/modify
Content-Type: application/json
Accept: text/event-stream

{
  "command": "Add dark mode toggle"
}
```

**Response**: Server-Sent Events stream with modification progress

#### List All Prototypes
```http
GET /api/prototypes
```

**Response**: Array of prototypes with metadata (no component code)
```json
[
  {
    "id": "starter-form",
    "title": "Starter Form", 
    "description": "A clean, modern web form with validation",
    "created_at": "2025-01-15T10:30:00Z",
    "updated_at": "2025-01-15T11:45:00Z"
  }
]
```

#### Get Single Prototype
```http
GET /api/prototypes/{id}
```

**Response**: Full prototype including component code and files
```json
{
  "id": "starter-form",
  "title": "Starter Form",
  "description": "A clean, modern web form with validation", 
  "component_code": "export default function StarterForm() { ... }",
  "files": {
    "current.tsx": "export default function StarterForm() { ... }",
    "components/Button.tsx": "import React from 'react'...",
    "utils/validation.ts": "export const validateEmail = ..."
  },
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T11:45:00Z"
}
```

#### Get Prototype History (Bonus)
```http
GET /api/prototypes/{id}/history
```

**Response**: Array of modification history entries

### Server-Sent Events (SSE)

The create and modify endpoints use SSE for real-time streaming:

```javascript
// Frontend SSE handling example
const response = await fetch('/api/prototypes/create', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ idea: 'A todo app' })
});

const reader = response.body.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  
  const chunk = decoder.decode(value);
  const lines = chunk.split('\n');
  
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const data = JSON.parse(line.slice(6));
      console.log(data.type, data.message);
    }
  }
}
```

**SSE Message Types:**
- `output` - Claude command output
- `error` - Error messages  
- `complete` - Operation completed with prototype ID
- `failed` - Operation failed

## Database Schema (Simplified)

The backend uses SQLite with a radically simplified 2-table schema:

### Prototypes Table
```sql
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  component_code TEXT NOT NULL,    -- Main TSX component code
  files_json TEXT,                 -- JSON object containing all workspace files
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Multi-File Support**: The `files_json` column stores a JSON object containing all files from Claude's workspace:

```json
{
  "current.tsx": "export default function Component() {...}",
  "components/Button.tsx": "import React from 'react'...",
  "utils/helpers.ts": "export const formatDate = ...",
  "styles/component.css": ".container { margin: 0 auto; }"
}
```

This enables Claude to work with a complete file structure (components/, utils/, styles/) while maintaining the simple 2-table architecture.

### Prototype History Table
```sql
CREATE TABLE prototype_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prototype_id TEXT NOT NULL,
  command TEXT,                    -- The modification command that was run
  component_code TEXT NOT NULL,   -- The resulting component code
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
);
```

### Database Operations

Simple, direct database operations with prepared statements:

```typescript
// Example: Save new prototype with multi-file support
async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>): Promise<void> {
  const stmt = this.db.prepare(`
    INSERT OR REPLACE INTO prototypes (id, title, description, component_code, files_json, updated_at)
    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `);
  
  const filesJson = files ? JSON.stringify(files) : null;
  stmt.run(id, title, description || '', code, filesJson);
}

// Example: Get prototype with component code and files
async getPrototype(id: string): Promise<any> {
  const stmt = this.db.prepare('SELECT * FROM prototypes WHERE id = ?');
  const result = stmt.get(id) as any;
  if (result && result.files_json) {
    result.files = JSON.parse(result.files_json);
  }
  return result;
}
```

### Migration from Complex System

To migrate from the old complex system:

```bash
# Backup existing data
cp jobs.db jobs.db.backup

# Run migration script  
npx ts-node scripts/migrate-to-simple.ts

# Verify migration
sqlite3 prototypes.db "SELECT COUNT(*) FROM prototypes;"
```

### Prototype Migration from File System

To import existing prototypes from `ui/prototypes/` directory into the database:

```bash
# Navigate to backend directory
cd backend

# Ensure database schema is up to date (add files_json column if needed)
sqlite3 prototypes.db "ALTER TABLE prototypes ADD COLUMN files_json TEXT;"

# Run prototype migration script
npx ts-node migrate-prototypes.ts

# Verify imported prototypes
sqlite3 prototypes.db "SELECT id, title, LENGTH(files_json) as files_size FROM prototypes;"
```

**Migration Features:**
- **Multi-File Support**: Automatically collects all text files from prototype directories
- **Smart Metadata**: Extracts titles and descriptions from `concept.md` and `metadata.ts`
- **File Structure**: Preserves directory structure (components/, utils/, etc.)
- **Error Handling**: Graceful handling of missing files and malformed directories
- **Verification**: Shows file counts and validates database structure

**Files Collected:**
- Text files: `.tsx`, `.ts`, `.js`, `.jsx`, `.css`, `.md`, `.json`, `.html`, `.txt`
- Excludes: `.git`, `node_modules`, `checkpoints/` directories
- Preserves: Nested directory structures and relative paths

## Development Workflow

### Running in Development

```bash
# Start simplified server with hot reload
npm run dev:simple

# Or compile and run for production testing
npm run build
npm run start:simple

# Check database contents
sqlite3 prototypes.db "SELECT id, title FROM prototypes;"

# View prototype history
sqlite3 prototypes.db "SELECT * FROM prototype_history WHERE prototype_id = 'starter-form';"
```

### Testing Endpoints

```bash
# Test health endpoint
curl http://localhost:3001/health

# List all prototypes
curl http://localhost:3001/api/prototypes

# Get specific prototype
curl http://localhost:3001/api/prototypes/starter-form

# Test create (will stream)
curl -X POST http://localhost:3001/api/prototypes/create \
  -H "Content-Type: application/json" \
  -d '{"idea": "A simple counter app"}'

# Test modify (will stream)  
curl -X POST http://localhost:3001/api/prototypes/starter-form/modify \
  -H "Content-Type: application/json" \
  -d '{"command": "Change button color to blue"}'
```

## Architecture Benefits

The simplified architecture provides:

- **Reduced Complexity**: 70% fewer files, no job management overhead
- **Direct Flow**: Command → Claude → Database → Response
- **Real-time Feedback**: SSE streaming maintains user experience
- **Simple Debugging**: Easy to trace requests through the system
- **Fast Startup**: No complex initialization or workspace setup
- **Easy Testing**: Simple endpoints, predictable behavior

## Multi-File Workspace System

The simplified backend now supports full multi-file workspaces for Claude:

### Claude Workspace Flow

1. **Creation**: Claude gets a temp directory and can create any file structure
2. **Collection**: All text files (.tsx, .ts, .js, .jsx, .css, .md, etc.) are collected
3. **Storage**: Files stored as single JSON object in `files_json` column
4. **Restoration**: For modifications, complete workspace is restored to new temp directory

### File Collection Logic

```typescript
// Recursively scans temp directory, filtering for text files
private async collectAllFiles(tempDir: string): Promise<Record<string, string>> {
  // Skips: .git, node_modules, binary files
  // Includes: .tsx, .ts, .js, .jsx, .css, .md, .json, .html, .txt
}
```

### Benefits

- **Complete Workspace**: Claude can organize code into components/, utils/, styles/
- **Context Preservation**: Full workspace restored for modifications
- **Simple Storage**: Single JSON field maintains 2-table architecture
- **Backward Compatible**: Existing single-file prototypes still work

## Legacy System (To Be Removed)

The old complex system is still available but deprecated:
- `server.ts` - Complex job management server
- `job.ts`, `simple-jobs.ts` - Job management classes  
- `websocket-manager.ts` - WebSocket handling
- `workspace-manager.ts` - Workspace isolation
- `checkpoint-manager.ts` - Checkpoint system

These will be removed in Phase 4 of the simplification.