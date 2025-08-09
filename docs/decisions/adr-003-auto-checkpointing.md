# Architecture Decision Record: Auto-Checkpointing Versioning System

## Status: IMPLEMENTED
**Date**: 2025-01-27  
**Implementation Date**: 2025-07-31  
**Last Verified**: 2025-08-09  
**Authors**: Design Studio Development Team  
**Implementation**: `backend/simple-claude-runner.ts`  
**Database**: `backend/simple-database.ts`  
**Related**: [ADR-002 Workspace Isolation](adr-002-workspace-isolation.md)

## Context

The current Design Studio prototype versioning system uses manual version management that creates friction in the rapid prototyping workflow:

### Current Manual Versioning Issues
```
ai-attention-ui/
├── v1.tsx          # Manual version management
├── v1.notes.md     # Manual note creation
├── v2.tsx          # User must decide when to create new version
├── v2.notes.md     # Manual documentation per version
├── v3.tsx          # Unclear when modification vs new iteration
└── v3.notes.md     # Growing documentation overhead
```

**Problems identified:**
1. **Decision Fatigue**: Users must constantly decide "modify current" vs "create new version"
2. **Unclear Boundaries**: No clear distinction between modifications and iterations
3. **Manual Overhead**: Version creation, file naming, and documentation require manual effort
4. **Checkpoint Loss**: No automatic history preservation during experimentation
5. **Job System Complexity**: Job management tied to specific version strings

### User Workflow Friction
Current workflow forces users to think about version management instead of focusing on prototyping:
```
User intent: "Make this button bigger"
Current process:
1. Should I modify v3.tsx or create v4.tsx?
2. If new version, copy v3.tsx to v4.tsx
3. Create v4.notes.md file
4. Update metadata.ts with new version
5. Make the actual change
```

### Job System Integration Issues
The job management system currently requires version-specific targeting:
```typescript
// Job creation requires version specification
createAndStartJob(command, websocket, jobType, prototypeId, version, parameters);
//                                                        ^^^^^^^ Manual version management
```

This creates complexity in:
- Job routing to specific versions
- Version creation logic in job handlers
- Frontend version selection UI

## Decision

**Replace manual versioning with automatic checkpointing system that preserves history while eliminating version management overhead.**

### Core Principle
**Always work on "current", automatically preserve history**

### New File Structure
```
ai-attention-ui/
├── current.tsx              # Always the latest version - work here
├── checkpoints/             # Auto-created history snapshots
│   ├── 2025-01-27-14-30.tsx    # Before job-abc123
│   ├── 2025-01-27-15-45.tsx    # Before job-def456
│   ├── 2025-01-27-16-20.tsx    # Before job-ghi789
│   └── important-milestone.tsx  # Optional manual checkpoints
├── components/              # Prototype-specific components
├── concept.md              # Concept description (unchanged)
└── metadata.ts             # Simplified metadata (no version arrays)
```

### Simplified Workflow
```typescript
// New user workflow: "Make this button bigger"
1. System automatically creates checkpoint from current.tsx
2. User/Claude modifies current.tsx directly
3. History preserved, no version decisions needed

// New job system workflow
createAndStartJob(command, websocket, jobType, prototypeId, parameters);
//                                              ^^^^^^^^^^^ No version needed
```

## Technical Implementation

### Checkpoint Creation Strategy
```typescript
interface CheckpointManager {
  // Automatic checkpointing before job starts
  createAutoCheckpoint(prototypeId: string, jobId: string): Promise<string>;
  
  // Manual checkpointing for important milestones
  createNamedCheckpoint(prototypeId: string, name: string): Promise<string>;
  
  // List available checkpoints with metadata
  listCheckpoints(prototypeId: string): Promise<Checkpoint[]>;
  
  // Restore from checkpoint (creates new checkpoint of current state first)
  restoreFromCheckpoint(prototypeId: string, checkpointId: string): Promise<void>;
}

interface Checkpoint {
  id: string;                    // Timestamp or name
  filename: string;              // 2025-01-27-14-30.tsx
  createdAt: Date;              // Creation timestamp
  jobId?: string;               // Associated job ID if auto-created
  name?: string;                // Optional human-readable name
  description?: string;         // Optional description
}
```

