# Design Studio Documentation

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments with AI-assisted code generation.

## 🚀 Quick Start

1. **[Getting Started](getting-started.md)** - Setup and first steps
2. **[How It Works](how-it-works.md)** - Current system architecture
3. **[Development Guide](development.md)** - Frontend and backend development

## 📖 Core Documentation

### Essential Guides
- **[Getting Started](getting-started.md)** - Complete setup guide with troubleshooting
- **[How It Works](how-it-works.md)** - Pre-compilation architecture, ESM rendering, WebSocket streaming
- **[Development Guide](development.md)** - Unified frontend and backend development guide

### Current Architecture Decisions (ADRs)

**✅ IMPLEMENTED** - Active systems with code references:
- **[ADR-002: Workspace Isolation](decisions/adr-002-workspace-isolation.md)** - Isolated temp directories per job
- **[ADR-003: Auto-Checkpointing](decisions/adr-003-auto-checkpointing.md)** - Automatic versioning system
- **[ADR-005: Backend Radical Simplification](decisions/adr-005-backend-radical-simplification.md)** - Direct Claude SDK execution
- **[ADR-007: Authentication System](decisions/adr-007-authentication-system.md)** - Clerk JWT integration  
- **[ADR-008: Pre-compilation System](decisions/adr-008-precompilation-system.md)** - esbuild + Tailwind pipeline
- **[ADR-009: WebSocket Streaming](decisions/adr-009-websocket-streaming.md)** - Corporate proxy compatibility

**📚 ARCHIVED** - Historical decisions and experiments:
- **[Archived ADRs](decisions/archive/)** - Superseded approaches (job system, WebContainers, database-only)

## 🏗️ Current Architecture (August 2025)

Design Studio uses a **production-ready pre-compilation architecture**:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │  Pre-compiler   │
│   (Next.js)     │◄──►│  (Express)      │◄──►│ (esbuild +      │
│                 │    │                 │    │  Tailwind)      │
│ • Auth UI       │    │ • WebSocket     │    │ • Bundle JS     │
│ • Prototype UI  │    │ • JWT Auth      │    │ • Compile CSS   │
│ • ESM Renderer  │    │ • Claude CLI    │    │ • Store Assets  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Authentication  │    │   Database      │    │   CDN Assets    │
│   (Clerk)       │    │   (SQLite)      │    │   (esm.sh)      │
│ • User Mgmt     │    │ • Prototypes    │    │ • React/Radix   │
│ • JWT Tokens    │    │ • Compiled JS   │    │ • External Deps │
│ • Route Guard   │    │ • Compiled CSS  │    │ • Version Pins  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Key Achievements
- **⚡ 2-3 second prototype loading** (pre-compilation system)
- **🔒 Production-ready security** with Clerk authentication
- **🌐 Universal compatibility** via ESM + CDN dependencies
- **📡 Real-time streaming** via WebSocket (replaced SSE)
- **💾 Compiled asset storage** for instant historical version loading
- **🎨 Linear-inspired modern UI** following 2025 SaaS design standards

## 📂 Historical Documentation

The `/archive` directory contains historical documentation from the development journey:

- **Implementation logs** - Detailed phase-by-phase development records
- **Obsolete architecture** - WebContainers system design (no longer used)
- **Project planning** - Historical roadmaps and priorities

⚠️ **Note**: Archived content may be outdated and refer to systems that no longer exist.

## 🎯 Documentation Status

**✅ CURRENT** - Reflects implementation as of August 2025:
- **Current Architecture**: Pre-compilation system with workspace isolation and automatic versioning
- **All Core ADRs**: Connected to actual implementation code with verification dates
- **Clean Decision History**: Active decisions separated from historical experiments
- **Implementation References**: Direct links to code implementing each architectural decision

**📈 NEXT PRIORITIES** - Continuous improvement:
- **Keep docs current**: Update when shipping architectural changes
- **Implementation verification**: Quarterly review of ADR implementation status
- **Developer onboarding**: Optimize docs for 15-minute system understanding

## 🔍 Finding Documentation

### For New Developers
1. Start with **[Getting Started](getting-started.md)** for setup
2. Read **[How It Works](how-it-works.md)** to understand the architecture
3. Use **[Development Guide](development.md)** for daily development

### For Architecture Understanding
1. **Current system**: [How It Works](how-it-works.md)
2. **Decision history**: Browse [decisions/](decisions/) ADRs
3. **Implementation context**: Check [archive/](archive/) for historical context

### For Troubleshooting
1. **Setup issues**: [Getting Started troubleshooting section](getting-started.md#troubleshooting)
2. **Development issues**: [Development Guide debugging sections](development.md#debugging-common-issues)
3. **Architecture context**: Relevant ADRs in [decisions/](decisions/)

## 🤝 Contributing to Documentation

When making changes to Design Studio:

### Documentation Update Checklist
- [ ] **Architecture changes**: Create or update relevant ADRs
- [ ] **New features**: Update development guide and how-it-works
- [ ] **API changes**: Update development guide endpoints section
- [ ] **Setup changes**: Update getting-started guide
- [ ] **Links**: Verify all internal documentation links work

### Documentation Standards
- **Accuracy**: Ensure content reflects current implementation
- **Clarity**: Write for developers who are new to the project
- **Maintenance**: Keep examples and commands up-to-date
- **Structure**: Follow established patterns in existing docs

## 📚 Related Resources

- **Main Project Instructions**: [`../CLAUDE.md`](../CLAUDE.md) - Primary instructions for AI-assisted development
- **Codebase**: Explore `../ui/` (frontend) and `../backend/` (API server)
- **Database**: SQLite database at `../backend/prototypes.db`

---

**Documentation Status**: ✅ Core structure updated (August 2025)  
**Last Major Update**: Documentation simplification and WebContainers removal  
**Next Priority**: Missing ADRs for recent architectural changes