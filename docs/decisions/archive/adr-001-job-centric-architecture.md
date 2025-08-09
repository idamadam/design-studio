# Architecture Decision Record: Job-Centric Prototype Management

## Status: Accepted
**Date**: 2025-07-26  
**Authors**: Design Studio Backend Team

## Context

The Design Studio backend currently suffers from inconsistent architecture where prototype modifications can happen through two paths:
1. **Direct CRUD APIs** - Immediate database operations (`POST /api/prototypes`, `PUT /api/prototypes/:id`)
2. **Job-based APIs** - Asynchronous operations through Claude integration (`POST /api/jobs`)

This dual-path approach creates problems:
- **No audit trail** for direct modifications
- **Inconsistent user experience** (some changes are instant, others are async)
- **Type safety issues** due to mixed patterns
- **API bloat** with 60+ endpoints serving similar purposes

## Decision

**All prototype and iteration modifications will go through the job system.**

### Core Principle
```
Prototype modifications = Jobs → Claude execution → Database updates → WebSocket notifications
```

### API Design
```typescript
// REMOVED - AI-assisted modifications (now job-based only)
POST   /api/prototypes          → POST /api/jobs { type: 'prototype-create', params: { idea: string } }
PUT    /api/prototypes/:id      → POST /api/jobs { type: 'prototype-modify', params: { prototypeId: string, changes: object } }
POST   /api/prototypes/:id/iterations → POST /api/jobs { type: 'prototype-iterate', params: { prototypeId: string, feedback: string } }
PUT    /api/prototypes/:id/iterations/:version → POST /api/jobs { type: 'prototype-iterate', params: { prototypeId: string, feedback: string } }

// KEPT - Read-only access
GET    /api/prototypes
GET    /api/prototypes/:id
GET    /api/prototypes/:id/iterations
GET    /api/prototypes/:id/iterations/:version

// KEPT - Simple CRUD operations (no AI assistance needed)
DELETE /api/prototypes/:id
DELETE /api/prototypes/:id/iterations/:version

// JOB-BASED - All AI-assisted modifications
POST   /api/jobs         { type: 'prototype-create', params: { idea: string } }
POST   /api/jobs         { type: 'prototype-iterate', params: { prototypeId: string, feedback: string } }
POST   /api/jobs         { type: 'prototype-modify', params: { prototypeId: string, changes: object } }
POST   /api/jobs/stream  { type: JobType, params: JobParams } // WebSocket streaming version
```

## Consequences

### Positive
1. **Consistent Experience**: All modifications are async with progress tracking
2. **Complete Audit Trail**: Every change is logged as a job with full context  
3. **Type Safety**: Single code path eliminates type assertion complexity
4. **Real-time Updates**: WebSocket notifications for all changes
5. **Claude Integration**: All modifications can leverage AI assistance
6. **API Simplification**: ~60% reduction in endpoints

### Negative
1. **Slight Latency**: Simple updates now require job processing overhead
2. **Complexity**: All modifications must implement job handlers
3. **Migration Effort**: Existing direct API usage must be updated

### Neutral
1. **Learning Curve**: Developers must understand job system
2. **Testing Changes**: More integration testing required

## Implementation Strategy

### Phase 1: Direct Migration ✅ COMPLETED
**Decision**: Skip deprecation phase since not in production
1. ✅ Remove direct CRUD endpoints immediately
2. ✅ Keep only read-only and simple DELETE operations
3. ✅ Implement typed job requests with new format

### Phase 2: Modern Type Architecture with Zod ✅ COMPLETED
```typescript
// Implemented job types with full type safety
type JobType = 'general' | 'prototype-create' | 'prototype-iterate' | 'prototype-modify' | 'prototype-feedback';

// Zod-validated request format for POST /api/jobs
const CreateJobRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('prototype-create'),
    params: z.object({
      idea: z.string().min(1, "Idea is required")
    })
  }),
  z.object({
    type: z.literal('prototype-iterate'),
    params: z.object({
      prototypeId: z.string().min(1, "Prototype ID is required"),
      version: z.string().optional(),
      feedback: z.string().min(1, "Feedback is required"),
      createIteration: z.boolean().optional().default(false)
    })
  }),
  z.object({
    type: z.literal('prototype-modify'),
    params: z.object({
      prototypeId: z.string().min(1, "Prototype ID is required"),
      version: z.string().optional(),
      changes: z.record(z.string(), z.unknown())
    })
  }),
  // ... other job types
]);

type CreateJobRequest = z.infer<typeof CreateJobRequestSchema>;

// Specific job parameter interfaces
interface CreatePrototypeParams {
  idea: string;
}

interface IteratePrototypeParams {
  prototypeId: string;
  version?: string;  // defaults to 'v1'
  feedback: string;
  createIteration?: boolean;
}

interface ModifyPrototypeParams {
  prototypeId: string;
  version?: string;  // defaults to 'v1'
  changes: object;
}

// General job params (for backwards compatibility)
interface GeneralJobParams {
  command: string;
}
```

