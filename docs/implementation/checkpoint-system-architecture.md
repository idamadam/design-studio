# Checkpoint System Architecture

**Created**: 2025-01-27  
**Status**: Production Ready  
**Related**: [Phase 2 Implementation Plan](phase-2-detailed-implementation-plan.md)

## Overview

The Design Studio checkpoint system provides automatic history preservation for prototype development, replacing manual version management with an automated workflow that creates timestamped backups before each job execution.

## System Architecture

### Core Components

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend UI   │    │   Backend APIs   │    │   File System  │
│                 │    │                  │    │                 │
│ CheckpointPanel │◄──►│ Checkpoint       │◄──►│ current.tsx     │
│ PreviewModal    │    │ Manager          │    │ checkpoints/    │
│ RestoreDialog   │    │                  │    │                 │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                               │
                               ▼
                       ┌──────────────────┐
                       │   Database       │
                       │                  │
                       │ Checkpoint       │
                       │ Metadata         │
                       └──────────────────┘
```

### Data Flow

1. **Job Initiation**: User starts a job through frontend
2. **Checkpoint Creation**: Backend automatically creates checkpoint before workspace initialization
3. **Job Execution**: Claude processes prototype in isolated workspace
4. **Result Sync**: Changes sync back to `current.tsx`
5. **History Preservation**: Original content preserved in timestamped checkpoint

## File Structure

### Before (Version-Based)
```
prototypes/
├── ai-attention-ui/
│   ├── v1.tsx
│   ├── v2.tsx
│   ├── v3.tsx
│   └── components/
```

### After (Checkpoint-Based)
```
prototypes/
├── ai-attention-ui/
│   ├── current.tsx              # Latest working version
│   ├── checkpoints/             # Automatic history
│   │   ├── 2025-01-27-14-30-00.tsx
│   │   ├── 2025-01-27-15-45-12.tsx
│   │   ├── v1-baseline.tsx
│   │   ├── v2-iteration.tsx
│   │   └── v3-final.tsx
│   └── components/
```

## Backend Implementation

### CheckpointManager Class

```typescript
class CheckpointManager {
  // Core operations
  createCheckpoint(prototypeId: string, jobId?: string): Promise<string>
  listCheckpoints(prototypeId: string): Promise<Checkpoint[]>
  restoreCheckpoint(prototypeId: string, filename: string): Promise<void>
  
  // Internal methods
  private getSourceFile(prototypeId: string): string
  private generateFilename(jobId?: string): string
  private validatePrototype(prototypeId: string): boolean
}
```

### Key Features

- **Timestamp-Based Naming**: `YYYY-MM-DD-HH-mm-ss.tsx` format
- **Smart Source Detection**: Prefers `current.tsx`, falls back to highest version
- **Automatic Backup**: Creates backup before restoration
- **Error Resilience**: Logs errors but doesn't block job execution
- **Job Integration**: Links checkpoints to job IDs for traceability

### Database Schema

```sql
CREATE TABLE checkpoints (
  id TEXT PRIMARY KEY,
  prototypeId TEXT NOT NULL,
  filename TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  jobId TEXT,
  size INTEGER,
  FOREIGN KEY(prototypeId) REFERENCES prototypes(id) ON DELETE CASCADE,
  UNIQUE(prototypeId, filename)
);
```

### API Endpoints

```typescript
// List all checkpoints for a prototype
GET /api/prototypes/:id/checkpoints
Response: Checkpoint[]

// Restore a specific checkpoint
POST /api/prototypes/:id/checkpoints/:filename/restore
Response: { success: boolean, message: string }

// Get checkpoint content (for preview)
GET /api/prototypes/:id/checkpoints/:filename/content
Response: { content: string }
```

## Frontend Implementation

### Component Architecture

```
CheckpointPanel (Main Interface)
├── CheckpointList (Display checkpoints)
│   └── CheckpointItem (Individual checkpoint)
│       ├── PreviewButton → CheckpointPreview modal
│       └── RestoreButton → RestoreConfirmDialog
│
CheckpointPreview (Preview Modal)
├── DiffViewer (Content comparison)
│   ├── SideBySideDiff
│   ├── UnifiedDiff
│   └── RawPreview
└── RestoreConfirmDialog (Confirmation)
```

### Key Components

#### CheckpointPanel.tsx
- Lists all checkpoints for current prototype
- Provides preview and restore actions
- Handles loading states and error conditions
- Integrates with IterationPageClient sidebar

#### CheckpointPreview.tsx
- Visual diff preview before restoration
- Multiple diff view modes (side-by-side, unified, raw)
- Content comparison with highlighting
- Safe restoration workflow

#### DiffViewer.tsx
- Multi-mode diff visualization
- Syntax highlighting support
- Line-by-line change indicators
- Character-level diff highlighting

### User Experience Features

- **Visual Preview**: See exact changes before restoration
- **Safety Confirmations**: Multiple confirmation layers prevent data loss
- **Loading States**: Clear feedback during async operations
- **Error Handling**: Graceful error recovery and user messaging
- **Responsive Design**: Works across desktop and mobile viewports

## Job System Integration

### Automatic Checkpoint Creation

```typescript
// In job.ts - before workspace initialization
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

