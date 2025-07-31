# Design Studio Documentation

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments with LLM-assisted code generation.

## 📖 Documentation Navigation

### 📚 Available Documentation

#### Getting Started
- **[Setup Guide](getting-started.md)** - Installation and initial setup

#### Architecture Decisions
- **[ADR-001: Job-Centric Architecture](decisions/adr-001-job-centric-architecture.md)** - All modifications via jobs (superseded by ADR-005)
- **[ADR-002: Workspace Isolation](decisions/adr-002-workspace-isolation.md)** - Production deployment solution
- **[ADR-003: Auto-Checkpointing](decisions/adr-003-auto-checkpointing.md)** - Simplified versioning system
- **[ADR-005: Backend Radical Simplification](decisions/adr-005-backend-radical-simplification.md)** - Direct execution architecture
- **[ADR-006: WebContainers Migration](decisions/adr-006-webcontainers-migration.md)** - Browser-native Node.js runtime ✅ **IMPLEMENTED**
- **[ADR-007: Authentication System](decisions/adr-007-authentication-system.md)** - Comprehensive Clerk integration ✅ **IMPLEMENTED**

#### Implementation Guides
- **[Backend Refactoring Log](implementation/backend-refactoring-log.md)** - Complete refactoring history
- **[Workspace MVP](implementation/workspace-mvp.md)** - Current workspace implementation
- **[WebContainers Integration](implementation/webcontainers-integration.md)** - Migration from Sandpack to WebContainers

#### Development
- **[Backend Development](development/backend-guide.md)** - Backend setup, APIs, testing
- **[Frontend Development](development/frontend-guide.md)** - UI development, components, prototypes

#### Project Planning
- **[Current Priorities](roadmap/current-priorities.md)** - Active development tasks

### 📐 Architecture Documentation

#### System Design
- **[WebContainers Architecture](architecture/webcontainers-system-design.md)** - Browser-native Node.js runtime architecture

### 🚧 Planned Documentation

#### Architecture & Design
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

Design Studio uses a **production-ready architecture** (All phases complete):

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │  WebContainers  │
│   (Next.js)     │◄──►│  (Production)   │◄──►│  (Browser VM)   │
│                 │    │                 │    │                 │
│ • Auth UI       │    │ • Direct Claude │    │ • Node.js runtime│
│ • Prototype UI  │    │ • JWT Auth      │    │ • Real toolchain│
│ • Gallery       │    │ • SSE Streaming │    │ • Live dev server│
│ • WebContainers │    │ • SQLite DB     │      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐    ┌─────────────────┐
│ Authentication  │    │   Database      │
│   (Clerk)       │    │   (SQLite)      │
│ • User Management│    │ • Prototypes    │
│ • JWT Tokens    │    │ • History       │
│ • Route Protection│   │ • User Data     │
└─────────────────┘    └─────────────────┘
```

**Key Achievements:**
- **Production Security**: Comprehensive authentication with Clerk
- **True Node.js Runtime**: WebContainers enabling direct CLI execution
- **Real-time Streaming**: Server-Sent Events for live feedback
- **Simplified Architecture**: Direct execution, no complex job queues
- **Type Safety**: Complete TypeScript implementation with zero `any` types

## 🚀 Quick Start

1. **Setup**: Follow the [Getting Started guide](getting-started.md)
2. **Architecture**: Review the [Architecture Decisions](decisions/) (ADRs 001-003)
3. **Development**: Check [Backend](development/backend-guide.md) and [Frontend](development/frontend-guide.md) guides
4. **Current Work**: See [Current Priorities](roadmap/current-priorities.md)

## 📋 Current Status

**Phase 1 Complete**: ✅ Backend radical simplification
- Eliminated complex job queue system (6,447 lines removed)
- Direct Claude CLI execution with streaming output
- Simplified SQLite database with 2-table schema
- Real-time Server-Sent Events for live feedback

**Phase 2 Complete**: ✅ Authentication & security system
- Comprehensive Clerk authentication implementation
- Frontend route protection and user management UI
- Backend JWT authentication middleware with security logging
- Production-ready authentication flow with proper error handling

**Phase 3 Complete**: ✅ WebContainers integration
- Migration from Sandpack to WebContainers for true Node.js runtime
- Browser-native development environment with real npm/toolchain
- Multi-file project support with proper package management
- Direct Claude CLI integration within WebContainer environment

**Phase 4 Complete**: ✅ TypeScript & code quality improvements
- Resolved all TypeScript issues and cleaned up legacy code
- Eliminated all `any` types from codebase
- Enhanced error handling and type safety throughout
- Modern component architecture with proper TypeScript integration

**Current Focus**: Performance optimization and advanced features

---

For Claude Code users: The main project instructions remain in [`CLAUDE.md`](../CLAUDE.md) at the repository root.