### Phase 3: Database Schema Redesign ✅ COMPLETED
**Decision**: Fresh camelCase schema with Zod validation throughout database layer

#### Key Schema Design Decisions:
1. **Complete Snake-to-CamelCase Migration**: 
   - `job_type` → `jobType`, `prototype_id` → `prototypeId`, `created_at` → `createdAt`
   - **Rationale**: Frontend consistency, eliminates field mapping throughout codebase

2. **JSON Column Strategy**:
   - Complex fields (`tags`, `viewport`, `props`) stored as JSON with Zod validation
   - **Rationale**: Reduces table complexity, enables schema evolution, type-safe parsing

3. **Fresh Database Start**:
   - Drop existing tables, create new camelCase schema
   - **Rationale**: Development phase allows clean slate, avoids migration complexity

4. **Runtime Validation Boundaries**:
   - All database entry/exit points use Zod schemas
   - **Rationale**: Catches data corruption early, eliminates manual JSON parsing

```typescript
// Database schema with Zod validation
export const DatabaseJobSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'cancelled']),
  jobType: z.string(),
  prototypeId: z.string().nullable(),
  parameters: z.string().nullable(),
  createdAt: z.number(),
  updatedAt: z.number()
  // ... all camelCase fields
});

// Safe parsing utilities replace manual JSON.parse()
function safeParseJson<T>(jsonString: string | null, schema: z.ZodType<T>, fallback: T): T {
  if (!jsonString) return fallback;
  try {
    const parsed = JSON.parse(jsonString);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

// Database methods return validated, typed objects
getJob(id: string): DatabaseJob | undefined {
  const rawJob = this.statements.getJobById.get(id);
  if (!rawJob) return undefined;
  
  const parsed = DatabaseJobSchema.safeParse(rawJob);
  return parsed.success ? parsed.data : undefined;
}
```

#### Schema Benefits Achieved:
- **Zero Type Assertions**: Eliminated all `as any` and `as Job[]` throughout database layer
- **Frontend Compatibility**: camelCase consistency eliminates field mapping
- **Runtime Safety**: Zod validation catches malformed data at database boundaries
- **Maintainability**: Clean, predictable data transformations

## Type Safety Benefits

### Before (Original State)
```typescript
// Multiple paths, inconsistent types
const prototype = req.body;  // any
db.createPrototype(prototype);  // any -> Database.Statement<any>
const result = statement.get() as Prototype;  // Type assertion
```

### After Phase 2 (Job-Centric + Zod)
```typescript
// Single path, runtime + compile-time type safety
const validationResult = CreateJobRequestSchema.safeParse(req.body);
if (!validationResult.success) {
  return res.status(400).json({ 
    error: 'Invalid request body', 
    details: validationResult.error.issues 
  });
}

const { type, params } = validationResult.data; // Fully typed
const jobId = jobManager.createAndStartJob(command, null, type, prototypeId, version, params);
// Zero type assertions needed - TypeScript + Zod guarantee type safety
```

### Key Improvements Achieved:
- **Zero `any` types** throughout the codebase
- **Runtime validation** with detailed error messages
- **Compile-time safety** with discriminated unions
- **Database type safety** with properly typed prepared statements
- **End-to-end type safety** from API to database

## Monitoring and Rollback

### Success Metrics
- [x] Zero direct API usage in production logs ✅ (legacy endpoints removed)
- [x] All prototype changes tracked in jobs table ✅ (job-centric architecture)
- [x] Zero `any` types in codebase ✅ (Phases 2 & 3 completed)
- [x] Runtime validation with Zod schemas ✅ (Phases 2 & 3 completed)
- [x] API endpoint reduction achieved ✅ (60+ → 14 endpoints)
- [x] Consistent camelCase naming throughout ✅ (Phase 3 completed)
- [x] Safe JSON parsing with validation ✅ (Phase 3 completed)
- [ ] WebSocket notification delivery >99% (monitoring needed)
- [ ] Job processing latency <2 seconds (monitoring needed)

### Rollback Plan
If job system proves unreliable:
1. Re-enable direct CRUD APIs
2. Add flag to bypass job system
3. Gradual migration back to dual-path

## Alternatives Considered

