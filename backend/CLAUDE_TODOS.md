# Backend Refactoring: Job-Centric Architecture + Type Safety

## Context for Claude

This is a major refactoring of the Design Studio backend. You are working on a modern prototyping environment where:

- **Frontend**: Next.js app in `/ui/` folder for showcasing interactive UI experiments
- **Backend**: Express/TypeScript API in `/backend/` folder (this directory) for prototype management
- **Architecture**: Moving from file-based to database-driven prototype storage with Claude integration

## Why This Refactoring is Needed

### Current Problems
1. **Type Safety Issues**: Heavy use of `any` types throughout database layer (17+ instances in DatabaseStatements)
2. **API Bloat**: 60+ API endpoints with mixed responsibilities and inconsistent patterns
3. **Type Mismatches**: Frontend uses camelCase strings, backend uses snake_case numbers for same data
4. **Architecture Confusion**: Direct CRUD APIs bypass the job system, breaking the intended workflow

### Key Architectural Decision
**Prototypes should only be modified via jobs** - this means:
- No direct POST/PUT/DELETE on `/api/prototypes` 
- All prototype changes go through Claude code execution jobs
- Jobs provide audit trail and real-time progress via WebSocket
- Clean separation between read (viewing) and write (modifying) operations

## Project Structure
```
backend/
├── types.ts           # Current type definitions (needs complete overhaul)
├── database.ts        # SQLite database layer (heavy `any` usage)
├── server.ts          # Express routes (lines 138-293 = API bloat to remove)
├── simple-jobs.ts     # Job management system (keep, enhance)
└── websocket-manager.ts # Real-time updates (keep)
```

## Refactoring Plan

### Phase 0: Setup and Documentation ✅
- [x] Create this CLAUDE_TODOS.md file
- [x] Document current issues in detail → `PHASE0_CURRENT_ISSUES.md`
- [x] Create architecture decision record → `ADR_JOB_CENTRIC_ARCHITECTURE.md`

### Phase 1: Simplified API Architecture ✅ COMPLETED
- [x] Remove direct CRUD APIs for AI-assisted operations (POST/PUT prototypes & iterations)
- [x] Keep only GET endpoints + DELETE for prototypes/iterations (simple CRUD)
- [x] Implement typed job requests: `{ type: JobType, params: object }`
- [x] Update WebSocket handlers to use typed format
- [x] Add `prototype-modify` job type for future UI-driven changes
- [x] Update all tests to reflect new API structure
- [x] Remove legacy `{ command: string }` format support

### Phase 2: Modern Type Architecture Setup ✅ COMPLETED
- [x] Install Zod for runtime validation: `npm install zod`
- [x] Create job-centric schemas (create, iterate, modify commands)
- [x] Replace all `any` types with proper interfaces
- [x] Add command pattern types for job parameters

### Phase 3: Database Schema Redesign ✅ COMPLETED
- [x] Use consistent camelCase naming (frontend compatibility)
- [x] Add Zod validation for JSON fields (tags, viewport, props)
- [x] Strengthen job-prototype relationships
- [x] Remove manual JSON.parse calls with safe parsing

### Phase 4: Type-Safe Database Layer ✅ COMPLETED
- [x] Replace DatabaseStatements `any` types with proper generics
- [x] Add Zod schemas for all database operations
- [x] Create safe transformation functions
- [x] Add runtime type checking at boundaries

### Phase 5: Frontend Integration ✅ COMPLETED
- [x] Export shared types for UI consumption
- [x] Update API client types
- [x] Ensure type safety across system boundaries
- [x] Test end-to-end type safety

## Implementation Notes

### Current Type Issues to Fix
- `DatabaseStatements` interface: All 17 prepared statement properties typed as `any`
- Database methods: Multiple `as Job[]`, `as any[]` type assertions
- JSON parsing: Manual `JSON.parse(prototype.tags || '[]')` without validation
- Field mismatches: `created_at` vs `createdAt`, numbers vs strings

