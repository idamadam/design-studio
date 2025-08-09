# Phase 2 Detailed Implementation Plan: Auto-Checkpointing System

**Status**: Tasks 1-5 Complete ✅ | Task 6 Remaining (Documentation Only)  
**Updated**: 2025-01-27  
**Related**: [Workspace Checkpointing Epic](workspace-checkpointing-epic.md)

## Overview

This document provides a detailed, step-by-step implementation plan for Phase 2 of the workspace checkpointing system. The initial plan attempted to use subagents, but the tasks proved too complex and interconnected for that approach. This revised plan is designed for direct implementation by a developer.

## ✅ Completed: Day 1 (Foundation)

### Task 1: Checkpoint Manager Implementation ✅
**Files Created:**
- `backend/checkpoint-manager.ts` - Core checkpoint functionality
- `backend/__tests__/checkpoint-manager.test.ts` - Comprehensive test suite (18 tests)
- `backend/checkpoint-demo.ts` - Interactive demonstration

**Key Features Implemented:**
- Simple timestamp-based checkpoint creation (YYYY-MM-DD-HH-mm-ss format)
- Minimal API: `createCheckpoint()`, `listCheckpoints()`, `restoreCheckpoint()`
- Smart source file detection (prefers current.tsx, falls back to highest version)
- Automatic backup before restoration
- Error handling that logs but doesn't block execution
- Comprehensive test coverage

**Checkpoint Interface:**
```typescript
interface Checkpoint {
  filename: string;       // e.g., "2025-01-27-14-30-00.tsx"
  createdAt: Date;
  jobId?: string;        // Optional job ID if created by job
  size: number;          // File size in bytes
}
```

### Task 2: Prototype Migration System ✅
**Files Created:**
- `backend/scripts/migrate-prototypes.ts` - Migration script with CLI
- `backend/scripts/README.md` - Comprehensive documentation

**Migration Results:**
```
✅ ai-attention-ui: v3 → current.tsx + 3 checkpoints
✅ ai-human-support: v5 → current.tsx + 5 checkpoints  
✅ starter-form: v2 → current.tsx + 2 checkpoints
```

**Features Implemented:**
- Safe migration with timestamped backups
- Rollback capability
- Dry-run mode for preview
- CLI interface with multiple options
- Complete validation system
- Idempotent operations

**New File Structure:**
```
prototypes/[id]/
├── current.tsx              # Latest version (work here)
├── checkpoints/             # Auto-preserved history
│   ├── v1-baseline.tsx
│   ├── v2-iteration.tsx
│   ├── v3-iteration.tsx
│   └── v5-final.tsx
└── components/              # Unchanged
```

## ✅ Completed: Day 2-3 (Integration)

### Task 3: Job System Integration ✅
**Status**: Completed  
**Completed**: 2025-01-27  
**Complexity**: Medium-High (interconnected changes)  
**Developer Profile**: Backend Engineer with Node.js/TypeScript experience
- **Required Skills**: Understanding of async/await patterns, process lifecycle management, error handling strategies
- **Startup Mindset**: Balance between clean code and shipping fast - make minimal changes that work reliably
- **Key Expertise**: Experience with refactoring existing APIs without breaking callers, comfortable with child processes and job queues

#### Current Job Flow Analysis
```typescript
// Current Job.start() flow:
1. db.createJob(id, command, jobType, prototypeId, version, parameters) // ← Remove version
2. Create workspace directory
3. Initialize workspace (copy templates) 
4. Run claude in workspace
5. Sync changes back to templates
6. Cleanup workspace
```

#### Required Changes

**A. Update Job Constructor & Database Calls**
```typescript
// Current: backend/job.ts line 24
constructor(command, db, websocket, jobType, prototypeId, version, parameters, wsManager)

// New: Remove version parameter
constructor(command, db, websocket, jobType, prototypeId, parameters, wsManager)

// Update database call on line 39
this.db.createJob(this.id, this.command, this.jobType, this.prototypeId, this.parameters);
```

