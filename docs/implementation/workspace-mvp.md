# Workspace MVP Implementation Guide

This document outlines the minimal viable implementation for workspace isolation and auto-checkpointing systems in Design Studio.

**Related**: [ADR-002 Workspace Isolation](../decisions/adr-002-workspace-isolation.md), [ADR-003 Auto-Checkpointing](../decisions/adr-003-auto-checkpointing.md)

## Overview

The workspace MVP solves the production deployment issue while laying groundwork for the auto-checkpointing system. This implementation prioritizes:

1. **Production deployment readiness** - Backend can deploy separately from frontend
2. **Zero breaking changes** - Development workflow remains unchanged
3. **Job isolation** - Each Claude process gets its own workspace
4. **Foundation for checkpointing** - File structure supports future auto-checkpointing

## Current Problem

**File**: `backend/job.ts:41`
```typescript
// Problematic hardcoded path
this.process = spawn('claude', [...], {
  cwd: path.resolve(__dirname, '../ui/prototypes'),  // Breaks in production
  // ...
});
```

**Issues:**
- Assumes backend and frontend are co-located
- No job isolation (all Claude processes share same directory)
- Production deployment fails when services are separated

## MVP Solution

### Phase 1: Basic Workspace Isolation

**Goal**: Enable production deployment with minimal changes

#### 1. Environment Configuration Support

```typescript
// backend/job.ts - Modified start() method
start(): string {
  // ... existing database code ...

  // MVP: Configurable workspace directory
  const workspaceRoot = process.env.WORKSPACES_DIR || path.resolve(__dirname, '../ui/prototypes');
  const jobWorkspace = process.env.WORKSPACES_DIR 
    ? path.join(workspaceRoot, this.id)  // Isolated workspace in production
    : workspaceRoot;                     // Shared directory in development

  // Initialize workspace if using isolation
  if (process.env.WORKSPACES_DIR) {
    await this.initializeWorkspace(jobWorkspace);
  }

  this.process = spawn('claude', [...], {
    cwd: jobWorkspace,  // Now configurable
    // ... rest of config
  });

  return this.id;
}

private async initializeWorkspace(workspaceDir: string): Promise<void> {
  // Create workspace directory
  await fs.ensureDir(workspaceDir);
  
  // Copy prototype templates to workspace
  const templatesDir = process.env.PROTOTYPES_TEMPLATE_DIR || path.resolve(__dirname, '../ui/prototypes');
  await fs.copy(templatesDir, workspaceDir);
}
```

#### 2. Environment Variables

```bash
# Development (.env - optional)
# Uses default relative paths, no changes needed

# Production (.env.production)
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_TEMPLATE_DIR=/app/templates

# Docker deployment
WORKSPACES_DIR=/data/workspaces  
PROTOTYPES_TEMPLATE_DIR=/data/templates
```

#### 3. Deployment Setup

```bash
# Production deployment script
mkdir -p /app/workspaces /app/templates

# Copy UI prototypes to backend templates
cp -r ui/prototypes/* /app/templates/

# Start backend with production config
cd backend && WORKSPACES_DIR=/app/workspaces npm start
```

### Phase 2: Workspace Lifecycle Management

**Goal**: Proper cleanup and job isolation

#### 1. Workspace Manager Class

```typescript
// backend/workspace-manager.ts - New file
export class WorkspaceManager {
  private workspaceRoot: string;
  private templatesDir: string;

  constructor() {
    this.workspaceRoot = process.env.WORKSPACES_DIR || path.resolve(__dirname, '../ui/prototypes');
    this.templatesDir = process.env.PROTOTYPES_TEMPLATE_DIR || this.workspaceRoot;
  }

  async createWorkspace(jobId: string): Promise<string> {
    const workspaceDir = path.join(this.workspaceRoot, jobId);
    await fs.ensureDir(workspaceDir);
    return workspaceDir;
  }

  async initializeWorkspace(workspaceDir: string): Promise<void> {
    // Copy all prototype templates
    await fs.copy(this.templatesDir, workspaceDir);
  }

  async cleanupWorkspace(jobId: string): Promise<void> {
    const workspaceDir = path.join(this.workspaceRoot, jobId);
    await fs.remove(workspaceDir);
  }

  isIsolationEnabled(): boolean {
    return !!process.env.WORKSPACES_DIR;
  }
}
```

#### 2. Job Integration

```typescript
// backend/job.ts - Enhanced with WorkspaceManager
import { WorkspaceManager } from './workspace-manager';

export default class Job {
  private workspaceManager: WorkspaceManager;
  private workspaceDir?: string;

  constructor(/* existing params */) {
    // ... existing constructor
    this.workspaceManager = new WorkspaceManager();
  }

  async start(): string {
    // ... existing database code

    // Setup workspace
    if (this.workspaceManager.isIsolationEnabled()) {
      this.workspaceDir = await this.workspaceManager.createWorkspace(this.id);
      await this.workspaceManager.initializeWorkspace(this.workspaceDir);
    } else {
      this.workspaceDir = path.resolve(__dirname, '../ui/prototypes');
    }

    this.process = spawn('claude', [...], {
      cwd: this.workspaceDir,
      // ... rest of config
    });

    // Cleanup on completion
    this.process.on('close', async (code) => {
      // ... existing completion logic
      
      if (this.workspaceManager.isIsolationEnabled() && this.workspaceDir) {
        await this.workspaceManager.cleanupWorkspace(this.id);
      }
    });

    return this.id;
  }
}
```

### Phase 3: Foundation for Auto-Checkpointing

**Goal**: Prepare file structure for auto-checkpointing system

#### 1. Current.tsx Convention