### Version Parameter Removal

The system eliminated version parameters from:
- Job constructor and database calls
- API endpoint parameters  
- Frontend routing and components
- Job creation workflows

### Workspace Isolation

Jobs run in isolated workspaces with:
- Separate workspace directory per job (`job-{id}`)
- Template copying from prototype directory
- Change synchronization back to `current.tsx`
- Automatic workspace cleanup

## Migration System

### Prototype Migration Process

1. **Discovery**: Scan existing prototypes for version files
2. **Analysis**: Identify highest version number for current.tsx
3. **Migration**: 
   - Copy highest version → `current.tsx`
   - Move other versions → `checkpoints/` with preserved names
4. **Database Sync**: Create checkpoint records with filesystem metadata
5. **Validation**: Verify migration success and file integrity

### Migration Results

- **ai-attention-ui**: v3 → current.tsx + 3 checkpoints
- **ai-human-support**: v5 → current.tsx + 5 checkpoints  
- **starter-form**: v2 → current.tsx + 2 checkpoints
- **Total**: 10 checkpoint records created

## Performance Considerations

### Optimization Strategies

- **Lazy Loading**: Checkpoint content loaded on demand
- **Pagination**: Large checkpoint lists paginated
- **Caching**: API responses cached for repeated requests
- **Diff Optimization**: Large file diffs computed asynchronously
- **File Size Limits**: Checkpoint size monitoring and limits

### Monitoring

- Checkpoint creation frequency and success rates
- File system usage in checkpoint directories
- Database query performance for checkpoint operations
- Frontend loading times for checkpoint interfaces

## Security & Data Safety

### Data Protection

- **Automatic Backups**: Restoration creates backup before overwriting
- **Atomic Operations**: File operations are atomic to prevent corruption
- **Validation**: Content validation before checkpoint creation and restoration
- **Access Control**: Prototype-scoped checkpoint access

### Error Recovery

- **Graceful Degradation**: System continues without checkpointing if errors occur
- **Rollback Capability**: Migration system provides full rollback
- **Data Integrity**: Comprehensive validation prevents data loss
- **Audit Trail**: Complete logging of checkpoint operations

## Development Workflow

### For Developers

1. **Always work in `current.tsx`** - never modify checkpoint files directly
2. **Submit jobs through frontend** - triggers automatic checkpoint creation
3. **Use checkpoint interface** - preview and restore from history when needed
4. **Monitor logs** - checkpoint creation logged for debugging

### For System Maintenance

1. **Monitor disk usage** - checkpoint directories can grow over time
2. **Database maintenance** - periodic cleanup of orphaned checkpoint records
3. **Backup strategy** - regular backups of prototype directories
4. **Performance monitoring** - track checkpoint operation performance

## Future Enhancements

### Planned Features

- **Checkpoint Tagging**: User-defined tags for important checkpoints
- **Bulk Operations**: Restore multiple prototypes to specific timestamps
- **Checkpoint Analytics**: Usage patterns and history analysis
- **Compression**: Automatic compression of old checkpoints
- **Cloud Storage**: Optional cloud backup for checkpoint history

### Scalability Considerations

- **Distributed Storage**: Support for distributed file systems
- **Database Partitioning**: Partition checkpoint metadata by prototype
- **API Rate Limiting**: Protect checkpoint APIs from abuse
- **Background Processing**: Async checkpoint creation for large files

## Troubleshooting

### Common Issues

1. **Checkpoint Creation Fails**
   - Check prototype directory exists
   - Verify file permissions
   - Check disk space availability

2. **Restoration Errors**
   - Validate checkpoint file exists
   - Check current.tsx is writable
   - Verify backup creation succeeds

3. **Frontend Loading Issues**
   - Check API endpoint connectivity
   - Verify checkpoint list API response
   - Monitor network request timeouts

### Debug Commands

```bash
# Check checkpoint directory
ls -la ui/prototypes/[prototype-id]/checkpoints/

# Verify database records
sqlite3 backend/database.db "SELECT * FROM checkpoints WHERE prototypeId='[id]';"

# Test checkpoint creation
curl -X POST http://localhost:8000/api/prototypes/[id]/checkpoints

# Monitor job logs
tail -f backend/job-logs.txt
```

This architecture provides a robust, automated checkpoint system that preserves prototype development history while simplifying the user workflow and maintaining data safety throughout the development process.