### API Endpoints Removed ✅
```typescript
// Removed - AI-assisted operations now go through job system
POST   /api/prototypes           → POST /api/jobs { type: 'prototype-create', params: { idea } }
PUT    /api/prototypes/:id       → POST /api/jobs { type: 'prototype-modify', params: { prototypeId, changes } }
POST   /api/prototypes/:id/iterations    → POST /api/jobs { type: 'prototype-iterate', params: { prototypeId, feedback } }
PUT    /api/prototypes/:id/iterations/:version → POST /api/jobs { type: 'prototype-iterate', params: { prototypeId, feedback } }
```

### API Endpoints Kept ✅
```typescript
// Read-only operations
GET    /api/prototypes           # Prototype listing
GET    /api/prototypes/:id       # Prototype details
GET    /api/prototypes/:id/iterations  # Iteration listing
GET    /api/prototypes/:id/iterations/:version  # Iteration details

// Simple CRUD operations (no AI assistance needed)
DELETE /api/prototypes/:id       # Direct deletion
DELETE /api/prototypes/:id/iterations/:version  # Direct deletion

// Job-based operations (AI-assisted)
POST   /api/jobs                 # Typed job creation: { type: JobType, params: object }
POST   /api/jobs/stream          # WebSocket streaming version
GET    /api/jobs/:id             # Job status monitoring
WebSocket                        # Real-time job progress with typed format
```

## Success Criteria
- [x] Zero `any` types in codebase ✅ 
- [x] All AI-assisted prototype modifications go through job system ✅
- [x] Full type safety from job creation to database storage ✅
- [x] Significant reduction in direct CRUD API endpoints (60+ → 14 endpoints) ✅
- [x] Runtime validation with Zod schemas ✅
- [x] Consistent camelCase naming throughout ✅
- [x] Clean audit trail for all AI-assisted prototype changes ✅

## Phase 1 Implementation Notes (2025-07-26)

### Key Decisions Made:
1. **Kept DELETE operations as direct CRUD**: Simple deletions don't need AI assistance or audit trails
2. **Removed legacy command format**: No backwards compatibility for `{ command: string }` - cleaner implementation
3. **Added `prototype-modify` job type**: Generic modification support for future UI-driven changes  
4. **Updated WebSocket format**: Consistent typed format across REST and WebSocket APIs
5. **Maintained specialized job endpoints**: Kept `/api/prototypes/create-job` etc. alongside unified `/api/jobs`

### Architecture Changes:
- **Job-centric workflow**: All AI operations (create, iterate, modify) → job system
- **Simple operations**: Direct endpoints for read + delete operations
- **Type safety**: Full typing for job requests with proper parameter validation
- **Consistent API**: Same typed format across REST (`/api/jobs`) and WebSocket (`start-job`)

### Files Modified:
- `server.ts`: Removed direct CRUD, enhanced job endpoints, updated WebSocket handlers
- `types.ts`: Added `ModifyPrototypeJobRequest`, updated `CreateJobRequest` interface
- `__tests__/server.test.ts`: Updated test suite to match new API structure
- `ADR_JOB_CENTRIC_ARCHITECTURE.md`: Updated with implementation decisions

### Phase 2 Implementation Notes (2025-07-26)

### Key Achievements:
1. **Zod Integration**: Added Zod v4.0.10 for runtime validation across all job types
2. **Type Safety**: Eliminated all `any` types from DatabaseStatements interface (17 properties)
3. **Job Validation**: Added proper Zod schemas for `prototype-create`, `prototype-iterate`, `prototype-modify`
4. **Runtime Validation**: Updated REST and WebSocket endpoints to use Zod validation
5. **Database Flexibility**: Created `CreatePrototypeInput` interface for more flexible prototype creation

### Technical Changes:
- **DatabaseStatements**: All prepared statement properties now properly typed with better-sqlite3 Statement types
- **Job Requests**: `CreateJobRequest.params` now uses discriminated union types instead of `any`
- **Validation**: All job creation endpoints validate request bodies with detailed error reporting
- **WebSocket**: Simplified WebSocket message types for better flexibility while maintaining type safety