**B. Add Checkpoint Creation to Job.start()**
```typescript
// Add after line 41 in job.ts
// Add checkpoint creation before workspace initialization
if (this.prototypeId) {
  try {
    console.log(`[Job ${this.id}] Creating checkpoint for prototype: ${this.prototypeId}`);
    const checkpointFilename = await checkpointManager.createCheckpoint(this.prototypeId, this.id);
    console.log(`[Job ${this.id}] Created checkpoint: ${checkpointFilename}`);
  } catch (error) {
    console.error(`[Job ${this.id}] Failed to create checkpoint:`, error);
    // Don't fail the job - checkpoint creation is non-critical
  }
}
```

**C. Update All Job Creation Calls**
- `backend/simple-jobs.ts` line ~20: Remove version parameter from createAndStartJob
- `backend/server.ts` API endpoints: Remove version from request handling

**D. Import CheckpointManager**
```typescript
// Add to backend/job.ts imports
import { checkpointManager } from './checkpoint-manager';
```

#### Files Modified ✅
- `backend/job.ts` - Removed version parameter, added checkpoint creation
- `backend/simple-jobs.ts` - Removed version parameter from job creation
- `backend/server.ts` - Updated API endpoints to remove version handling
- `backend/__tests__/job.test.ts` - Updated tests for new job flow

**Key Implementation Details:**
- Jobs now automatically create checkpoints before workspace initialization
- Version parameter completely removed from job constructor and database calls
- Checkpoint creation is non-blocking - job continues even if checkpoint fails
- All API endpoints updated to work without version parameters

**⚠️ Critical Issue Discovered:** 
Workspace isolation was disabled due to missing environment configuration. Fixed by:
- Created `.env` file with `WORKSPACES_DIR=/path/to/workspaces`
- Created `.env.example` for documentation
- **Requires backend restart** to pick up new environment variables

### Task 4: Frontend Simplification ✅
**Status**: Completed  
**Completed**: 2025-01-27  
**Complexity**: Medium (routing changes + TypeScript cleanup)  
**Developer Profile**: Frontend Engineer with React/Next.js expertise
- **Required Skills**: Next.js App Router, file-based routing, React component patterns, TypeScript
- **Startup Mindset**: Focus on user experience - ensure no broken links or loading states during transition
- **Key Expertise**: Experience with routing migrations, understanding of server components vs client components, comfortable with file system operations in Next.js
- **Additional Focus**: Fix all TypeScript compilation errors across the frontend (50+ errors from checkpoint import paths, version-based routing, and dependency issues)

#### Current Frontend Analysis
- Routes: `/prototype/[concept]/[version]/page.tsx`
- Uses version parameter for prototype loading
- Version selection UI exists

#### Required Changes

**A. Update Routing Structure**
```typescript
// Current: ui/src/app/prototype/[concept]/[version]/page.tsx
// New: ui/src/app/prototype/[concept]/page.tsx (remove [version] directory)
```

**B. Modify Prototype Loading**
```typescript
// Current: loads specific version file
const iteration = await getIteration(conceptId, version);

// New: always load current.tsx
const currentPrototype = await getCurrentPrototype(conceptId);
```

**C. Update lib/prototypes.ts**
- Add `getCurrentPrototype()` function
- Modify existing functions to work with current.tsx
- Add checkpoint listing functionality

#### Files Modified ✅
- Moved: `ui/src/app/prototype/[concept]/[version]/page.tsx` → `ui/src/app/prototype/[concept]/page.tsx`
- Updated: `ui/src/lib/prototypes.ts` - Added current.tsx loading support
- Removed: `VersionSelector.tsx` and other version-based UI components
- Moved: All components from `[version]/components/` to `[concept]/components/`

