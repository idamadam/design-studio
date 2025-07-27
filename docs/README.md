# Design Studio Documentation

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments with LLM-assisted code generation.

## 📖 Documentation Navigation

### 📚 Available Documentation

#### Getting Started
- **[Setup Guide](getting-started.md)** - Installation and initial setup

#### Architecture Decisions
- **[ADR-001: Job-Centric Architecture](decisions/adr-001-job-centric-architecture.md)** - All modifications via jobs
- **[ADR-002: Workspace Isolation](decisions/adr-002-workspace-isolation.md)** - Production deployment solution
- **[ADR-003: Auto-Checkpointing](decisions/adr-003-auto-checkpointing.md)** - Simplified versioning system

#### Implementation Guides
- **[Backend Refactoring Log](implementation/backend-refactoring-log.md)** - Complete refactoring history
- **[Workspace MVP](implementation/workspace-mvp.md)** - Current workspace implementation

#### Development
- **[Backend Development](development/backend-guide.md)** - Backend setup, APIs, testing
- **[Frontend Development](development/frontend-guide.md)** - UI development, components, prototypes

#### Project Planning
- **[Current Priorities](roadmap/current-priorities.md)** - Active development tasks

### 🚧 Planned Documentation

#### Architecture & Design
- **System Architecture** - Overall system design (coming soon)
- **Hybrid Data Model** - Database + file system approach (coming soon) 
- **Workspace Isolation** - Job workspace system (coming soon)
- **Job Management** - Claude integration and job processing (coming soon)

#### Architecture Decisions
- **ADR-004: Type Safety Migration** - Backend refactoring decisions (coming soon)

#### Implementation Guides
- **Versioning Simplification** - Auto-checkpointing system (coming soon)
- **Production Deployment** - Production considerations (coming soon)

#### Development
- **Testing Guide** - Testing strategies and practices (coming soon)
- **Troubleshooting** - Common issues and solutions (coming soon)

#### Project Planning
- **Production Checklist** - Production readiness requirements (coming soon)
- **Future Features** - Long-term vision and roadmap (coming soon)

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
2. **Architecture**: Review the [Architecture Decisions](decisions/) (ADRs 001-003)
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