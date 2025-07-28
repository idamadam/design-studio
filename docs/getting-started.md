# Getting Started with Design Studio

This guide will help you set up and run Design Studio locally for development.

## Prerequisites

- **Node.js** 18+ and npm
- **Claude Code CLI** (for AI-assisted development)
- **Git** (for version control)

## Project Structure

Design Studio is organized as a monorepo with two main components:

```
design-studio/
├── ui/          # Frontend Next.js application
├── backend/     # Backend Express API server
├── docs/        # Documentation (you are here)
└── CLAUDE.md    # Main project instructions for Claude Code
```

## Quick Setup

### 1. Clone and Install

```bash
git clone <repository-url> design-studio
cd design-studio
```

### 2. Backend Setup (Simplified)

```bash
cd backend
npm install
npm run build              # Compile TypeScript
npm run start:simple       # Start simplified server on port 3001

# Or for development with hot reload:
npm run dev:simple
```

The simplified backend provides:
- Direct Claude CLI execution with SSE streaming
- 4 essential REST endpoints for prototype management
- SQLite database with component code stored directly

### 3. Frontend Setup

```bash
cd ui
npm install
npm run dev        # Starts Next.js dev server on port 3000
```

The frontend provides:
- Prototype gallery interface
- Real-time streaming feedback during creation/modification
- Interactive prototype viewer with viewport controls

### 4. Verify Setup

1. **Backend health**: Visit `http://localhost:3001/health` - should return `{"status":"ok"}`
2. **API test**: Visit `http://localhost:3001/api/prototypes` - should return prototype list
3. **Frontend**: Visit `http://localhost:3000` - should show prototype gallery
4. **Integration**: Try creating a prototype through command input

### 5. Database Migration (If Upgrading)

If migrating from the complex system:

```bash
cd backend
npx ts-node scripts/migrate-to-simple.ts

# Verify migration
sqlite3 prototypes.db "SELECT COUNT(*) FROM prototypes;"
```

## Development Workflow (Simplified)

### Creating New Prototypes

1. **Command-Based (Recommended)**: Use natural language commands via API or UI
   - Example: `"Create a modern contact form with validation"`
   - Real-time streaming shows Claude's work
   - Component code stored directly in database

2. **Legacy File-Based**: For advanced users preferring direct code editing
   - Uses workspace system with auto-checkpointing
   - Files in `ui/prototypes/concept-name/current.tsx`
   - Will be deprecated in Phase 4

### API Usage

The simplified backend provides 4 endpoints:

```bash
# Create prototype with streaming
curl -X POST http://localhost:3001/api/prototypes/create \
  -H "Content-Type: application/json" \
  -d '{"idea": "A todo app with dark mode"}'

# Modify existing prototype  
curl -X POST http://localhost:3001/api/prototypes/{id}/modify \
  -H "Content-Type: application/json" \
  -d '{"command": "Add delete button to each item"}'

# List all prototypes
curl http://localhost:3001/api/prototypes

# Get single prototype with code
curl http://localhost:3001/api/prototypes/{id}
```

### Database Structure

Component code is now stored directly in the database:

```
prototypes.db
├── prototypes           # Main prototype data + component code
└── prototype_history    # Modification history
```

### Legacy File Structure (Deprecated)

For the legacy system that will be removed in Phase 4:

```
ui/prototypes/concept-name/
├── current.tsx           # Latest version (auto-checkpointing)
├── checkpoints/          # Auto-saved history
├── components/           # Prototype-specific components
├── concept.md           # Concept description
└── metadata.ts          # Prototype metadata
```

## Environment Configuration

### Backend Environment Variables (Simplified)

Create `backend/.env` (optional):

```bash
# Server
PORT=3001                          # Backend server port

# Database (uses prototypes.db by default)
# DATABASE_PATH=./prototypes.db    # Optional custom database path

# Claude CLI must be available in PATH
```

### Production Deployment

For production deployment:

```bash
# Simplified production environment
PORT=3001

# Ensure Claude CLI is installed and configured
which claude

# Database will be created automatically
# No workspace or template copying needed
```

## Testing

### Backend Testing

```bash
cd backend

# Test simplified endpoints
curl http://localhost:3001/health
curl http://localhost:3001/api/prototypes

# Type checking
npm run typecheck

# Legacy tests (for complex system)
npm test              # Run all tests (if available)
```

### Frontend Testing

```bash
cd ui
npm run build         # Test build process
npm run typecheck     # TypeScript validation
```

## Troubleshooting

### Common Issues

#### Backend Won't Start
- Ensure Node.js 18+ is installed: `node --version`
- Install dependencies: `npm install`
- Check port availability: `lsof -i :3001`

#### Claude CLI Not Found
- Install Claude Code CLI
- Ensure it's in PATH: `which claude`
- Test Claude commands: `claude --version`

#### Database Issues
- Check database file exists: `ls -la prototypes.db`
- Run migration if upgrading: `npx ts-node scripts/migrate-to-simple.ts`
- View database contents: `sqlite3 prototypes.db "SELECT * FROM prototypes;"`

#### API Endpoints Not Working
- Check backend is running: `curl http://localhost:3001/health`
- Verify TypeScript compilation: `npm run build`
- Check server logs for errors

### Getting Help

- **Documentation**: See `/docs` folder for detailed guides
- **Architecture Decisions**: Check `/docs/decisions/` for ADRs  
- **Implementation Details**: See development guides in `/docs/development/`

## Development Tools

### Recommended VS Code Extensions

- **TypeScript**: Enhanced TypeScript support
- **Tailwind CSS IntelliSense**: CSS class suggestions  
- **ES7+ React/Redux/React-Native**: React snippets

### Debugging

1. **Backend debugging**: VS Code debugger configuration available
2. **Frontend debugging**: Next.js built-in debugging support
3. **Network debugging**: Browser dev tools for API calls

## Next Steps

1. **Read the Architecture**: [Architecture Overview](architecture/overview.md)
2. **Explore the Code**: [Backend Guide](development/backend-guide.md) and [Frontend Guide](development/frontend-guide.md)
3. **Check Current Work**: [Current Priorities](roadmap/current-priorities.md)
4. **Understand Decisions**: Browse [Architecture Decisions](decisions/)

## Getting Help

- **Documentation**: Browse this docs folder for detailed guides
- **Claude Code**: The `CLAUDE.md` file contains instructions for AI assistance
- **Issues**: Check existing architecture decisions and implementation logs

---

**Next**: [Architecture Overview](architecture/overview.md) to understand the system design.