### Alternative 1: Keep Both Paths
**Rejected** - Maintains complexity and type safety issues

### Alternative 2: Hybrid Approach
Simple updates direct, complex updates via jobs  
**Rejected** - Inconsistent user experience, still complex

### Alternative 3: Event Sourcing  
Full event-driven prototype state management  
**Rejected** - Over-engineering for current needs

## Key Implementation Decisions Made During Phase 1

### 1. DELETE Operations Remain Direct CRUD ✅
**Rationale**: Deletion is a simple operation that doesn't require AI assistance
- `DELETE /api/prototypes/:id` - kept as direct endpoint
- `DELETE /api/prototypes/:id/iterations/:version` - kept as direct endpoint
- **Benefit**: Reduces unnecessary job overhead for simple operations

### 2. Removed Legacy Command Format ✅
**Original Plan**: Support both `{ command: string }` and typed format
**Actual Decision**: Only support typed format `{ type: JobType, params: object }`
- **Rationale**: Cleaner implementation, forces proper job typing
- **Impact**: All clients must use new typed format immediately

### 3. WebSocket Integration Updated ✅
**Implementation**: WebSocket `start-job` messages now use same typed format
- Old: `{ type: 'start-job', data: { command: string } }`
- New: `{ type: 'start-job', data: { type: JobType, params: object } }`
- **Benefit**: Consistent API surface across REST and WebSocket

### 4. Enhanced Job Types ✅
**Added**: `prototype-modify` job type for general prototype modifications
- Supports arbitrary changes via `{ changes: object }` parameter
- Translates to `/modify` command internally
- **Use case**: Future UI-driven modifications

### 5. Legacy Endpoint Removal ✅
**Removed redundant specialized endpoints** after unified `/api/jobs` implementation:
- `POST /api/prototypes/create-job` → Use `/api/jobs { type: 'prototype-create' }`
- `POST /api/prototypes/:id/iterations/create-job` → Use `/api/jobs { type: 'prototype-iterate' }`
- `POST /api/prototypes/:id/feedback-job` → Use `/api/jobs { type: 'prototype-feedback' }`
- **Result**: API simplification from 60+ endpoints to 14 focused endpoints
- **Benefit**: Single endpoint to maintain with consistent Zod validation

## References
- [Job Management System Documentation](./simple-jobs.ts)
- [Current Type Safety Issues](./PHASE0_CURRENT_ISSUES.md)
- [WebSocket Integration](./websocket-manager.ts)

---
**Decision**: Job-centric architecture provides consistency, auditability, and type safety at the cost of slight complexity increase.

**Implementation Status**: ✅ Phases 1-4 Complete - Fully type-safe, job-centric architecture with comprehensive validation implemented

**Phase 1**: Direct CRUD migration ✅  
**Phase 2**: Modern type architecture with Zod validation ✅  
**Phase 3**: Database schema redesign with camelCase consistency ✅  
**Phase 4**: Complete type-safe database layer with enhanced validation ✅  
**Legacy Cleanup**: Redundant endpoint removal ✅

**Final Status**: Production-ready type-safe backend with zero `any` types and comprehensive runtime validation

**Phase 5**: Frontend integration with hybrid architecture ✅

## Phase 5: Frontend Integration with Hybrid Architecture (2025-07-26)

### Architectural Discovery: Hybrid Model
During Phase 5 implementation, we discovered that the Design Studio uses a hybrid architecture:
- **Database**: Stores prototype metadata (title, description, tags, viewport, state definitions)
- **File System**: Stores actual React component code in `/ui/prototypes/` folder
- **Jobs**: Coordinate writing both database metadata AND component files atomically

This hybrid approach provides optimal benefits:
- ✅ **Live Reload**: Component files enable hot module replacement during development
- ✅ **Version Control**: React code can be diffed, committed, and reviewed
- ✅ **Performance**: No need to serve large code strings from database
- ✅ **Queryability**: Metadata remains searchable and filterable via API

### Key Implementation Decisions

#### 1. Preserved Hybrid Architecture ✅
**Decision**: Maintain database-for-metadata, files-for-components approach
**Rationale**: Provides best developer experience while enabling API-driven metadata
**Implementation**: 
- Frontend fetches metadata from `GET /api/prototypes`
- Frontend loads components via dynamic imports: `import(\`/ui/prototypes/\${id}/\${version}.tsx\`)`
- Job system writes both database records AND component files

