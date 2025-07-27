# Workspace Isolation + Auto-Checkpointing Epic

**Status**: In Progress  
**Goal**: Production-ready v1 with workspace isolation and automatic checkpointing  
**Timeline**: 5 days rapid development

## Overview

This epic combines two major architectural changes:
1. **Workspace Isolation** (ADR-002): Deploy backend independently with job-specific workspaces
2. **Auto-Checkpointing** (ADR-003): Replace manual versioning with automatic history preservation

## Implementation Phases

### Phase 1: Workspace Isolation (Days 1-2)
**Goal**: Backend can deploy independently with job isolation

#### Core Changes
- [ ] Add environment configuration: `WORKSPACES_DIR`, `PROTOTYPES_TEMPLATE_DIR`
- [ ] Implement `WorkspaceManager` class for job workspace lifecycle
- [ ] Update `job.ts` to use isolated workspaces instead of hardcoded paths
- [ ] Add template copying from prototypes to job workspace
- [ ] Implement workspace cleanup on job completion

#### Files to Modify
- `backend/job.ts` - Replace hardcoded `cwd` with workspace directory
- `backend/workspace-manager.ts` - New workspace management system
- Environment configuration for production flexibility

#### Validation
- [ ] Multiple concurrent jobs run without conflicts
- [ ] Backend works with configurable workspace directories
- [ ] Template copying preserves prototype structure

### Phase 2: Auto-Checkpointing (Days 3-4)
**Goal**: Eliminate manual versioning, work on `current.tsx` with automatic history

#### Core Changes
- [ ] Migrate existing prototypes: `v3.tsx` → `current.tsx`, others → `checkpoints/`
- [ ] Implement `CheckpointManager` class for automatic history preservation
- [ ] Create checkpoint before each job starts
- [ ] Remove version parameters from job creation APIs
- [ ] Update job workflow: checkpoint → workspace → modify → sync back to `current.tsx`

#### Files to Modify
- Prototype directories: Convert to new `current.tsx` + `checkpoints/` structure
- `backend/checkpoint-manager.ts` - New checkpoint system
- `backend/job.ts` - Integrate checkpointing into job lifecycle
- Job creation APIs - Remove version parameters
- Database schema - Simplify to remove version arrays

#### Validation
- [ ] All existing prototype history preserved in checkpoints
- [ ] Jobs automatically create checkpoints before starting
- [ ] Changes sync back to `current.tsx` correctly

### Phase 3: Frontend Integration (Day 5)
**Goal**: Update UI for new checkpoint-based workflow

#### Core Changes
- [ ] Remove version selection UI components
- [ ] Update prototype routing to use `current.tsx`
- [ ] Add basic checkpoint history viewer
- [ ] Implement restore-from-checkpoint functionality
- [ ] Update prototype gallery to show current versions

#### Files to Modify
- `ui/src/app/prototype/[concept]/[version]/page.tsx` - Simplify routing
- Prototype gallery components - Remove version complexity
- Add checkpoint history UI components

#### Validation
- [ ] Prototypes load correctly from `current.tsx`
- [ ] Checkpoint history is accessible and functional
- [ ] No broken links or missing functionality

## Key Dependencies

**Phase 1 → Phase 2**: Workspace isolation provides foundation for checkpoint operations  
**Phase 2 → Phase 3**: Auto-checkpointing changes file structure that frontend depends on

## Success Criteria

### Production Readiness
- [ ] Backend deploys independently of frontend location
- [ ] Zero hardcoded paths in production build
- [ ] All prototypes work with new checkpoint system
- [ ] Frontend reflects simplified workflow

### User Experience
- [ ] No manual version management decisions required
- [ ] All existing prototypes still accessible
- [ ] History preservation works automatically
- [ ] Clean, simplified UI for prototype interaction

## Implementation Notes

### Environment Configuration
```bash
# Development (optional, falls back to current behavior)
# No environment variables needed

# Production
WORKSPACES_DIR=/app/workspaces
PROTOTYPES_TEMPLATE_DIR=/app/templates
```

### File Structure Changes
```
Before:
ai-attention-ui/
├── v1.tsx
├── v2.tsx
├── v3.tsx
└── components/

After:
ai-attention-ui/
├── current.tsx              # Latest version
├── checkpoints/             # Automatic history
│   ├── 2025-01-27-14-30.tsx
│   └── 2025-01-27-15-45.tsx
└── components/
```

### Job Workflow Changes
```typescript
// Before
createAndStartJob(command, websocket, 'prototype-iterate', prototypeId, 'v3', params);

// After  
createAndStartJob(command, websocket, 'prototype-iterate', prototypeId, params);
```

## Quick Reference

**Key Files:**
- `backend/job.ts` - Job execution with workspace isolation
- `backend/workspace-manager.ts` - Workspace lifecycle management
- `backend/checkpoint-manager.ts` - Automatic history preservation
- `ui/src/app/prototype/[concept]/page.tsx` - Simplified prototype routing

**Testing Commands:**
- `cd backend && npm run dev` - Test backend with workspace isolation
- `cd ui && npm run dev` - Test frontend with checkpoint system
- Create test job and verify workspace + checkpoint creation

---

**Status**: Ready for implementation - streamlined for rapid v1 deployment