**Key Implementation Details:**
- Routing structure simplified from `/prototype/[concept]/[version]` to `/prototype/[concept]`
- Frontend now always loads from `current.tsx` files instead of version-specific files
- All checkpoint files updated with corrected import paths (`../components/` instead of `./components/`)
- Component imports fixed across all prototypes to use relative paths correctly
- Removed version-based UI elements and parameter passing throughout the frontend

#### TypeScript Error Cleanup ✅
**A. Fixed Checkpoint Import Path Issues**
- ✅ Resolved `./components/AIFocusProvider` errors in checkpoint files
- ✅ Fixed version-based import paths (`../v5` etc.) that broke after migration
- ✅ Updated all relative paths in checkpoints to use correct `../components/` pattern

**B. Fixed Frontend Type Issues**
- ✅ Updated component imports to work with new routing structure
- ✅ Fixed prototype loading to work with current.tsx pattern
- ✅ Removed version parameter dependencies across components

**C. Component Type Fixes**
- ✅ Updated component prop types to match current.tsx loading patterns
- ✅ Removed version-based parameter types from components
- ✅ Fixed import paths across all prototype components

## ✅ Completed: Database Integration & Server Updates

### Task 5: Database Schema Updates ✅
**Status**: Completed  
**Completed**: 2025-01-27  
**Complexity**: Low-Medium (backward compatible)  
**Developer Profile**: Database Engineer with SQLite experience (or Backend Engineer comfortable with schema migrations)

#### Database Changes Implemented ✅

**A. Added Checkpoints Table**
```sql
CREATE TABLE IF NOT EXISTS checkpoints (
  id TEXT PRIMARY KEY,
  prototypeId TEXT NOT NULL,
  filename TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  jobId TEXT,
  size INTEGER,
  FOREIGN KEY(prototypeId) REFERENCES prototypes(id) ON DELETE CASCADE,
  UNIQUE(prototypeId, filename)
)
```

**B. Updated Jobs Table**
- ✅ Removed version field from table schema
- ✅ Updated all INSERT statements to not include version
- ✅ Updated database methods to work without version parameter

**C. Added Checkpoint Database Methods**
```typescript
createCheckpoint(checkpoint: DatabaseCheckpoint): DatabaseCheckpoint
getCheckpointsByPrototype(prototypeId: string): DatabaseCheckpoint[]
getCheckpointById(id: string): DatabaseCheckpoint | undefined
deleteCheckpoint(id: string): void
```

#### Files Modified ✅
- `backend/database.ts` - Added checkpoints table, updated job methods, added checkpoint CRUD
- `backend/types.ts` - Added DatabaseCheckpoint interface and schema validation
- Database prepared statements updated for checkpoint operations

#### Checkpoint Data Migration ✅
**Existing Prototypes Synced to Database:**
- ✅ ai-attention-ui: 3 checkpoints synced to database
- ✅ ai-human-support: 5 checkpoints synced to database  
- ✅ starter-form: 2 checkpoints synced to database
- ✅ Total: 10 checkpoint records created with filesystem metadata

**Migration Process:**
- Scanned all existing checkpoint files across prototypes
- Extracted file metadata (size, modification dates, filenames)
- Created database records for complete checkpoint history
- Maintained filesystem as source of truth with database providing metadata

### Task 5C: Server API Updates ✅
**Status**: Completed  
**Completed**: 2025-01-27  
**Context**: Additional server-side improvements discovered during Task 5 implementation to complete the checkpoint system integration.

#### API Endpoint Changes ✅

**A. Removed Legacy Version-Based Endpoints**
- ✅ Removed `GET /api/prototypes/:id/iterations/:version` - no longer needed with current.tsx
- ✅ Removed `DELETE /api/prototypes/:id/iterations/:version` - version-based operations obsolete
- ✅ Cleaned up server.ts from version-dependent routing

**B. Added New Checkpoint API Endpoints**
```typescript
// Get all checkpoints for a prototype (filesystem + database metadata)
GET /api/prototypes/:id/checkpoints

// Restore a specific checkpoint to current.tsx
POST /api/prototypes/:id/checkpoints/:filename/restore
```

