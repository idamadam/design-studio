# ADR-004: Unified Database Architecture for Prototypes, Iterations, and Notes

## Status
**PROPOSED** - Not yet implemented, documented for future consideration

## Context

The current Design Studio architecture stores prototype data in a hybrid file system + database approach:

### Current Issues
- **Next.js compilation errors**: `.notes.md` files cause "Unknown module type" errors during build
- **Split data model**: Prototypes use database, checkpoints use file system, notes use separate files
- **Complex synchronization**: Multiple systems need to stay in sync (files, database, API)
- **File system dependencies**: Dynamic imports, file I/O operations, build-time scanning

### Current Architecture
```
Database:
├── prototypes (metadata only)
└── iterations (limited data)

File System:
├── prototypes/{id}/current.tsx (main component)
├── prototypes/{id}/checkpoints/*.tsx (historical versions)
├── prototypes/{id}/*.notes.md (design notes)
├── prototypes/{id}/concept.md (documentation)
└── prototypes/{id}/components/*.tsx (shared components)
```

## Decision

Propose migrating to a **unified database-first architecture** that consolidates all prototype data into a two-table design.

## Proposed Architecture

### Database Schema

```sql
-- Main prototypes table (metadata + current reference)
CREATE TABLE prototypes (
  id VARCHAR PRIMARY KEY,
  title VARCHAR NOT NULL,
  description TEXT,
  tags VARCHAR[],
  viewport_config JSONB, -- responsive, default size, etc.
  current_iteration_id UUID, -- FK to iterations table
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Unified iterations table (replaces checkpoints + file storage)
CREATE TABLE iterations (
  id UUID PRIMARY KEY,
  prototype_id VARCHAR NOT NULL REFERENCES prototypes(id),
  version VARCHAR NOT NULL, -- 'current', 'v1-baseline', '2025-01-27-14-30-00', etc.
  title VARCHAR,
  description TEXT,
  component_code TEXT NOT NULL, -- the actual .tsx content
  notes TEXT, -- design notes (eliminates .notes.md files)
  states JSONB, -- UI states for the prototype
  metadata JSONB, -- author, tags, experiment type, etc.
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(prototype_id, version)
);
```

### Key Concepts

1. **Unified Versions**: All prototype versions (current, checkpoints, named versions) stored in single `iterations` table
2. **Database-Driven Current**: `prototypes.current_iteration_id` points to active version
3. **Integrated Notes**: Notes stored directly in iteration records, not separate files
4. **Component Code Storage**: Full `.tsx` content stored in database, not file system

## Benefits

### Eliminates Current Problems
- ✅ **No more Next.js build errors** - eliminates all problematic file types
- ✅ **Unified data access** - single API for all prototype versions
- ✅ **Simplified synchronization** - database handles consistency
- ✅ **Better performance** - database queries vs file system operations

### Architectural Improvements
- ✅ **Single source of truth** for all prototype data
- ✅ **Atomic operations** - version creation, notes updates, current changes
- ✅ **Enhanced querying** - search across versions, notes, metadata
- ✅ **Better scalability** - database-driven instead of file system dependent

### Development Experience
- ✅ **Consistent API patterns** for all operations
- ✅ **Version control integration** - proper audit trails
- ✅ **Multi-environment support** - easier staging/production deployment

## Implementation Strategy

### Phase 1: Database Migration (4-5 hours)
- Create new unified schema
- Migration script to extract current file content
- Import all `.tsx` files from current + checkpoints directories
- Import all `.notes.md` content to iterations.notes column
- Update prototype records to reference current iterations

### Phase 2: Backend API Refactor (6-8 hours)
- New unified endpoints:
  - `GET /api/prototypes/{id}/iterations` - List all versions
  - `GET /api/prototypes/{id}/iterations/{version}` - Get specific version with code + notes
  - `POST /api/prototypes/{id}/iterations` - Create new iteration
  - `PUT /api/prototypes/{id}/current` - Change current iteration
- Remove checkpoint-specific APIs and file system dependencies
- Component serving from database instead of file imports

### Phase 3: Frontend Integration (4-6 hours)
- Update `DynamicPrototype` to load from API instead of dynamic imports
- Unified dropdown logic - all versions from same endpoint
- Notes integration - loaded with iteration data
- Remove file system dependencies from all components

### Phase 4: File System Cleanup (2-3 hours)
- Remove all `.tsx` files from `/prototypes` directory
- Remove `CheckpointManager` and file-based checkpoint logic
- Clean up `notes.ts` file system operations
- Update build process to not scan prototypes directory

### Shared Components Handling

**Option A: Hybrid Approach (Recommended for Phase 1)**
- Keep shared components in file system (`prototypes/{id}/components/*.tsx`)
- Store only main component code in database
- Maintain existing import patterns for shared components

**Option B: Full Database (Future Enhancement)**
- Store shared components in separate table with references
- Full database-driven component system
- More complex but completely eliminates file system

## API Design Example

```typescript
// GET /api/prototypes/starter-form/iterations
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "prototypeId": "starter-form",
      "version": "current",
      "title": "Latest Starter Form",
      "componentCode": "export default function StarterForm() { ... }",
      "notes": "## Design Goals\n- Clean validation\n- Mobile responsive",
      "states": [{"name": "default"}, {"name": "loading"}],
      "isCurrent": true,
      "createdAt": "2025-01-27T15:30:00Z"
    },
    {
      "id": "uuid-2", 
      "version": "2025-01-27-14-30-00",
      "title": "Auto-checkpoint",
      "componentCode": "export default function StarterForm() { ... }",
      "notes": null,
      "isCurrent": false,
      "createdAt": "2025-01-27T14:30:00Z"
    }
  ]
}
```

## Technical Considerations

### Component Execution
Since we can't use Next.js dynamic imports with database content, options include:
1. **Server-side rendering**: Render components on server, send HTML
2. **Client-side evaluation**: Safely evaluate component code in browser
3. **Build-time compilation**: Pre-compile database components at build time

### Security
- Component code evaluation requires sandboxing
- Input validation for all stored code
- Access controls for component modification

### Performance
- Component code caching strategies
- Database indexing for version queries
- Lazy loading for large component code

## Consequences

### Positive
- **Eliminates Next.js file type issues** that currently block development
- **Unified architecture** easier to understand and maintain
- **Better data integrity** with database constraints and transactions
- **Enhanced querying capabilities** for prototype management
- **Simplified deployment** - no file system dependencies

### Negative
- **Large migration effort** (~20 hours total implementation)
- **Changed development workflow** for prototype editing
- **Component execution complexity** - need new rendering strategy
- **Database storage overhead** for component code content

### Neutral
- **Learning curve** for new API patterns
- **Different debugging approach** for component issues
- **Need for database backup strategies** for component code

## Timeline

- **Total Effort**: ~20 hours
- **Prerequisites**: Backend database system stable
- **Dependencies**: May require changes to job system integration
- **Risk Level**: Medium - significant architectural change

## Future Enhancements

Once unified architecture is established:
- **Web-based component editor** for direct database editing
- **Component version diffing** built into UI
- **Advanced search** across component code and notes
- **Component sharing** between prototypes
- **Automated testing** of database-stored components

## Related ADRs

- **ADR-001**: Job-Centric Architecture - Jobs system would create iterations instead of files
- **ADR-002**: Workspace Isolation - Workspaces would work with database instead of file system
- **ADR-003**: Auto-Checkpointing - Checkpoints become iterations in unified table

---

**Note**: This ADR documents a significant architectural proposal that requires careful planning and implementation. The immediate file system issues can be addressed with simpler workarounds while this larger migration is planned for a future phase.