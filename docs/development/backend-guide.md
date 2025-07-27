# Backend Development Guide

The Design Studio backend is a Node.js/TypeScript Express server that provides a job management system for running Claude commands and streaming real-time results.

**Related**: [Getting Started](../getting-started.md), [Architecture Overview](../architecture/overview.md), [Job-Centric Architecture](../decisions/adr-001-job-centric-architecture.md)

## Architecture Overview

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │   Workspaces    │
│   API Calls     │◄──►│   Express       │◄──►│   Claude        │
│   WebSocket     │    │   Server        │    │   Processes     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                    ┌─────────────────┐
                    │   SQLite DB     │
                    │   Job Storage   │
                    └─────────────────┘
```

### Core Components

- **Job Management**: Create, track, and manage Claude code generation jobs
- **WebSocket Streaming**: Real-time progress updates for job execution
- **Database Layer**: SQLite storage with full type safety and runtime validation
- **API Layer**: RESTful endpoints with Zod validation
- **Workspace Isolation**: Job-specific working directories for Claude processes

## Quick Start

### Prerequisites
- Node.js 18+
- Claude Code CLI installed
- SQLite (included with Node.js)

### Setup
```bash
cd backend
npm install
npm start          # Starts server on port 3001
```

### Environment Configuration
```bash
# .env (optional for development)
PORT=3001
DATABASE_PATH=./jobs.db

# Production workspace configuration (see Workspace Isolation)
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_TEMPLATE_DIR=/app/templates
```

### Verify Setup
```bash
# Test API health
curl http://localhost:3001/api/jobs
# Should return: []

# Test job creation
curl -X POST http://localhost:3001/api/jobs \
  -H "Content-Type: application/json" \
  -d '{"type": "general", "params": {"command": "echo hello"}}'
```

## API Reference

### Job Management

#### Create Job
```http
POST /api/jobs
Content-Type: application/json

{
  "type": "prototype-create",
  "params": {
    "idea": "A todo app with dark mode"
  }
}
```

**Job Types:**
- `general` - Generic command execution
- `prototype-create` - Create new prototype from idea
- `prototype-iterate` - Iterate on existing prototype
- `prototype-modify` - Modify specific prototype aspects

#### Get Job Status
```http
GET /api/jobs/{jobId}
```

Returns job details with current status, output, and metadata.

#### List Jobs
```http
GET /api/jobs?limit=20&offset=0
```

#### Stop Job
```http
POST /api/jobs/{jobId}/stop
```

### WebSocket Streaming

Connect to WebSocket for real-time job progress:

```javascript
const ws = new WebSocket('ws://localhost:3001');

// Start job via WebSocket
ws.send(JSON.stringify({
  type: 'start-job',
  data: {
    type: 'prototype-create',
    params: { idea: 'Login form with validation' }
  }
}));

