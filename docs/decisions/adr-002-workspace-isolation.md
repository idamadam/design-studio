# Architecture Decision Record: Workspace Isolation for Production Deployment

## Status: IMPLEMENTED
**Date**: 2025-01-27  
**Implementation Date**: 2025-07-31  
**Last Verified**: 2025-08-09  
**Authors**: Design Studio Development Team  
**Implementation**: `backend/simple-claude-runner.ts`  
**Related**: [ADR-001 Job-Centric Architecture](adr-001-job-centric-architecture.md)

## Context

The current Design Studio backend has a critical production deployment issue. Claude processes are spawned with a hardcoded working directory:

```typescript
// job.ts:41 - Current problematic code
this.process = spawn('claude', [...], {
  cwd: path.resolve(__dirname, '../ui/prototypes'),  // Hardcoded relative path
  // ...
});
```

This creates several deployment problems:

### Current Issues
1. **Hard-coded relative path**: Assumes backend and frontend are always co-located
2. **No working directory isolation**: All Claude processes share the same directory, risking conflicts
3. **Production deployment failure**: Won't work when backend/frontend are on different machines
4. **Hot reloading dependency**: Relies on filesystem watching in the same location as UI development

### Production Deployment Scenarios
- **Containerized deployment**: Backend and frontend in separate containers
- **Serverless backend**: Backend as lambda functions, frontend as static files
- **Distributed deployment**: Backend and frontend on different servers/regions
- **Cloud deployment**: Backend on cloud provider, frontend on CDN

## Decision

**Implement job-specific workspace isolation with configurable working directories.**

### Core Solution
Each Claude job gets its own isolated workspace directory, with environment-configurable base paths for production flexibility.

### Implementation Pattern
```typescript
// New workspace-per-job pattern
class Job {
  start(): string {
    // 1. Create isolated workspace for this job
    const workspaceDir = this.createWorkspace();
    
    // 2. Initialize workspace with prototype templates
    await this.initializeWorkspace(workspaceDir);
    
    // 3. Run Claude in isolated workspace
    this.process = spawn('claude', [...], {
      cwd: workspaceDir,  // Job-specific directory
      // ...
    });
    
    // 4. Sync changes back on completion
    this.process.on('close', () => this.syncWorkspaceBack(workspaceDir));
  }
  
  private createWorkspace(): string {
    const workspaceRoot = process.env.WORKSPACES_DIR || path.resolve(__dirname, './workspaces');
    return path.join(workspaceRoot, this.id);
  }
}
```

### Directory Structure
```
Production Environment:
/app/
├── backend/                    # Backend application
│   ├── job.ts
│   └── simple-jobs.ts
├── workspaces/                 # Configurable workspace root
│   ├── job-abc123/            # Isolated workspace per job
│   │   ├── ai-attention-ui/
│   │   │   ├── current.tsx
│   │   │   └── components/
│   │   └── starter-form/
│   └── job-def456/            # Another job's workspace
└── templates/                  # Master prototype templates
    ├── ai-attention-ui/
    └── starter-form/
```

### Environment Configuration
```bash
# Development (default)
# Uses relative paths, works with current setup

# Production
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_TEMPLATE_DIR=/app/templates

# Docker deployment
WORKSPACES_DIR=/data/workspaces
PROTOTYPES_TEMPLATE_DIR=/data/templates

# Serverless deployment
WORKSPACES_DIR=/tmp/workspaces
PROTOTYPES_TEMPLATE_DIR=/opt/templates
```

## Alternatives Considered

### Alternative 1: Shared Working Directory with Job Isolation
**Approach**: Use shared prototypes directory but organize by job ID
```typescript
const jobWorkspace = path.join(sharedPrototypesDir, '.workspaces', this.id);
```

**Rejected because:**
- Still requires co-location of backend and frontend
- Clutters the UI prototypes directory
- Doesn't solve production deployment flexibility

### Alternative 2: In-Memory File System
**Approach**: Use virtual file system for Claude operations
**Rejected because:**
- Complex implementation with existing Claude Code tools
- Loses file-watching capabilities for hot reloading
- Requires significant changes to Claude integration

### Alternative 3: Direct Database Storage
**Approach**: Store all prototype code in database, no file system
**Rejected because:**
- Eliminates hot reloading capabilities entirely
- Poor developer experience (no file editing)
- Conflicts with existing hybrid architecture benefits

## Consequences

### Positive
1. **Production Deployment Flexibility**: Backend can run anywhere with configurable workspace storage
2. **Job Isolation**: Each Claude process works in complete isolation, preventing conflicts
3. **Scalability**: Can handle multiple concurrent Claude jobs safely
4. **Storage Flexibility**: Workspaces can be on different storage systems (local, network, cloud)
5. **Cleanup Management**: Easy to implement workspace cleanup policies
6. **Development Compatibility**: Maintains current development workflow

