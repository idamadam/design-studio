# Design Studio Backend

A simple job management system for running Claude commands and streaming results.

## Features

- **Simple Job System**: Create and start jobs immediately
- **WebSocket Streaming**: Real-time progress updates
- **JSON Action Storage**: Each Claude action stored in database
- **Process Recovery**: Handle interrupted jobs on restart

## API Endpoints

- `POST /api/jobs` - Create and start job immediately
- `GET /api/jobs/:id` - Get job details
- `GET /api/jobs` - List jobs with pagination
- `POST /api/jobs/stream` - Create job for WebSocket streaming
- `POST /api/jobs/:id/stop` - Stop running job

## WebSocket

Send: `{ "type": "start-job", "command": "/prototype 'todo app'" }`
Receive: Stream of action/output/error/complete messages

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

- `job.js` - Single Job class handling all command types
- `simple-jobs.js` - JobManager for tracking active jobs
- `database.js` - SQLite storage for job persistence
- `server.js` - Express API and WebSocket server