// Receive progress updates
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log(message.type, message.data);
};
```

**WebSocket Message Types:**
- `action` - Claude tool execution
- `output` - Command output  
- `error` - Error messages
- `complete` - Job completion

## Database Schema

The backend uses SQLite with a type-safe, camelCase schema:

### Jobs Table
```sql
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  status TEXT CHECK(status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  jobType TEXT NOT NULL,
  prototypeId TEXT,
  version TEXT,
  parameters TEXT,    -- JSON string with job-specific params
  output TEXT,        -- JSON array of Claude actions
  error TEXT,
  pid INTEGER,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
```

### Prototypes Table  
```sql
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  tags TEXT,          -- JSON array of strings
  viewport TEXT,      -- JSON object with viewport config
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
```

### Type-Safe Database Operations

All database operations use Zod schemas for runtime validation:

```typescript
// Example: Type-safe job creation
const jobData = DatabaseJobSchema.parse({
  id: randomUUID(),
  status: 'pending',
  jobType: 'prototype-create',
  // ... other fields
});

const job = database.createJob(jobData);
```

## Development Workflow

### Running in Development

```bash
# Start with hot reload
npm run dev

# Run tests
npm test

# Run tests in watch mode  
npm run test:watch

# Type checking
npm run type-check

# Linting
npm run lint
```

### Code Structure

```
backend/
├── src/
│   └── shared-types.ts      # Types exported to frontend
├── database.ts              # Database layer with type safety
├── job.ts                   # Individual job management
├── simple-jobs.ts           # Job manager and lifecycle
├── server.ts                # Express server and API routes
├── types.ts                 # Backend type definitions
├── websocket-manager.ts     # WebSocket connection handling
└── __tests__/               # Comprehensive test suite
    ├── database.test.ts
    ├── job.test.ts
    ├── server.test.ts
    └── integration.test.ts
```

### Adding New Job Types

1. **Define job parameters schema**:
```typescript
// types.ts
const MyNewJobParamsSchema = z.object({
  customParam: z.string(),
  optionalParam: z.number().optional()
});

type MyNewJobParams = z.infer<typeof MyNewJobParamsSchema>;
```

2. **Add to job request union**:
```typescript
const CreateJobRequestSchema = z.discriminatedUnion('type', [
  // ... existing job types
  z.object({
    type: z.literal('my-new-job'),
    params: MyNewJobParamsSchema
  })
]);
```

3. **Handle in job creation**:
```typescript
// server.ts - in job creation endpoint
case 'my-new-job':
  const { customParam } = params as MyNewJobParams;
  command = `/my-command "${customParam}"`;
  break;
```

4. **Add tests**:
```typescript
// __tests__/server.test.ts
describe('My New Job Type', () => {
  it('should create job with custom parameters', async () => {
    const response = await request(app)
      .post('/api/jobs')
      .send({
        type: 'my-new-job',
        params: { customParam: 'test value' }
      });
    
    expect(response.status).toBe(200);
  });
});
```

## Testing

### Test Suite Overview

**48 total tests** covering:
- **Unit Tests**: Individual component testing (Job, Database, JobManager)
- **Integration Tests**: End-to-end API flows with mocked Claude execution
- **WebSocket Tests**: Real-time streaming functionality
- **Type Safety Tests**: Runtime validation with malformed data

### Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test database.test.ts

# Run with coverage
npm run test:coverage

# Watch mode for development
npm run test:watch
```

### Test Structure

```typescript
// Example test structure
describe('Job Management', () => {
  beforeEach(() => {
    // Setup test database
    database = new JobDatabase(':memory:');
  });

  afterEach(() => {
    // Cleanup
    database.close();
  });

  it('should create job with valid parameters', () => {
    // Test implementation
  });
});
```

### Mocking Claude Execution

Tests use mocked Claude processes to avoid external dependencies:

```typescript
// Mock successful Claude execution
jest.spyOn(childProcess, 'spawn').mockImplementation(() => {
  const mockProcess = new EventEmitter();
  // Simulate Claude output
  setTimeout(() => {
    mockProcess.emit('close', 0);
  }, 100);
  return mockProcess as any;
});
```

## Workspace System

### Current Implementation

Jobs run in configurable workspace directories:

```typescript
// Development: Uses shared directory
cwd: path.resolve(__dirname, '../ui/prototypes')

// Production: Uses isolated workspaces  
cwd: path.join(process.env.WORKSPACES_DIR, jobId)
```

### Workspace Lifecycle

1. **Job Creation**: Create isolated workspace directory
2. **Initialization**: Copy prototype templates to workspace
3. **Execution**: Claude runs in isolated environment
4. **Completion**: Sync changes back (optional)
5. **Cleanup**: Remove workspace directory

### Environment Configuration

```bash
# Production workspace setup
WORKSPACES_DIR=/app/workspaces           # Job workspace root
PROTOTYPES_TEMPLATE_DIR=/app/templates   # Template source
```

**Related**: [Workspace Isolation ADR](../decisions/adr-002-workspace-isolation.md), [Implementation Guide](../implementation/workspace-mvp.md)

## Performance & Monitoring

### Performance Characteristics

- **Job Creation**: <100ms for typical jobs
- **Database Operations**: <10ms for queries
- **WebSocket Latency**: <50ms for message delivery
- **Memory Usage**: ~50MB base, +10MB per active job

### Monitoring & Logging

```typescript
// Structured logging example
console.log(`[Job ${jobId}] Status changed:`, {
  from: oldStatus,
  to: newStatus,
  duration: Date.now() - startTime
});
```

### Health Checks

```bash
# Basic health check
curl http://localhost:3001/api/jobs

# Database health
curl http://localhost:3001/api/jobs?limit=1
```

## Deployment

### Development Deployment
```bash
cd backend
npm install
npm start
```

### Production Deployment

```bash
# Build (if needed)
npm run build

# Production environment
NODE_ENV=production
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_TEMPLATE_DIR=/app/templates

# Start production server
npm start
```

### Docker Deployment

```dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .

# Setup workspace directories
RUN mkdir -p /app/workspaces /app/templates

ENV WORKSPACES_DIR=/app/workspaces
ENV PROTOTYPES_TEMPLATE_DIR=/app/templates

EXPOSE 3001
CMD ["npm", "start"]
```

## Troubleshooting

### Common Issues

**Job Creation Fails**
```bash
# Check Claude CLI installation
claude --version

# Verify working directory permissions
ls -la ui/prototypes/
```

**Database Connection Issues**
```bash
# Check database file permissions
ls -la jobs.db

# Reset database
rm jobs.db && npm start
```

**WebSocket Connection Problems**
```bash
# Check if port is available
lsof -i :3001

# Test WebSocket connection
wscat -c ws://localhost:3001
```

### Debug Mode

```bash
# Enable debug logging
DEBUG=design-studio:* npm start

# Database debug mode
SQLITE_DEBUG=1 npm start
```

### Log Analysis

```bash
# View recent job activity
grep "Job.*created" logs/app.log | tail -10

# Check error patterns
grep "ERROR" logs/app.log | grep -v "404"
```

## Contributing

### Code Style

- **TypeScript**: Strict mode enabled
- **ESLint**: Standard configuration
- **Prettier**: Consistent formatting
- **Zod**: Runtime validation for all external data

### Pull Request Process

1. **Feature branch**: Create from `main`
2. **Tests**: Add/update tests for new functionality  
3. **Type safety**: Ensure zero `any` types
4. **Documentation**: Update relevant docs
5. **Review**: Submit PR with description

### Architecture Decisions

Major changes should be documented as ADRs:
- [ADR Template](../decisions/adr-001-job-centric-architecture.md)
- Follow established patterns for consistency

---

**Related Documentation**:
- [Frontend Development Guide](frontend-guide.md)
- [Architecture Decisions](../decisions/)
- [Implementation Guides](../implementation/)
- [Current Priorities](../roadmap/current-priorities.md)