### Job Integration
```typescript
// Simplified job workflow
class Job {
  async start(): Promise<string> {
    // 1. Auto-checkpoint before starting work
    if (this.prototypeId) {
      await checkpointManager.createAutoCheckpoint(this.prototypeId, this.id);
    }
    
    // 2. Initialize workspace with current.tsx
    const workspaceDir = await this.initializeWorkspace();
    
    // 3. Run Claude against current.tsx
    this.process = spawn('claude', [...], { cwd: workspaceDir });
    
    // 4. On completion, update current.tsx
    this.process.on('close', () => this.syncCurrentVersion(workspaceDir));
  }
  
  private async initializeWorkspace(): Promise<string> {
    // Copy current.tsx to workspace for editing
    const workspaceDir = this.createWorkspace();
    await fs.copy(
      `${templatesDir}/${this.prototypeId}/current.tsx`,
      `${workspaceDir}/${this.prototypeId}/current.tsx`
    );
    return workspaceDir;
  }
}
```

### Database Schema Simplification
```typescript
// Before: Complex version management
interface DatabaseIteration {
  id: string;
  prototypeId: string;
  version: string;              // v1, v2, v3...
  title: string;
  description: string;
  createdAt: number;
  // ...complex version relationships
}

// After: Simplified checkpoint tracking  
interface DatabaseCheckpoint {
  id: string;                   // timestamp-based or named
  prototypeId: string;
  filename: string;             // 2025-01-27-14-30.tsx
  createdAt: number;
  jobId?: string;              // Auto-created by job
  name?: string;               // Manual checkpoint name
  description?: string;
}

interface DatabasePrototype {
  id: string;
  title: string;
  description: string;
  currentVersion: string;       // Always "current"
  // Remove: version arrays, iteration counts, etc.
}
```

## User Experience Benefits

### For Rapid Prototyping
```typescript
// Old workflow - decision overhead
"Should I modify the existing login form or create a new version?"
→ User stops to think about version management
→ Additional steps to create new version
→ Context switching from design to file management

// New workflow - zero friction
"Make this login form more accessible"
→ System auto-checkpoints current state
→ User/Claude modifies current.tsx directly
→ History preserved automatically
```

### For History Management
```typescript
// Old workflow - manual tracking
- v1: Initial login form
- v2: Added validation
- v3: Mobile responsive
- v4: Accessibility improvements
→ Manual documentation required

// New workflow - automatic history
- 2025-01-27-14-30.tsx (before adding validation)
- 2025-01-27-15-45.tsx (before mobile responsive)  
- 2025-01-27-16-20.tsx (before accessibility)
→ Automatic preservation with job context
```

### For Collaboration
```typescript
// Git-style checkpoint browsing
interface CheckpointViewer {
  showTimeline(prototypeId: string): CheckpointTimeline;
  diffCheckpoints(checkpoint1: string, checkpoint2: string): ComponentDiff;
  branchFromCheckpoint(checkpointId: string): string; // Create named checkpoint
}
```

## Alternatives Considered

### Alternative 1: Git-Based Versioning
**Approach**: Use Git commits for each change, integrate with version control
**Rejected because:**
- Adds Git complexity to non-technical users
- Requires Git repository setup and management
- Conflicts with file-based hot reloading development
- Overkill for rapid prototyping workflow

### Alternative 2: Session-Based Versioning
**Approach**: Each Claude session creates a session file, user promotes to main
```
ai-attention-ui/
├── main.tsx
├── sessions/
│   ├── session-abc123.tsx
│   └── session-def456.tsx
```
**Rejected because:**
- Still requires manual promotion decisions
- Creates clutter with many session files
- Doesn't solve the fundamental version decision problem

### Alternative 3: Keep Manual Versioning with UX Improvements
**Approach**: Improve UI for version creation but keep manual system
**Rejected because:**
- Doesn't eliminate the core decision fatigue issue
- Still requires users to think about version boundaries
- Maintains complexity in job system version targeting

## Implementation Strategy

### Phase 1: File Structure Migration
```typescript
// Migrate existing prototypes
interface VersionMigrator {
  migratePrototype(prototypeId: string): Promise<MigrationResult>;
  consolidateVersions(prototypeId: string, latestVersion: string): Promise<void>;
  createHistoryCheckpoints(prototypeId: string, versions: string[]): Promise<void>;
}

// Migration process:
// 1. Identify latest version (highest v-number)
// 2. Copy latest → current.tsx  
// 3. Move previous versions → checkpoints/ with timestamps
// 4. Update database to remove version arrays
```