#### 2. Data Migration Strategy ✅
**Decision**: Migrate existing hardcoded prototype data to database before switching frontend
**Implementation**:
- Archived existing `ui/src/lib/prototypes.ts` → `ui/src/lib/prototypes.archive.ts`
- Created migration script: `backend/scripts/migrate-prototype-data.ts`
- Successfully migrated 3 prototypes, 10 iterations, 50 states with zero data loss
- Validated all component files exist in file system

#### 3. Shared Types Package ✅
**Decision**: Create `backend/src/shared-types.ts` for frontend consumption
**Features**:
- Type transformers (backend `number` timestamps → frontend `string` ISO dates)
- Frontend-friendly interfaces with optional fields
- Zod schemas for runtime validation
- Type guards and utility functions

#### 4. API-First Frontend ✅
**Decision**: Replace hardcoded prototype registry with API-based functions
**Implementation**:
- All `ui/src/lib/prototypes.ts` functions now async and API-based
- 5-minute caching layer for performance
- Backward compatibility with synchronous cache functions
- Error handling with user-friendly messages

#### 5. Job-Centric Frontend Routes ✅
**Decision**: Frontend API routes proxy to backend job system
**Before**: Direct Claude spawning in Next.js API routes
**After**: Proxy to backend `/api/jobs` and `/api/jobs/stream`
**Benefits**: Consistent job-centric workflow, real-time progress, centralized Claude integration

### Frontend Integration Results

#### Type Safety Achieved
- **End-to-End**: Type safety from frontend API calls through backend to database
- **Zero `any` Types**: All shared types properly defined and validated
- **Runtime Validation**: Zod schemas catch type mismatches at API boundaries
- **Compile-Time Safety**: TypeScript ensures correct usage throughout

#### Performance Optimizations
- **API Caching**: 5-minute cache for prototype metadata
- **Component Caching**: Browser caches dynamic imports naturally
- **Batch Operations**: Multiple API calls can be made in parallel
- **WebSocket Integration**: Real-time job progress updates

#### Developer Experience Maintained
- **Live Reload**: Component changes trigger hot module replacement
- **File-Based Development**: Easy to edit components directly
- **Type Autocomplete**: Full IntelliSense support with shared types
- **Error Messages**: Clear, actionable error messages from API client

### Migration Validation Results
```
🚀 Starting prototype data migration...
📊 Migration Summary:
  • Prototypes: 3
  • Total Iterations: 10
  • Total States: 50
  • Missing Components: 0

🎉 Migration completed successfully! All components found.
```

All existing prototypes (starter-form, ai-human-support, ai-attention-ui) successfully migrated with complete metadata and validated component file existence.

### API Endpoint Evolution

#### Final API Structure (Post-Phase 5)
```typescript
// Read-only operations (unchanged)
GET    /api/prototypes              # Prototype listing with metadata
GET    /api/prototypes/:id          # Prototype details with iterations
GET    /api/prototypes/:id/iterations  # Iteration listing with states
GET    /api/prototypes/:id/iterations/:version  # Iteration details with states

// Simple CRUD operations (unchanged)
DELETE /api/prototypes/:id          # Direct deletion
DELETE /api/prototypes/:id/iterations/:version  # Direct deletion

// Job-based operations (with frontend integration)
POST   /api/jobs                    # Unified job creation endpoint
POST   /api/jobs/stream             # WebSocket streaming version
GET    /api/jobs/:id                # Job status monitoring
WebSocket                           # Real-time job progress

// Frontend API routes (now proxy to backend)
POST   /ui/api/prototype/create     # Proxies to backend /api/jobs/stream
POST   /ui/api/feedback/iterate     # Proxies to backend /api/jobs
POST   /ui/api/feedback/stream      # Proxies to backend /api/jobs/stream
```

### Files Created in Phase 5
- `backend/src/shared-types.ts` - Type exports and transformers
- `backend/scripts/migrate-prototype-data.ts` - Migration script
- `ui/src/lib/api-client.ts` - Type-safe API client with WebSocket support
- `ui/src/lib/types.ts` - Frontend type definitions
- `ui/src/lib/prototypes.archive.ts` - Preserved original data

### Phase 5 Success Criteria ✅
- [x] Frontend gets prototype metadata from backend API (not hardcoded)
- [x] Components still loaded from `/ui/prototypes/` with live reload  
- [x] Type safety across frontend-backend boundary
- [x] Job-centric creation workflow with real-time progress
- [x] No database schema changes required
- [x] Zero data loss during migration
- [x] Best of both worlds: queryable metadata + live development experience

**Conclusion**: Phase 5 successfully integrated the frontend with the job-centric backend while preserving the hybrid architecture that provides optimal developer experience. The system now has end-to-end type safety, API-driven metadata, and maintains the file-based component development workflow that enables live reload and version control benefits.