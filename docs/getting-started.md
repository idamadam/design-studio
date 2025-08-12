# Getting Started with Design Studio

This guide will help you set up and run Design Studio locally for development.

## Prerequisites

- **Node.js** 18+ and npm
- **Claude Code CLI** (for AI-assisted development) 
- **Git** (for version control)

## Architecture Quick Overview

Design Studio uses a **pre-compilation architecture** for fast, reliable prototype rendering:

```
Frontend (Next.js) ↔ Backend (Express + WebSocket) ↔ Pre-compiler (esbuild + Tailwind) ↔ Database (SQLite)
```

- **Pre-compilation**: Prototypes compiled to optimized JavaScript + CSS
- **ESM Rendering**: Browser-native ES modules with CDN dependencies
- **Real-time Streaming**: WebSocket for live Claude output
- **Database Storage**: Compiled assets stored for instant loading

For details, see [how-it-works.md](how-it-works.md).

## Frontend Architecture

The UI uses a modern **Domain Services + Focused Components** architecture:

- **Domain Services** (`ui/src/lib/services/`): Handle business logic (prototype operations, streaming, error recovery)
- **React Hooks** (`ui/src/hooks/`): Bridge services to React state management  
- **Focused Components** (`ui/src/components/`): Small, single-purpose UI components

Key directories:
- `ui/src/lib/services/` - Domain business logic (463 lines across 4 services)
- `ui/src/hooks/` - React state management hooks (456 lines across 4 hooks)
- `ui/src/components/` - UI components and pages
- `ui/src/app/prototype/[concept]/page.tsx` - Main component (409 lines, 22% reduced)

This architecture provides excellent maintainability, testability, and developer experience. For detailed patterns and development guide, see [frontend-architecture.md](frontend-architecture.md).

## Project Structure

```
design-studio/
├── ui/          # Frontend Next.js application  
├── backend/     # Backend Express API server
├── docs/        # Documentation (you are here)
└── CLAUDE.md    # Main project instructions for Claude Code
```

## Quick Setup

### 1. Clone Repository

```bash
git clone <repository-url> design-studio
cd design-studio
```

### 2. Backend Setup

```bash
cd backend
npm install

# Set up environment (optional for development)
cp .env.example .env
# Add your CLERK_SECRET_KEY if using authentication

# Development
npm run dev              # TypeScript with hot reload on port 3001

# Production
npm run build && npm run start
```

**Backend provides:**
- WebSocket streaming for Claude operations
- Pre-compilation pipeline (esbuild + Tailwind)
- SQLite database with compiled assets
- JWT authentication (Clerk)

### 3. Frontend Setup

```bash
cd ui
npm install

# Set up environment
cp .env.local.example .env.local
# Add your Clerk keys for authentication

npm run dev              # Next.js dev server on port 3000
```

**Frontend provides:**
- Prototype gallery and creation interface
- Real-time streaming feedback via WebSocket
- ESM-based prototype rendering in iframe
- Responsive viewport controls

### 4. Verify Setup

Test each component:

```bash
# Backend health check
curl http://localhost:3001/health
# Should return: {"status":"ok","timestamp":"..."}

# API test (requires authentication in production)
curl http://localhost:3001/api/prototypes
# Should return: [] or existing prototypes

# Frontend - visit http://localhost:3000
# Should show prototype gallery interface

# Full integration test: Create a prototype via the UI
```

### 5. Authentication Setup (Production)

For production use, configure Clerk authentication:

1. Create Clerk account at [clerk.com](https://clerk.com)
2. Add API keys to environment files
3. Configure allowed origins for your domain

```bash
# backend/.env
CLERK_SECRET_KEY=sk_...

# ui/.env.local  
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
```

## Development Workflow

### Creating Prototypes

**Recommended: Command-Based Creation**
1. Use natural language via the UI or API
2. Real-time streaming shows compilation progress
3. Compiled assets stored in database for instant loading

**WebSocket-Based Creation:**
Prototype creation and modification now use WebSocket streaming for real-time feedback:

```javascript
// Connect to WebSocket with authentication
const ws = new WebSocket('ws://localhost:3001', {
  headers: { 'Authorization': `Bearer ${token}` }
});

// Create new prototype
ws.send(JSON.stringify({
  type: 'create',
  idea: 'A modern todo app with drag and drop'
}));

// Modify existing prototype
ws.send(JSON.stringify({
  type: 'modify',
  prototypeId: 'abc123',
  command: 'Add dark mode toggle'
}));
```

### Database Schema

Prototypes are stored with compiled assets:

```sql
-- Main prototypes table
prototypes (
  id, title, description,
  files_json,      -- Source code files
  compiled_js,     -- Pre-compiled JavaScript bundle  
  compiled_css,    -- Pre-compiled Tailwind CSS
  created_at, updated_at
)

-- Version history with compiled assets
prototype_versions (
  id, prototype_id, prompt,
  files_json, compiled_js, compiled_css,
  created_at
)
```

### Development API Reference

**HTTP REST Endpoints** (all require authentication except health):

```http
GET  /health                                   # Health check
GET  /api/prototypes                           # List user's prototypes  
GET  /api/prototypes/:id                       # Get prototype with compiled assets
GET  /api/prototypes/:id/history               # Get full prototype version history
GET  /api/prototypes/:id/history/metadata      # Get version metadata for dropdowns
```

**WebSocket Streaming** (Primary Creation Interface):
- **URL**: `ws://localhost:3001`
- **Auth**: JWT token in connection headers
- **Operations**: `create` (new prototype), `modify` (existing prototype)
- **Events**: `output`, `error`, `complete`, `failed`, `connected`

## Common Development Tasks

### Adding New Features

1. **Backend**: Add endpoint in `simple-server.ts`, database method in `simple-database.ts`
2. **Frontend**: Add API client method, update components
3. **Testing**: Verify with curl and browser testing

### Debugging Issues

**Prototype Won't Load:**
- Check browser console for ESM import errors
- Verify compiled assets in database: `sqlite3 prototypes.db "SELECT id, LENGTH(compiled_js) FROM prototypes;"`
- Test pre-compilation: `npx ts-node compile-historical-version.ts <id>`

**Authentication Errors:**
- Check Clerk environment variables are set
- Verify JWT token in browser dev tools
- Test backend auth: `curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/api/prototypes`

**WebSocket Connection Issues:**
- Check network tab for WebSocket upgrade (status 101)
- Verify CORS configuration allows WebSocket origin
- Test manually: `wscat -c ws://localhost:3001 -H "Authorization: Bearer $TOKEN"`

### Database Operations

```bash
# View database contents
sqlite3 backend/prototypes.db

# Common queries
.tables                                          # List tables
SELECT id, title FROM prototypes;               # List prototypes  
SELECT id, LENGTH(compiled_js) FROM prototypes; # Check compiled assets
SELECT * FROM prototype_versions LIMIT 5;      # View version history
```

## Environment Configuration

### Development (Minimal Setup)
```bash
# backend/.env (optional)
PORT=3001
# CLERK_SECRET_KEY=sk_... (only needed for auth)

# ui/.env.local (optional)  
# NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_... (only needed for auth)
```

### Production
```bash
# backend/.env (required)
PORT=3001
CLERK_SECRET_KEY=sk_...
ALLOWED_ORIGINS=https://yourdomain.com,https://app.yourdomain.com

# ui/.env.local (required)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

## Testing

Design Studio includes comprehensive test infrastructure with production-ready quality standards.

### Test Infrastructure Overview

**Backend Testing** (Jest + Supertest + SQLite in-memory):
- Unit tests for core modules (database, auth middleware, Claude runner)
- Integration tests for API endpoints with authentication
- Test factories for consistent data generation
- In-memory SQLite for database isolation

**Frontend Testing** (Jest + React Testing Library + MSW):
- Component behavior and integration tests
- API client testing with realistic mocking
- Authentication flow testing
- Cross-component integration tests

### Running Tests

```bash
# Backend testing
cd backend
npm test                    # Run all tests
npm run test:watch          # Watch mode for development
npm run test:coverage       # Generate coverage report

# Frontend testing
cd ui
npm test                    # Run all tests
npm run test:watch          # Watch mode for development
npm run test:coverage       # Generate coverage report

# Type checking (both)
npm run typecheck
```

### Test Organization

```
backend/__tests__/
├── integration/            # API endpoint integration tests
├── utils/                  # Test factories and helpers
├── auth-middleware.test.ts # Auth middleware unit tests
├── simple-database.test.ts # Database operations tests
└── simple-claude-runner.test.ts # Claude SDK integration tests

ui/__tests__/
├── components/             # Component behavior tests
├── lib/                    # API client and business logic tests
├── integration/            # Cross-component integration tests
└── utils/                  # Test utilities, factories, and mocks
```

### Test Quality Standards

The test suite follows enterprise-grade patterns:
- **Complete Isolation**: Each test runs independently with fresh state
- **Proper Mocking**: MSW for HTTP mocking, comprehensive Clerk auth mocks
- **Factory Pattern**: Reusable test data generation
- **Integration Focus**: Test actual user workflows and API interactions
- **Error Coverage**: Comprehensive testing of error scenarios

### Legacy Manual Testing

For manual verification and debugging:

```bash
# Backend manual testing
cd backend
curl http://localhost:3001/health
curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/api/prototypes

# Frontend build verification
cd ui
npm run build
npm run lint
```

## Troubleshooting

### Setup Issues

**Backend won't start:**
- Check Node.js version: `node --version` (need 18+)
- Install dependencies: `cd backend && npm install`
- Check port availability: `lsof -i :3001`

**Frontend won't start:**
- Check Node.js version and dependencies
- Clear Next.js cache: `rm -rf ui/.next`
- Check port availability: `lsof -i :3000`

**Claude CLI not found:**
- Install: Follow [Claude Code documentation](https://docs.anthropic.com/en/docs/claude-code)
- Verify: `which claude` and `claude --version`

### Runtime Issues

**Prototypes not rendering:**
1. Check browser console for errors
2. Verify ESM imports are working
3. Check compiled assets exist in database
4. Test pre-compilation system manually

**Authentication not working:**
1. Verify Clerk configuration and environment variables
2. Check browser dev tools for JWT token
3. Test API endpoints with valid token

**WebSocket connection failing:**
1. Check browser network tab for connection upgrade
2. Verify CORS settings allow WebSocket origin
3. Test authentication headers on WebSocket upgrade

## Next Steps

After setup, explore the documentation:

1. **Understanding the System**: [how-it-works.md](how-it-works.md) - Current architecture deep dive
2. **Development**: [development.md](development.md) - Frontend and backend development guide  
3. **Decisions**: [decisions/](decisions/) - Architecture decisions and rationale
4. **Project Instructions**: [../CLAUDE.md](../CLAUDE.md) - Main project instructions

## Getting Help

- **Documentation**: Browse this `/docs` folder for comprehensive guides
- **Architecture History**: Check [decisions/](decisions/) for context on technical choices
- **Implementation Details**: See [development.md](development.md) for specific development workflows

---

**Ready to start?** Try creating your first prototype through the UI at http://localhost:3000!