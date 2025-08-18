# Design Studio Backend

A modern prototyping backend with Claude integration, WebSocket streaming, and context-aware AI assistance.

## Features

- **Context Windows**: Claude maintains context across prototype modifications (ADR-011)
- **WebSocket Streaming**: Real-time progress updates for prototype generation
- **Prototype Versioning**: Automatic versioning with compiled assets storage
- **Pre-compilation Pipeline**: esbuild + Tailwind CSS optimization
- **Authentication**: Clerk JWT authentication for secure operations

## API Endpoints

**WebSocket Streaming:**
- WebSocket connection for real-time prototype creation and modification

**REST API:**
- `GET /api/prototypes` - List all prototypes (authenticated)
- `GET /api/prototypes/:id` - Get single prototype with component code (authenticated)  
- `GET /api/prototypes/:id/history` - Get full prototype version history (authenticated)
- `GET /api/prototypes/:id/history/metadata` - Get version metadata (authenticated)
- `GET /health` - Health check endpoint

## WebSocket Protocol

**Create Prototype:**
```json
{
  "type": "create", 
  "idea": "todo app with drag and drop"
}
```

**Modify Prototype:**
```json
{
  "type": "modify",
  "prototypeId": "proto-123",
  "prompt": "add a dark mode toggle"
}
```

**Response Stream:**
- Real-time compilation progress
- Claude streaming output
- Error messages and recovery
- Completion with version information

## Testing

```bash
npm test           # Run all tests (unit + integration)
npm run test:watch # Watch mode
```

### Test Suite

- **Unit Tests**: Individual component testing (Job, SimpleJobManager, Database, Server API)
- **Integration Tests**: End-to-end API flow testing with mocked job execution
- **48 total tests** covering all functionality
- **Fast execution** (~1 second for full suite)

## Usage

```bash
npm install
npm start          # Starts server on port 3001
```

## Architecture

**Core Components:**
- `simple-claude-runner.ts` - Claude SDK execution with workspace isolation
- `services/context-manager.ts` - Context window management for continuity
- `simple-server.ts` - Express + WebSocket streaming server
- `simple-database.ts` - SQLite with prototype and context data storage
- `prompts/claude-prompts.ts` - Centralized Claude prompts with context formatting

**Services:**
- `services/compilation-service.ts` - esbuild + Tailwind compilation
- `services/claude-streaming-service.ts` - WebSocket streaming integration
- `auth-middleware.ts` - Clerk JWT authentication

## Configuration

**Environment Variables:**
- `CONTEXT_WINDOW_SIZE` - Number of recent versions to include as context (default: 15, 0 to disable)
- `DB_PATH` - SQLite database path (default: ./prototypes.db)
- `PORT` - Server port (default: 3001)