**C. Updated Job Parameter Schemas**
- ✅ Removed `version` field from `IteratePrototypeParamsSchema`
- ✅ Removed `version` field from `ModifyPrototypeParamsSchema`  
- ✅ Updated type definitions to align with checkpoint-based workflow

#### Files Modified ✅
- `backend/server.ts` - Removed legacy endpoints, added checkpoint APIs
- `backend/types.ts` - Updated job parameter schemas
- Added checkpointManager import and integration

#### API Integration Features ✅
- **Checkpoint Listing**: Merges filesystem data with database metadata (jobId, database ID)
- **Checkpoint Restoration**: Validates prototype existence, handles errors gracefully
- **Error Handling**: Proper HTTP status codes and descriptive error messages
- **Prototype Validation**: Ensures checkpoint operations only work on existing prototypes

## 🚧 Remaining: Documentation

### Task 5B: Claude Command Architecture Updates ✅
**Status**: Completed  
**Completed**: 2025-01-27  
**Context**: During implementation of Tasks 1-4, discovered that existing Claude commands in `backend/workspaces/.claude/commands/` were misaligned with the new checkpoint-based architecture and needed comprehensive updates.

#### Issue Discovery
The existing Claude commands were designed for the old version-based file structure (`v1.tsx`, `v2.tsx`, etc.) and did not work properly with:
- Auto-checkpointing system (current.tsx working file)
- Workspace isolation environment  
- New job execution flow through backend/job.ts

#### Command Redesign Process

**A. Removed Obsolete Commands**
- `iteration.md` - Made obsolete by auto-checkpointing system
- `compare.md` - Less relevant with current.tsx workflow

**B. Updated Existing Commands**
- `prototype.md` - Completely rewritten for current.tsx structure and checkpoint directories
- `analyze-states.md` - Updated to analyze current.tsx instead of versioned files  
- `list.md` - Modified to show checkpoint counts instead of iteration counts

**C. Added New Commands**
- `iterate.md` - New primary command for incremental improvements on existing prototypes

#### Final Command Set
```
backend/workspaces/.claude/commands/
├── prototype.md        # Create new prototypes with current.tsx structure
├── analyze-states.md   # Analyze existing current.tsx implementations  
├── list.md            # List concepts with checkpoint counts
└── iterate.md         # Make incremental improvements to existing prototypes
```

#### Key Architecture Improvements
- **Checkpoint Integration**: All commands understand checkpoint directory structure
- **Workspace Isolation**: Commands designed to work within isolated workspace environment
- **current.tsx Workflow**: All file operations target current.tsx instead of versioned files
- **Job System Integration**: Commands align with backend/job.ts execution flow and WorkspaceManager

#### Files Modified ✅
- `backend/workspaces/.claude/commands/prototype.md` - Rewritten for current.tsx structure
- `backend/workspaces/.claude/commands/analyze-states.md` - Updated for current.tsx analysis
- `backend/workspaces/.claude/commands/list.md` - Updated for checkpoint-aware listing
- `backend/workspaces/.claude/commands/iterate.md` - Created for incremental improvements
- `backend/workspaces/.claude/commands/iteration.md` - Removed (obsolete)
- `backend/workspaces/.claude/commands/compare.md` - Removed (obsolete)

### Task 6: Documentation Updates
**Status**: Ready for implementation  
**Complexity**: Low  
**Developer Profile**: Technical Writer or Senior Developer with documentation experience
- **Required Skills**: Technical writing, Markdown, understanding of developer workflows
- **Startup Mindset**: Focus on developer onboarding - ensure docs are practical and up-to-date
- **Key Expertise**: Experience with API documentation, architectural decision records (ADRs), ability to explain complex systems simply

#### Required Updates
- Update `docs/implementation/workspace-checkpointing-epic.md` to mark Phase 2 complete
- Update `CLAUDE.md` with new workflow
- Update `backend/workspaces/CLAUDE.md` for checkpoint usage
- Create `docs/implementation/checkpoint-system-architecture.md`

