# Design Studio Documentation

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments with LLM-assisted code generation.

## 📖 Documentation Navigation

### Getting Started
- **[Setup Guide](getting-started.md)** - Installation and initial setup
- **[Architecture Overview](architecture/overview.md)** - High-level system design

### Architecture & Design
- **[System Architecture](architecture/overview.md)** - Overall system design
- **[Hybrid Data Model](architecture/hybrid-data-model.md)** - Database + file system approach  
- **[Workspace Isolation](architecture/workspace-isolation.md)** - Job workspace system
- **[Job Management](architecture/job-system.md)** - Claude integration and job processing

### Architecture Decisions
- **[ADR-001: Job-Centric Architecture](decisions/adr-001-job-centric-architecture.md)** - All modifications via jobs
- **[ADR-002: Workspace Isolation](decisions/adr-002-workspace-isolation.md)** - Production deployment solution
- **[ADR-003: Auto-Checkpointing](decisions/adr-003-auto-checkpointing.md)** - Simplified versioning system
- **[ADR-004: Type Safety Migration](decisions/adr-004-type-safety-migration.md)** - Backend refactoring decisions

### Implementation Guides
- **[Backend Refactoring Log](implementation/backend-refactoring-log.md)** - Complete refactoring history
- **[Workspace MVP](implementation/workspace-mvp.md)** - Current workspace implementation
- **[Versioning Simplification](implementation/versioning-simplification.md)** - Auto-checkpointing system
- **[Production Deployment](implementation/production-deployment.md)** - Production considerations

### Development
- **[Backend Development](development/backend-guide.md)** - Backend setup, APIs, testing
- **[Frontend Development](development/frontend-guide.md)** - UI development, components, prototypes
- **[Testing Guide](development/testing.md)** - Testing strategies and practices
- **[Troubleshooting](development/troubleshooting.md)** - Common issues and solutions

### Project Planning
- **[Current Priorities](roadmap/current-priorities.md)** - Active development tasks
- **[Production Checklist](roadmap/production-checklist.md)** - Production readiness requirements
- **[Future Features](roadmap/future-features.md)** - Long-term vision and roadmap

## 🏗️ Quick Architecture Overview

Design Studio uses a **hybrid architecture**:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │   Workspaces    │
│   (Next.js)     │◄──►│   (Express)     │◄──►│   (Claude)      │
│                 │    │                 │    │                 │
│ • Prototype UI  │    │ • Job Management│    │ • Isolated dirs │
│ • Gallery       │    │ • Claude API    │    │ • Auto-checkpoint│
│ • Real-time     │    │ • WebSocket     │    │ • File sync     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐    ┌─────────────────┐
│   File System   │    │   Database      │
│                 │    │                 │
│ • React code    │    │ • Metadata      │
│ • Components    │    │ • Job history   │
│ • Live reload   │    │ • States        │
└─────────────────┘    └─────────────────┘
```

**Key Principles:**
- **Job-centric workflow**: All AI-assisted modifications go through the job system
- **Workspace isolation**: Each Claude process gets its own working directory
- **Auto-checkpointing**: Automatic version management with rollback capability
- **Type safety**: End-to-end TypeScript with runtime validation

## 🚀 Quick Start

1. **Setup**: Follow the [Getting Started guide](getting-started.md)
2. **Architecture**: Read the [Architecture Overview](architecture/overview.md)
3. **Development**: Check [Backend](development/backend-guide.md) and [Frontend](development/frontend-guide.md) guides
4. **Current Work**: See [Current Priorities](roadmap/current-priorities.md)

## 📋 Current Status

**Phase 5 Complete**: ✅ Full frontend integration with hybrid architecture
- Type-safe job-centric backend with comprehensive validation
- API-driven metadata with file-based component development
- Real-time WebSocket updates and progress tracking

**Next Phase**: 🚧 Workspace isolation and auto-checkpointing system
- Production deployment readiness
- Simplified versioning with automatic checkpoints
- Enhanced development workflow

---

For Claude Code users: The main project instructions remain in [`CLAUDE.md`](../CLAUDE.md) at the repository root.