```typescript
// Migrate prototypes to current.tsx pattern
// ai-attention-ui/
// ├── current.tsx         # Latest version (was v3.tsx)
// ├── legacy/             # Archive old versions
// │   ├── v1.tsx
// │   ├── v2.tsx  
// │   └── v3.tsx
// ├── components/         # Unchanged
// └── concept.md          # Unchanged
```

#### 2. Checkpoint Directory Structure

```typescript
// Future checkpoint structure (Phase 4)
// ai-attention-ui/
// ├── current.tsx
// ├── checkpoints/        # Auto-created history
// │   ├── 2025-01-27-14-30.tsx
// │   └── 2025-01-27-15-45.tsx
// ├── components/
// └── concept.md
```

## Implementation Steps

### Step 1: MVP Backend Changes (1-2 hours)

1. **Add environment variable support to `job.ts`**:
   ```typescript
   const workspaceDir = process.env.WORKSPACES_DIR 
     ? path.join(process.env.WORKSPACES_DIR, this.id)
     : path.resolve(__dirname, '../ui/prototypes');
   ```

2. **Add workspace initialization**:
   ```typescript
   if (process.env.WORKSPACES_DIR) {
     await fs.ensureDir(workspaceDir);
     await fs.copy(templatesDir, workspaceDir);
   }
   ```

3. **Test both development and production modes**

### Step 2: Workspace Manager (2-3 hours)

1. **Create `workspace-manager.ts`** with full lifecycle management
2. **Integrate with `job.ts`** for proper workspace handling
3. **Add cleanup logic** for completed/failed jobs

### Step 3: Production Testing (1 hour)

1. **Test deployment separation**:
   ```bash
   # Terminal 1: Backend only
   cd backend && WORKSPACES_DIR=/tmp/workspaces npm start
   
   # Terminal 2: Frontend only  
   cd ui && npm run dev
   ```

2. **Verify job isolation** with multiple concurrent jobs
3. **Test workspace cleanup** after job completion

### Step 4: Documentation and Deployment (1 hour)

1. **Update deployment scripts** with environment configuration
2. **Document production setup** in deployment guide
3. **Create Docker configuration** if needed

## Testing Strategy

### Development Testing
```bash
# Test current behavior (no environment variables)
cd backend && npm start
# Should work exactly as before

# Test with workspace isolation
cd backend && WORKSPACES_DIR=/tmp/test-workspaces npm start
# Should create isolated workspaces per job
```

### Production Testing
```bash
# Simulate production deployment
mkdir -p /tmp/production-test/{workspaces,templates}
cp -r ui/prototypes/* /tmp/production-test/templates/

cd backend
WORKSPACES_DIR=/tmp/production-test/workspaces \
PROTOTYPES_TEMPLATE_DIR=/tmp/production-test/templates \
npm start

# Verify:
# 1. Backend starts successfully
# 2. Jobs create isolated workspaces
# 3. Workspaces contain full prototype templates
# 4. Cleanup removes workspaces after completion
```

### Integration Testing
```bash
# Test job isolation
# Create multiple concurrent jobs and verify no conflicts

# Test workspace lifecycle
# Verify workspace creation, initialization, and cleanup

# Test fallback behavior
# Ensure development workflow unchanged when no env vars set
```

## Deployment Configurations

### Docker Deployment
```dockerfile
# Dockerfile.backend
FROM node:18
WORKDIR /app
COPY backend/ .
RUN npm install

# Create workspace directories
RUN mkdir -p /app/workspaces /app/templates

# Copy prototype templates
COPY ui/prototypes/ /app/templates/

ENV WORKSPACES_DIR=/app/workspaces
ENV PROTOTYPES_TEMPLATE_DIR=/app/templates

CMD ["npm", "start"]
```

### Kubernetes Deployment
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: design-studio-backend
spec:
  template:
    spec:
      containers:
      - name: backend
        env:
        - name: WORKSPACES_DIR
          value: "/data/workspaces"
        - name: PROTOTYPES_TEMPLATE_DIR
          value: "/data/templates"
        volumeMounts:
        - name: workspace-storage
          mountPath: /data/workspaces
        - name: template-storage
          mountPath: /data/templates
```

### Serverless Deployment
```bash
# AWS Lambda / Vercel Functions
# Use /tmp for workspace directory (ephemeral)
WORKSPACES_DIR=/tmp/workspaces
PROTOTYPES_TEMPLATE_DIR=/opt/templates  # Bundled with deployment
```

## Success Criteria

### MVP Success Metrics
- [ ] Backend deploys successfully without frontend co-location
- [ ] Multiple concurrent jobs run without file conflicts
- [ ] Development workflow unchanged (zero breaking changes)
- [ ] Production deployment documented and tested

### Quality Metrics
- [ ] Job workspace creation time: <500ms
- [ ] Workspace cleanup: 100% successful removal
- [ ] Memory usage: No memory leaks from workspace accumulation
- [ ] Error handling: Graceful failure with clear error messages

## Future Enhancements

### Phase 4: Auto-Checkpointing Integration
- Implement automatic checkpoint creation before job starts
- Add checkpoint restoration capabilities
- Integrate with UI for checkpoint browsing

### Phase 5: Hot Reloading Support
- File watching in development mode
- Real-time sync from workspace back to UI directory
- WebSocket notifications for file changes

### Phase 6: Advanced Workspace Features
- Workspace templates for different prototype types
- Workspace sharing between jobs
- Persistent workspace storage for long-running experiments

---

**Implementation Priority**: High - Required for production deployment readiness

**Estimated Effort**: 4-6 hours for complete MVP implementation

**Dependencies**: None - can be implemented immediately