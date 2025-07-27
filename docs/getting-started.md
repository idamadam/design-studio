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

### 2. Backend Setup

```bash
cd backend
npm install
npm start          # Starts backend server on port 3001
```

The backend provides:
- Job management API for Claude integration
- WebSocket streaming for real-time updates
- SQLite database for metadata storage

### 3. Frontend Setup

```bash
cd ui
npm install
npm run dev        # Starts Next.js dev server on port 3000
```

The frontend provides:
- Prototype gallery interface
- Real-time job progress tracking
- Interactive prototype viewer with viewport controls

### 4. Verify Setup

1. **Backend health**: Visit `http://localhost:3001/api/jobs` - should return empty array
2. **Frontend**: Visit `http://localhost:3000` - should show prototype gallery
3. **Integration**: Try creating a prototype through the UI

## Development Workflow

### Creating New Prototypes

1. **Via UI**: Use the "Create Prototype" interface in the gallery
2. **Via API**: Send POST request to `/api/jobs` with prototype creation job
3. **Via Claude Code**: Use the workspace system for AI-assisted development

### Working with Workspaces

Design Studio uses isolated workspaces for Claude processes:

```bash
backend/
├── workspaces/          # Job-specific working directories
│   ├── job-abc123/     # Isolated workspace for each Claude job
│   └── job-def456/
└── templates/           # Master copy of prototype templates
    ├── ai-attention-ui/
    └── starter-form/
```

### File Organization

Prototypes follow this structure:

```
ui/prototypes/concept-name/
├── current.tsx           # Latest version (auto-checkpointing)
├── checkpoints/          # Auto-saved history
│   ├── 2025-01-27-14-30.tsx
│   └── 2025-01-27-15-45.tsx
├── components/           # Prototype-specific components
├── concept.md           # Concept description
└── metadata.ts          # Prototype metadata
```

## Environment Configuration

### Backend Environment Variables

Create `backend/.env` (optional):

```bash
# Workspace configuration
WORKSPACES_DIR=/app/workspaces     # Production workspace location
PROTOTYPES_DIR=/app/templates      # Template source location

# Database
DATABASE_PATH=./jobs.db            # SQLite database file

# Server
PORT=3001                          # Backend server port
```

### Production Deployment

For production deployment where backend and frontend are separated:

```bash
# Production environment
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_DIR=/app/templates

# Copy prototype templates to production location
cp -r ui/prototypes/* /app/templates/
```

## Testing

### Backend Tests

```bash
cd backend
npm test              # Run all tests
npm run test:watch    # Watch mode for development
```

**Test Coverage:**
- Unit tests for individual components (Job, Database, JobManager)
- Integration tests for API endpoints
- WebSocket streaming tests
- 48 total tests with ~1 second execution time

### Frontend Tests

```bash
cd ui
npm test              # Run frontend tests
```

## Development Tools

### Recommended VS Code Extensions

- **TypeScript**: Enhanced TypeScript support
- **Tailwind CSS IntelliSense**: CSS class suggestions
- **ES7+ React/Redux/React-Native**: React snippets

### Debugging

1. **Backend debugging**: VS Code debugger configuration available
2. **Frontend debugging**: Next.js built-in debugging support
3. **Network debugging**: Browser dev tools for API calls

## Common Issues

### Port Conflicts

If ports 3000 or 3001 are in use:

```bash
# Frontend - change port
cd ui && npm run dev -- -p 3002

# Backend - set PORT environment variable
cd backend && PORT=3002 npm start
```

### Database Issues

Reset the database if needed:

```bash
cd backend
rm jobs.db                    # Delete existing database
npm start                     # Will recreate with fresh schema
```

### Hot Reload Not Working

Ensure file watchers are working:

```bash
# Check file watcher limits (Linux)
cat /proc/sys/fs/inotify/max_user_watches

# Increase if needed
echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf
sudo sysctl -p
```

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