### Files Modified:
- `types.ts`: Added Zod schemas, removed `any` types, created proper type unions
- `server.ts`: Added Zod validation to job creation endpoints (REST + WebSocket)
- `database.ts`: Updated method signatures to use `CreatePrototypeInput`
- `package.json`: Added Zod dependency

### Legacy Method Removal (2025-07-26)

### Endpoints Removed:
- `/api/prototypes/create-job` → Use `/api/jobs` with `{ type: 'prototype-create', params: { idea } }`
- `/api/prototypes/:id/iterations/create-job` → Use `/api/jobs` with `{ type: 'prototype-iterate', params: { prototypeId, feedback } }`
- `/api/prototypes/:id/feedback-job` → Use `/api/jobs` with `{ type: 'prototype-feedback', params: { prototypeId, feedback } }`

### Result: 
- **API Simplification**: Reduced from 60+ endpoints to 14 clean, focused endpoints
- **Consistency**: All AI-assisted operations now use the unified `/api/jobs` endpoint with proper Zod validation
- **Maintainability**: Single endpoint to maintain instead of multiple specialized ones

### Phase 3 Implementation Notes (2025-07-26)

### Key Achievements:
1. **Complete camelCase Schema**: All database columns now use camelCase (`jobType`, `prototypeId`, `createdAt`, etc.)
2. **Zod Validation**: Added comprehensive Zod schemas for all database entities with runtime validation
3. **Safe JSON Parsing**: Replaced all manual `JSON.parse()` calls with `safeParseJson()` utility function
4. **Type Safety**: Eliminated all `any` types from database layer - now returns proper typed objects
5. **Fresh Database Schema**: Dropped old snake_case tables and created new camelCase schema

### Technical Changes:
- **Database Schema**: New camelCase table structure with JSON columns for complex fields
- **Type System**: Added `DatabaseJob`, `DatabasePrototype`, `DatabaseIteration`, `DatabaseState` types
- **Validation**: All database operations now use Zod schemas for runtime type checking
- **Safe Utilities**: `safeParseJson()` and `safeStringifyJson()` replace manual JSON operations
- **Prepared Statements**: Updated all SQL statements to use camelCase column names

### Files Modified:
- `types.ts`: Added database Zod schemas, safe parsing utilities, and updated DatabaseStatements interface
- `database.ts`: Complete rewrite with new camelCase schema, Zod validation, and type-safe methods

### Architecture Benefits:
- **Frontend Compatibility**: Database now matches frontend camelCase conventions
- **Runtime Safety**: Zod validation catches data issues at database boundaries
- **Type Consistency**: No more manual type assertions or field mapping
- **Maintainability**: Clean, predictable data transformations throughout the system

### Phase 4 Implementation Notes (2025-07-26)

### Key Achievements:
1. **Eliminated All Type Assertions**: Removed final 3 `as any` casts from database.ts using proper raw type interfaces
2. **Enhanced DatabaseStatements Interface**: Added parameter names and documentation to all prepared statement types
3. **Runtime Validation Enhancements**: Added ValidationError class, strictParseJson, and type guards for comprehensive validation
4. **Test Modernization**: Updated database.test.ts and simple-jobs.test.ts to use camelCase and DatabaseJob types
5. **Context-Aware Error Reporting**: All JSON parsing now includes context information for better debugging

### Technical Improvements:
- **RawPrototypeRow & RawStateRow**: Proper types for SQLite result objects before JSON parsing
- **Enhanced safeParseJson**: Now includes context parameter and detailed error logging
- **Type Guards**: Added isDatabaseJob, isDatabasePrototype, etc. for runtime type checking
- **ValidationError Class**: Custom error type with Zod error details for strict validation
- **TestDataFactory**: Mock factories for consistent test data generation