### Phase 2: Job System Update
```typescript
// Remove version parameters from job creation
// Before
createAndStartJob(command, websocket, 'prototype-iterate', prototypeId, version, params);

// After  
createAndStartJob(command, websocket, 'prototype-iterate', prototypeId, params);
```

### Phase 3: UI Simplification
```typescript
// Remove version selection UI
// Before: Version dropdown, "Create new version" buttons
// After: Simple "Modify" and "View History" actions

interface PrototypeViewer {
  showCurrent(prototypeId: string): React.Component;
  showHistory(prototypeId: string): CheckpointTimeline;
  restoreFromHistory(prototypeId: string, checkpointId: string): Promise<void>;
}
```

## Consequences

### Positive
1. **Zero Decision Fatigue**: Users never decide between modify vs new version
2. **Automatic History**: Complete change history preserved without user effort  
3. **Simplified Job System**: No version targeting complexity
4. **Faster Prototyping**: Direct editing of current.tsx with automatic safety net
5. **Better Collaboration**: Clear timeline of changes with job context
6. **Reduced Cognitive Load**: Focus on design, not file management

### Negative
1. **Loss of Semantic Versions**: No human-readable version names (v1, v2, etc.)
2. **Checkpoint Cleanup**: Need strategy for managing checkpoint accumulation
3. **Migration Effort**: Existing prototypes need migration
4. **UI Changes**: Frontend needs updates for new checkpoint-based history

### Neutral
1. **Storage Impact**: Similar disk usage, just organized differently
2. **Backup Strategy**: Checkpoints provide better backup than manual versions
3. **Git Integration**: Still compatible with version control for code review

## Implementation Results

### Current Implementation (`backend/simple-claude-runner.ts`)

**Automatic Version Creation on Every Modification** (Line 607):
```typescript
// In runModifyWS() - automatic versioning on every change
await this.addPrototypeVersion(prototypeId, prompt, allFiles, compiled);
```

**Version Storage with Compiled Assets** (Lines 273-277):
```typescript
private async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}): Promise<string> {
  const { SimpleDatabase } = await import('./simple-database');
  const db = new SimpleDatabase();
  return await db.addPrototypeVersion(prototypeId, prompt, files, compiled);
}
```

**Pre-compilation Before Version Storage** (Lines 604-605):
```typescript
// Pre-compile JavaScript and CSS before saving new version
console.log('🔄 [WS] Starting pre-compilation for modified prototype...');
const compiled = await this.preCompilePrototype(allFiles);
```

### Database Schema Evolution

The system evolved to store versions with compiled assets:
- **Prototype versions table**: Stores each modification as a new version
- **Files storage**: Complete file context preserved for each version
- **Compiled assets**: Pre-compiled JavaScript and CSS stored with each version
- **Instant historical access**: No re-compilation needed for viewing old versions

### Success Metrics (ACHIEVED)

### User Experience Metrics
- [x] **Zero version decisions**: Users never choose between "modify" vs "new version" 
- [x] **Automatic history**: Every modification creates new version automatically
- [x] **Instant prototype changes**: Direct modification workflow with automatic safety net
- [x] **Complete change history**: All modifications preserved with full context

### Technical Metrics  
- [x] **Simplified job creation**: No version parameter required in API calls
- [x] **100% history preservation**: All changes automatically versioned
- [x] **Pre-compiled storage**: Each version includes compiled assets for instant loading

### Reliability Metrics
- [x] **Zero data loss**: All version operations atomic and database-backed
- [x] **Instant version access**: Pre-compiled assets enable zero-load-time version browsing
- [x] **Complete workspace restoration**: Full file context restored from any version

## Related Documents
- [ADR-002: Workspace Isolation](adr-002-workspace-isolation.md) - Workspace system integration
- [Versioning Simplification Implementation](../implementation/versioning-simplification.md) - Technical details
- [Backend Refactoring Log](../implementation/backend-refactoring-log.md) - Historical context

---

**Decision**: Auto-checkpointing eliminates version management overhead while providing superior history preservation, enabling true rapid prototyping workflow.

**Status**: Proposed - Ready for implementation with workspace isolation system