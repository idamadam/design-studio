# Workspace Isolation + Auto-Checkpointing Epic

**Status**: Phase 1 Complete ✅ | Phase 2 Ready  
**Goal**: Production-ready v1 with workspace isolation and automatic checkpointing  
**Timeline**: 5 days rapid development

## Overview

This epic combines two major architectural changes:
1. **Workspace Isolation** (ADR-002): Deploy backend independently with job-specific workspaces
2. **Auto-Checkpointing** (ADR-003): Replace manual versioning with automatic history preservation

## Implementation Phases

### Phase 1: Workspace Isolation ✅ COMPLETE
**Goal**: Backend can deploy independently with job isolation

#### Core Changes ✅
- [x] Add environment configuration: `WORKSPACES_DIR`, `PROTOTYPES_TEMPLATE_DIR`
- [x] Implement `WorkspaceManager` class for job workspace lifecycle
- [x] Update `job.ts` to use isolated workspaces instead of hardcoded paths
- [x] Add template copying from prototypes to job workspace
- [x] Implement workspace cleanup on job completion
- [x] Update all async method callers (`simple-jobs.ts`, `server.ts`)
- [x] Fix test suite for async job operations

#### Files Modified ✅
- `backend/job.ts` - Replaced hardcoded `cwd` with workspace directory, made async
- `backend/workspace-manager.ts` - **NEW** Complete workspace management system
- `backend/simple-jobs.ts` - Updated for async job operations
- `backend/server.ts` - Updated API endpoints for async operations
- All test files - Updated to handle async job methods
- `package.json` - Added `fs-extra` dependency

#### Validation ✅
- [x] Multiple concurrent jobs run without conflicts
- [x] Backend works with configurable workspace directories
- [x] Template copying preserves prototype structure
- [x] Development workflow unchanged (fallback behavior)
- [x] Production deployment ready with env vars
- [x] Workspace cleanup working correctly
- [x] Frontend integration tested and working

#### Implementation Notes
**Zero Breaking Changes**: Development mode (no env vars) uses original `../ui/prototypes` behavior
**Production Ready**: Set `WORKSPACES_DIR` and `PROTOTYPES_TEMPLATE_DIR` for isolation
**Concurrent Safe**: Each job gets isolated `job-{id}` workspace
**Auto Cleanup**: Workspaces removed after job completion
**Error Resilient**: Graceful fallbacks for all workspace operations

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
- [x] Backend deploys independently of frontend location ✅
- [x] Zero hardcoded paths in production build ✅
- [ ] All prototypes work with new checkpoint system (Phase 2)
- [ ] Frontend reflects simplified workflow (Phase 2)

### User Experience
- [x] Development workflow unchanged (zero breaking changes) ✅
- [x] Multiple concurrent jobs work without conflicts ✅
- [ ] No manual version management decisions required (Phase 2)
- [ ] All existing prototypes still accessible (Phase 2)
- [ ] History preservation works automatically (Phase 2)
- [ ] Clean, simplified UI for prototype interaction (Phase 2)

## Implementation Notes

### Environment Configuration ✅
```bash
# Development (default - no breaking changes)
# No environment variables needed - uses ../ui/prototypes directly

# Production/Testing (workspace isolation enabled)
WORKSPACES_DIR=/app/workspaces           # Where job workspaces are created
PROTOTYPES_TEMPLATE_DIR=/app/templates   # Source templates to copy

# Example: Local testing
WORKSPACES_DIR=$PWD/workspaces
PROTOTYPES_TEMPLATE_DIR=$PWD/../ui/prototypes
```

### Workspace Lifecycle ✅
1. **Job Start**: Create `job-{id}` directory in `WORKSPACES_DIR`
2. **Initialize**: Copy all prototypes from `PROTOTYPES_TEMPLATE_DIR`
3. **Execute**: Claude runs in isolated workspace
4. **Complete**: Sync changes back to templates (if successful)
5. **Cleanup**: Remove workspace directory

### Key Features ✅
- **Deterministic Paths**: `{WORKSPACES_DIR}/job-{jobId}`
- **Concurrent Safety**: Each job completely isolated
- **Error Handling**: Non-blocking cleanup and sync errors
- **Development Compatibility**: Falls back to original behavior
- **Production Flexibility**: Configurable storage locations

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

**Status**: 
- ✅ **Phase 1 Complete**: Workspace isolation production-ready
- 🚀 **Phase 2 Ready**: Auto-checkpointing implementation can begin
- 🎯 **Next Steps**: Implement `CheckpointManager` and migrate to `current.tsx` structure