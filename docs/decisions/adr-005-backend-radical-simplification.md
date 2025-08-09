# ADR-005: Backend Radical Simplification

**Status:** Implemented  
**Date:** 2025-07-28  
**Implementation Date:** 2025-07-31  
**Last Verified:** 2025-08-09  
**Implementation:** `backend/simple-claude-runner.ts`, `backend/simple-server.ts`  
**Supersedes:** [ADR-001: Job-Centric Architecture](archive/adr-001-job-centric-architecture.md)

## Context

The Design Studio backend had become over-engineered with unnecessary complexity that hindered development speed and maintainability:

### Problems Identified
- **Over-engineered job system**: Complex queue management, workspace isolation, checkpoint system
- **WebSocket overhead**: Full-duplex communication for simple streaming use case
- **Database complexity**: 5 interconnected tables with complex relationships
- **Development friction**: 14+ API endpoints, multiple abstraction layers
- **Deployment complexity**: Job state management, workspace persistence, process monitoring

### Current Architecture Issues
- **Job Management**: `job.ts`, `simple-jobs.ts`, `websocket-manager.ts`, `workspace-manager.ts`
- **Database Schema**: `jobs`, `prototypes`, `iterations`, `prototypeStates`, `checkpoints` tables
- **API Complexity**: Job lifecycle management, status polling, WebSocket connections
- **File System Hybrid**: Database + file system storage for prototype code

## Decision

Implement a radical simplification that maintains core value (Claude-powered prototype generation with streaming feedback) while removing ~70% of backend complexity.

### New Architecture Principles
1. **Users interact ONLY through Claude commands** (no direct code editing)
2. **Direct execution flow**: Command → Claude CLI → Database → Response
3. **Server-Sent Events** for streaming (no WebSocket complexity)
4. **Component code stored directly in database** (no file system dependency)
5. **4 essential endpoints** replacing complex job management

## Consequences

### Positive
- **Dramatically reduced complexity**: 70% fewer backend files
- **Faster development**: Simple, predictable request/response flow
- **Easier debugging**: Direct traceability through system
- **Simplified deployment**: No job queue, workspace management, or process monitoring
- **Better performance**: Faster startup, no job system overhead
- **Maintained UX**: Real-time streaming feedback preserved via SSE

### Negative
- **Loss of advanced features**: No checkpoint browsing, complex workspace isolation
- **Code stored in DB**: Component code no longer in version-controlled files
- **Limited to command-based interaction**: No direct file editing workflow

### Neutral
- **Migration required**: Existing data must be migrated to simplified schema
- **Legacy system preserved**: Old system available during transition (Phase 4 removal)

## Implementation

### Phase 1: Backend Simplification (Completed)

#### New Core Components
- **`simple-claude-runner.ts`**: Direct Claude CLI execution with SSE streaming
- **`simple-server.ts`**: Express server with 4 endpoints
- **`simple-database.ts`**: 2-table SQLite schema
- **`scripts/migrate-to-simple.ts`**: Migration from complex to simple system

#### API Simplification
- `POST /api/prototypes/create` - Create with streaming
- `POST /api/prototypes/:id/modify` - Modify with streaming  
- `GET /api/prototypes` - List prototypes
- `GET /api/prototypes/:id` - Get single prototype

#### Database Schema Reduction
```sql
-- From 5 tables to 2 tables
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  component_code TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE prototype_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prototype_id TEXT NOT NULL,
  command TEXT,
  component_code TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
);
```

### Phase 2-4: Planned
- **Phase 2**: Frontend simplification (remove code editor, simplify to preview + command input)
- **Phase 3**: Database migration and data consolidation  
- **Phase 4**: Legacy system removal and final cleanup

## Migration Strategy

### Data Preservation
- Automated migration script preserves all existing prototypes
- Component code extracted from `current.tsx` files and stored in database
- Backup creation before migration
- Verification steps to ensure no data loss

### Rollback Plan
- Legacy system remains available during transition
- Database backup allows rollback if needed
- Gradual migration approach with validation at each step

## Measurement

### Success Metrics (Achieved in Phase 1)
- **Code reduction**: 70% fewer backend files ✓
- **API simplification**: From 14+ endpoints to 4 ✓  
- **Database simplification**: From 5 tables to 2 ✓
- **Migration success**: All 4 existing prototypes migrated ✓
- **Streaming preserved**: SSE maintains real-time feedback ✓

### Performance Impact
- **Startup time**: Significantly faster (no job system initialization)
- **Response time**: Direct execution eliminates job queue overhead
- **Memory usage**: Reduced (no job state management, WebSocket connections)
- **Development speed**: Faster iteration due to simplified architecture

## Related Decisions

- **Supersedes**: [ADR-001: Job-Centric Architecture](adr-001-job-centric-architecture.md)
- **Relates to**: [ADR-004: Unified Database Architecture](adr-004-unified-database-architecture.md)
- **Future**: Frontend simplification ADR (Phase 2)

## Notes

This radical simplification represents a major architectural shift from a complex, enterprise-grade job management system to a simple, direct execution model. While some advanced features are lost, the core value proposition (Claude-powered prototype generation with real-time feedback) is preserved with dramatically reduced complexity.

The decision prioritizes developer experience, maintainability, and deployment simplicity over advanced features that were adding complexity without proportional value for the core use case.