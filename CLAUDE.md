# Design Studio

## Project Overview

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments. This tool enables rapid prototyping with LLM-assisted code generation, making it easy to explore design concepts and user interactions.

## Core Features

- **Prototype Gallery**: Clean homepage showcasing all prototype experiments in a grid layout
- **Dynamic Routing**: Each prototype lives at `/prototype/[concept]` for easy navigation and sharing
- **LLM-Ready Structure**: Organized folder structure optimized for AI-assisted code generation
- **Modern Design System**: Inspired by Linear, Figma, and Airbnb's minimal aesthetic
- **Top Toolbar Navigation**: Clean SaaS-style navigation for prototype switching

## Technical Stack

- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Language**: TypeScript
- **Design System**: Neutral color palette, Inter typography, subtle shadows

## Project Structure

The project is organized into two main areas:

```
design-studio/
├── ui/                             # Frontend React/Next.js application
│   ├── src/app/
│   │   ├── page.tsx                # Homepage with prototype gallery
│   │   ├── prototype/[concept]/page.tsx         # Dynamic prototype viewer
│   │   └── api/                    # Frontend API routes
│   ├── src/components/
│   │   ├── Toolbar.tsx             # Top navigation
│   │   ├── PrototypeCard.tsx       # Gallery cards
│   │   └── ui/                     # shadcn components
│   ├── src/lib/
│   │   ├── prototypes.ts           # Prototype registry
│   │   └── notes.ts                # Design notes utilities
│   ├── prototypes/
│   │   ├── [concept-name]/         # Prototype concepts
│   │   │   ├── concept.md          # Concept description
│   │   │   ├── current.tsx         # Latest working version
│   │   │   ├── checkpoints/        # Automatic checkpoint history
│   │   │   │   ├── 2025-01-27-14-30-00.tsx
│   │   │   │   └── v1-baseline.tsx
│   │   │   └── components/         # Prototype-specific components
│   │   └── [future-experiments]/   # LLM-generated prototypes
│   ├── public/thumbnails/          # Prototype preview images
│   ├── package.json
│   └── next.config.ts
└── backend/                        # (Planned) Backend API server
    ├── api/                        # RESTful API endpoints
    ├── services/                   # Claude integration services
    ├── jobs/                       # Job management system
    ├── storage/                    # Prototype persistence
    └── package.json
```

## Getting Started

### Frontend (UI)

1. Navigate to the `ui/` directory: `cd ui`
2. Run `npm install` to install dependencies
3. Run `npm run dev` to start the development server
4. Visit `http://localhost:3000` to see the prototype gallery
5. Navigate to `/prototype/starter-form` to see the example prototype

### Backend (Simplified Architecture)

The backend provides a simplified, direct interface to Claude with real-time streaming:

1. Navigate to the `backend/` directory: `cd backend`
2. Install dependencies: `npm install`
3. Configure environment variables (see `.env.example`)
4. Start the simplified API server: `npm run dev:simple`
5. The UI connects to the backend for direct Claude-powered prototype generation

#### Production-Ready Architecture

The backend uses a production-ready pre-compilation approach:

- **Pre-compilation Pipeline**: esbuild + Tailwind CSS for optimized JavaScript and CSS
- **WebSocket Streaming**: Real-time streaming for live Claude output (replaced SSE)
- **Database Storage**: Compiled assets stored for instant prototype loading
- **Authentication**: Clerk JWT authentication for secure prototype management
- **ESM Rendering**: Browser-native ES modules with CDN dependencies

#### API Endpoints

- `POST /api/prototypes/create` - Create new prototype with streaming output
- `POST /api/prototypes/:id/modify` - Modify existing prototype with streaming
- `GET /api/prototypes` - List all prototypes
- `GET /api/prototypes/:id` - Get single prototype with component code

**Performance**: 2-3 second prototype loading with instant historical version access.

## 🎨 Prototype Creation

The system uses an optimized command-based creation workflow:

### AI-Powered Creation Process
1. **Natural Language Input**: Users describe prototypes in plain language
2. **Real-time Compilation**: Claude generates code → esbuild bundles → Tailwind compiles CSS
3. **Instant Preview**: Pre-compiled assets render in 2-3 seconds
4. **Version History**: Each modification creates a new version with compiled assets
5. **Universal Compatibility**: ESM modules work on all devices and networks

### Technical Flow
- **Input**: Natural language prototype description or modification command
- **Processing**: Claude CLI generates React/TypeScript code
- **Compilation**: esbuild + Tailwind create optimized bundles  
- **Storage**: Compiled JavaScript and CSS stored in database
- **Rendering**: ESM iframe with CDN dependencies displays result

## Design Principles

- **Minimal**: Clean, uncluttered interface focusing on the prototypes
- **Fast**: Optimized for rapid iteration and LLM code generation
- **Organized**: Clear structure for managing multiple experiments
- **Professional**: Modern SaaS aesthetic suitable for client presentations

## Usage with LLMs

This project is structured to work seamlessly with AI assistants for:
- Generating new prototype ideas
- Creating interactive components
- Exploring design patterns
- Rapid iteration on concepts

The consistent folder structure and naming conventions make it easy for LLMs to understand and extend the codebase.

## 📚 Documentation

**Core documentation in the `/docs` folder:**

- **[Getting Started](docs/getting-started.md)** - Complete setup guide with troubleshooting
- **[How It Works](docs/how-it-works.md)** - Current pre-compilation architecture and system design
- **[Development Guide](docs/development.md)** - Unified frontend and backend development guide
- **[Architecture Decisions](docs/decisions/)** - ADRs documenting technical decisions (9 ADRs available)

**Historical documentation:**
- **[Archive](docs/archive/)** - Historical implementation logs and obsolete documentation

For Claude Code users: This CLAUDE.md file contains the core project instructions, while the `/docs` folder provides comprehensive technical documentation with a simplified, maintainable structure.

## 🔄 Documentation Maintenance

When making changes to the Design Studio platform, **always consider updating relevant documentation**:

### When to Update Documentation
- **Architecture changes**: Update ADRs in `/docs/decisions/` 
- **New features**: Update development guides in `/docs/development/`
- **API changes**: Update backend guide and implementation docs
- **Process changes**: Update getting started guide and roadmap
- **Configuration changes**: Update setup instructions and deployment guides

### Documentation Update Workflow
1. **Identify impact**: Determine which docs are affected by your changes
2. **Update content**: Modify relevant documentation files
3. **Cross-reference**: Ensure links between documents remain accurate
4. **Validate structure**: Follow established patterns in `/docs/README.md`

### Key Documentation Areas
- **`/docs/`**: Core documentation (getting-started.md, how-it-works.md, development.md)
- **`/docs/decisions/`**: Architecture Decision Records (ADRs)
- **`/docs/archive/`**: Historical documentation and implementation logs

**Remember**: Good documentation is as important as good code for project maintainability.

## Development Workflow

### Platform Development Focus

When working on the Design Studio platform itself (backend, frontend, architecture), focus on:

1. **System Architecture**: Job management, API design, database schema
2. **Developer Experience**: Setup, testing, documentation, development tools
3. **Integration**: Frontend-backend communication, WebSocket streaming, workspace management
4. **Performance**: Application performance, bundle optimization, database queries
5. **Quality**: Type safety, error handling, testing coverage

### Code Quality Standards

- **TypeScript**: Strict mode, proper typing, no `any` types
- **Testing**: Comprehensive unit and integration test coverage
- **Documentation**: Update relevant docs when making changes (see Documentation Maintenance section)
- **Architecture**: Follow established patterns and ADRs
- **Performance**: Consider impact on application performance and user experience