### Negative
1. **Additional Complexity**: More setup required for workspace management
2. **Storage Requirements**: Each job requires its own copy of prototype templates
3. **Sync Overhead**: Changes must be synced back to UI directory for hot reloading
4. **Configuration Management**: Production deployments require environment setup

### Neutral
1. **Performance Impact**: Minimal - workspace creation/cleanup is fast
2. **Disk Usage**: Temporary increase during job execution, cleaned up after completion

## Implementation Strategy

### Phase 1: Basic Workspace Isolation (MVP)
```typescript
// Minimal viable implementation
start(): string {
  const workspaceDir = process.env.WORKSPACES_DIR 
    ? path.join(process.env.WORKSPACES_DIR, this.id)
    : path.resolve(__dirname, '../ui/prototypes');  // Fallback to current behavior
  
  if (process.env.WORKSPACES_DIR) {
    await this.setupJobWorkspace(workspaceDir);
  }
  
  this.process = spawn('claude', [...], { cwd: workspaceDir });
}
```

**Benefits**: Immediate production deployment support with zero breaking changes to development

### Phase 2: Auto-Checkpointing Integration
Combine workspace isolation with automatic checkpointing system:
- Copy `current.tsx` to workspace
- Create checkpoint before job starts
- Sync changes back to `current.tsx` on completion

### Phase 3: Hot Reloading via File Sync (Optional)
For development environments, implement real-time file sync:
```typescript
// Development-only: sync changes back to UI directory
if (process.env.NODE_ENV === 'development') {
  this.watchWorkspaceChanges(workspaceDir, uiPrototypesDir);
}
```

## Implementation Results

### Current Implementation (`backend/simple-claude-runner.ts`)

**Workspace Creation** (Lines 284-285, 467-469):
```typescript
const tempDir = path.join(this.tempRoot, id);  // /tmp/design-studio/{uuid}
await fs.mkdir(tempDir, { recursive: true });
```

**Workspace Restoration** (Lines 479-495):
```typescript
// Restore full workspace context from database
if (prototype.files) {
  for (const [filePath, content] of Object.entries(prototype.files)) {
    const fullPath = path.join(tempDir, filePath);
    const dirPath = path.dirname(fullPath);
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(fullPath, content as string);
  }
}
```

**Automatic Cleanup** (Lines 438-439, 611):
```typescript
await fs.rm(tempDir, { recursive: true, force: true });
```

### Success Metrics (ACHIEVED)

### Deployment Metrics
- [x] **Backend deploys independently**: Configurable temp root (`/tmp/design-studio`)
- [x] **Zero hardcoded paths**: Environment-configurable workspace directory
- [x] **Production deployment support**: Works in containerized environments

### Reliability Metrics  
- [x] **Job isolation**: Each Claude process gets unique workspace directory
- [x] **Failure isolation**: Job failures don't affect other running jobs
- [x] **Automatic cleanup**: Workspace removal prevents disk space issues

### Developer Experience Metrics
- [x] **Preserved workflow**: Development experience maintained
- [x] **File restoration**: Complete workspace context from database storage
- [x] **Production flexibility**: Configurable workspace root directory

## Implementation Notes

### Workspace Lifecycle
1. **Creation**: `ensureDir(workspaceDir)` creates job-specific directory
2. **Initialization**: Copy prototype templates to workspace
3. **Execution**: Claude runs in isolated workspace
4. **Completion**: Sync changes back to templates
5. **Cleanup**: Remove workspace directory

### Template Management
```typescript
interface WorkspaceManager {
  createWorkspace(jobId: string): string;
  initializeWorkspace(workspaceDir: string, templateDir: string): Promise<void>;
  syncChangesBack(workspaceDir: string, targetDir: string): Promise<void>;
  cleanupWorkspace(jobId: string): Promise<void>;
}
```

### Error Handling
- **Template copy failures**: Graceful fallback with detailed error messages
- **Workspace creation failures**: Clear environment configuration guidance
- **Sync failures**: Non-blocking errors with logging for debugging

## Related Documents
- [ADR-001: Job-Centric Architecture](adr-001-job-centric-architecture.md) - Overall job system design
- [ADR-003: Auto-Checkpointing](adr-003-auto-checkpointing.md) - Versioning simplification
- [Workspace MVP Implementation](../implementation/workspace-mvp.md) - Technical implementation details
- [Production Deployment Guide](../implementation/production-deployment.md) - Deployment configuration

---

**Decision**: Workspace isolation provides production deployment flexibility and job safety at the cost of additional configuration complexity. The phased implementation approach ensures zero breaking changes while enabling production readiness.

**Status**: Proposed - Ready for implementation approval