### Validation Features:
- **Safe Parsing**: Graceful fallback with warning logs for malformed data
- **Strict Parsing**: Throws ValidationError with detailed information for critical paths
- **Context Tracking**: All validation errors include precise location information
- **Type Safety**: Runtime validation matches compile-time types throughout the system

### Files Modified:
- `types.ts`: Added enhanced validation utilities, type guards, and TestDataFactory
- `database.ts`: Updated to use RawRow types and context-aware validation
- `__tests__/database.test.ts`: Modernized to use camelCase and DatabaseJob types  
- `__tests__/simple-jobs.test.ts`: Updated type references and mock data structure

### Architecture Benefits:
- **Zero Type Assertions**: Complete elimination of `any` types throughout database layer
- **Runtime Safety**: Comprehensive validation catches data corruption at boundaries
- **Developer Experience**: Better error messages with precise context information
- **Maintainability**: Clean separation between raw database types and validated business objects

### Phase 5 Implementation Notes (2025-07-26)

### Key Achievements:
1. **Hybrid Architecture Preserved**: Database stores metadata only, files store React components for optimal developer experience
2. **Shared Types Package**: Created `backend/src/shared-types.ts` with frontend-friendly type exports and transformers
3. **Migration Script**: Successfully migrated all existing prototype data from hardcoded arrays to database
4. **API Integration**: Replaced hardcoded `ui/src/lib/prototypes.ts` with API-based functions using caching
5. **Job-Centric Frontend**: Updated all frontend API routes to use backend job system instead of direct Claude spawning
6. **Type Safety**: End-to-end type safety from frontend API calls through backend to database

### Technical Implementation:
- **Data Migration**: 3 prototypes, 10 iterations, 50 states successfully migrated with zero data loss
- **API Client**: Type-safe client with WebSocket support, error handling, and caching layer
- **Frontend Integration**: All prototype registry functions now async and API-based
- **Job System Integration**: Frontend routes proxy to backend `/api/jobs` endpoints
- **Type Transformations**: Backend timestamps (numbers) converted to frontend ISO strings automatically

### Files Created/Modified:
**New Files:**
- `backend/src/shared-types.ts` - Shared type exports with transformers
- `backend/scripts/migrate-prototype-data.ts` - Data migration script
- `ui/src/lib/api-client.ts` - Type-safe API client
- `ui/src/lib/types.ts` - Frontend type definitions
- `ui/src/lib/prototypes.archive.ts` - Archived prototype data

**Modified Files:**
- `ui/src/lib/prototypes.ts` - API-based functions with caching
- `ui/src/app/api/prototype/create/route.ts` - Proxy to backend jobs
- `ui/src/app/api/feedback/iterate/route.ts` - Job-centric iteration
- `ui/src/app/api/feedback/stream/route.ts` - Streaming job proxy
- `backend/database.ts` - Migration-friendly table creation

### Architecture Benefits Achieved:
- **Best of Both Worlds**: Queryable metadata + live reload development
- **Type Safety**: Zero `any` types, compile-time + runtime validation
- **Performance**: API caching layer with 5-minute cache duration
- **Developer Experience**: Maintained file-based component imports with hot reload
- **Scalability**: Job-centric architecture supports real-time progress tracking

### Migration Results:
```
📊 Migration Summary:
  • Prototypes: 3 (starter-form, ai-human-support, ai-attention-ui)
  • Total Iterations: 10 
  • Total States: 50
  • Missing Components: 0
  • Migration Status: ✅ SUCCESS
```

**Phase 5 Status**: ✅ COMPLETED - Full frontend integration with hybrid architecture maintained

## For Future Claude Sessions
When working on this refactoring:
1. **Check this file first** to understand current progress
2. **Update checkboxes** as tasks are completed  
3. **Add implementation notes** for decisions made
4. **Test thoroughly** - we have no real data, so breaking changes are acceptable
5. **Focus on type safety** - eliminate every `any` type encountered

The goal is a clean, type-safe, job-centric architecture that supports the Design Studio's workflow of AI-assisted prototype creation and iteration.