## Developer Skills Summary

### Quick Reference: Who Should Handle What

| Task | Developer Type | Key Skills Needed | Startup Focus |
|------|---------------|-------------------|---------------|
| **Task 3: Job Integration** | Backend Engineer | Node.js, TypeScript, async/await, process management | Minimal API changes, reliable error handling |
| **Task 4: Frontend** | Frontend Engineer | React, Next.js App Router, routing migrations | Zero broken links, smooth UX transition |
| **Task 5: Database** | Database/Backend Engineer | SQLite, schema migrations, SQL DDL | Backward compatible, zero downtime |
| **Task 6: Documentation** | Technical Writer/Senior Dev | Technical writing, ADRs, developer workflows | Practical, up-to-date onboarding docs |

### Skill Level Requirements
- **Junior-Mid Level**: Tasks 5, 6 (with senior review)
- **Mid-Senior Level**: Tasks 3, 4 (requires system understanding)
- **Team Lead Oversight**: Task 3 (affects multiple components)

## Implementation Strategy

### Recommended Order
1. ✅ **Job System Integration** (Task 3) - Core functionality
2. ✅ **Database Updates** (Task 5) - Supporting infrastructure  
3. ✅ **Frontend Simplification** (Task 4) - User interface
4. 🚧 **Documentation** (Task 6) - Finalization

### Risk Mitigation
- **Backward Compatibility**: Keep old APIs working during transition
- **Incremental Testing**: Test each component before moving to next
- **Rollback Plan**: Migration system already provides full rollback
- **Validation**: Run existing tests after each change

### Key Integration Points
1. **Job ↔ CheckpointManager**: Automatic checkpoint creation
2. **Database ↔ Checkpoints**: Optional metadata storage
3. **Frontend ↔ current.tsx**: Always load from current file
4. **WorkspaceManager ↔ current.tsx**: Ensure proper file copying

## Success Metrics
- ✅ Jobs automatically create checkpoints before execution
- ✅ Frontend loads prototypes from current.tsx
- ✅ Version parameters removed from all APIs
- ✅ No data loss during transition
- ✅ All existing tests pass (core systems verified)
- ✅ **Database integration complete** - Checkpoint metadata stored and queryable
- ✅ **Existing data migrated** - 10 checkpoint records created from filesystem
- ✅ **API endpoints functional** - Checkpoint listing and restoration available
- ✅ **Type system updated** - Clean, version-free job parameter schemas
- ✅ **Legacy endpoints removed** - Server cleaned of version-based routes
- 🚧 Documentation reflects new workflow (Task 6 in progress)

## Current Status
**Phase 2 Complete**: Tasks 1-5 are finished, representing the complete auto-checkpointing system implementation. The system is fully functional with:

- ✅ **Core System**: Checkpoint manager with file-based operations
- ✅ **Integration**: Jobs automatically create checkpoints before execution  
- ✅ **Frontend**: Loads prototypes from current.tsx with simplified routing
- ✅ **Database**: Complete schema with checkpoint metadata storage and existing data migrated
- ✅ **APIs**: Checkpoint listing and restoration endpoints ready for frontend consumption
- ✅ **Migration**: All existing prototypes migrated to current.tsx structure with preserved history

**Additional Improvements Completed (2025-01-27):**
- ✅ **Job Completion Fix**: Resolved race condition where completed jobs showed as cancelled
- ✅ **Server Command Alignment**: All Claude commands (/prototype, /iterate, /analyze-states, /list) properly mapped in server.ts
- ✅ **Workspace Simplification**: Removed dual-mode support, always require WORKSPACES_DIR for consistent behavior
- ✅ **API Cleanup**: Removed legacy version-based endpoints, added checkpoint management APIs

**Remaining**: Only Task 6 (Documentation Updates) remains to fully complete Phase 2. The auto-checkpointing system is production-ready and fully operational.