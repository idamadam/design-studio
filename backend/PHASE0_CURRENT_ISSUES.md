# Phase 0: Current Issues Analysis

## Type Safety Problems

### 1. DatabaseStatements Interface (17 `any` types)
**Location**: `types.ts:54-87`
**Issue**: All prepared statement properties are typed as `any`
```typescript
export interface DatabaseStatements {
  insert: any;           // Should be: Database.Statement<[string, string, string, string, string | null, string | null, string | null, number, number]>
  getById: any;          // Should be: Database.Statement<[string]>
  getAll: any;           // Should be: Database.Statement<[number, number]>
  // ... 14 more `any` types
}
```

### 2. Database Method Type Assertions (12+ instances)
**Location**: `database.ts` throughout
**Issue**: Heavy use of `as Job[]`, `as any[]`, `as Job | undefined`
```typescript
// Lines 140, 144, 148, 168, 173, 204, 225, 287, 295, 303, 337, 350, 353
return this.statements.getById.get(id) as Job;              // Line 140
const prototype = this.statements.getPrototypeById.get(id) as any; // Line 204
const prototypes = this.statements.getAllPrototypes.all() as any[]; // Line 225
```

### 3. Unsafe JSON Parsing (8 instances)
**Location**: `database.ts` lines 192, 208, 227, 332, 339
**Issue**: Manual JSON parsing without validation
```typescript
prototype.tags = JSON.parse(prototype.tags || '[]');        // Line 208 - Could throw
p.tags = JSON.parse(p.tags || '[]');                       // Line 227 - Could throw
JSON.stringify(prototype.tags || [])                       // Line 192 - Input not validated
```

### 4. Type Interface Mismatches
**Location**: Frontend vs Backend inconsistencies
**Issue**: Field naming and type inconsistencies
```typescript
// Frontend expects (camelCase strings)
interface PrototypeViewport {
  responsive: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform: 'web' | 'mobile' | 'desktop' | 'tablet';
}

// Database stores (snake_case)
viewport_responsive BOOLEAN
viewport_default_width INTEGER
viewport_default_height INTEGER  
viewport_target_platform TEXT
```

## API Architecture Problems

### 1. API Endpoint Bloat (13 direct CRUD endpoints)
**Location**: `server.ts:138-293`
**Issue**: Direct database manipulation bypasses job system
```typescript
// These bypass the intended job-based architecture:
POST   /api/prototypes                    // Line 166 - Direct creation
PUT    /api/prototypes/:id                // Line 177 - Direct updates
DELETE /api/prototypes/:id                // Line 194 - Direct deletion
POST   /api/prototypes/:id/iterations     // Line 242 - Direct iteration creation
PUT    /api/prototypes/:id/iterations/:version    // Line 263 - Direct iteration updates
DELETE /api/prototypes/:id/iterations/:version    // Line 280 - Direct iteration deletion
```

### 2. Inconsistent Error Handling
**Location**: API endpoints throughout `server.ts`
**Issue**: No standardized error response format
```typescript
// Inconsistent error responses
res.status(500).json({ error: 'Failed to get prototypes' });     // Line 147
res.status(404).json({ error: 'Prototype not found' });          // Line 156
res.json({ message: 'Prototype deleted' });                      // Line 202
```

### 3. Missing Validation
**Location**: All POST/PUT endpoints
**Issue**: No input validation on request bodies
```typescript
app.post('/api/prototypes', (req: Request, res: Response) => {
  // req.body is used directly without validation
  const prototype = jobManager['db'].createPrototype(req.body);   // Line 168
});
```

## Database Design Issues

### 1. Mixed Naming Conventions
**Location**: Database schema vs TypeScript interfaces
**Issue**: snake_case in DB, camelCase in types
```sql
-- Database uses snake_case
created_at INTEGER NOT NULL
updated_at INTEGER NOT NULL
viewport_responsive BOOLEAN
prototype_id TEXT NOT NULL

-- TypeScript uses camelCase  
interface Job {
  created_at: number;  // Should be createdAt
  updated_at: number;  // Should be updatedAt
}
```

### 2. Weak Foreign Key Constraints
**Location**: `database.ts:78-82`
**Issue**: Foreign key constraints exist but error handling is weak
```sql
FOREIGN KEY(prototype_id) REFERENCES prototypes(id) ON DELETE CASCADE
-- But no validation in application layer
```

### 3. Boolean Storage Inconsistency
**Location**: `database.ts:193, 210, 229, 248`
**Issue**: Boolean to integer conversion without proper typing
```typescript
prototype.viewport?.responsive ? 1 : 0,                    // Store as integer
responsive: Boolean(prototype.viewport_responsive),        // Convert back to boolean
```

## Job System Architecture Issues

### 1. Job-Prototype Relationship Weakness
**Location**: `types.ts:4-17`
**Issue**: Optional prototype_id allows jobs without context
```typescript
export interface Job {
  prototype_id?: string;  // Should be required for prototype jobs
  version?: string;       // Should be required for iteration jobs
  parameters?: string;    // Should be typed based on job_type
}
```

### 2. Parameter Typing
**Location**: Job parameter handling
**Issue**: Generic string parameters instead of typed commands
```typescript
parameters?: string;  // Should be: JobParameters based on job_type

// Should be:
type CreatePrototypeParams = { idea: string; title?: string; };
type IteratePrototypeParams = { feedback: string; createIteration: boolean; };
```

## Security and Reliability Issues

### 1. Private Property Access
**Location**: `server.ts:143, 154, 168, etc.`
**Issue**: Accessing private database property
```typescript
const prototypes = jobManager['db'].getAllPrototypes();  // Accessing private property
```

### 2. No Request Rate Limiting
**Location**: All API endpoints
**Issue**: No protection against request flooding

### 3. No Authentication/Authorization
**Location**: All API endpoints  
**Issue**: No access control on sensitive operations

## Impact Assessment

### High Priority (Blocks Type Safety)
- [ ] DatabaseStatements `any` types (17 instances)
- [ ] Database method type assertions (12+ instances)
- [ ] Unsafe JSON parsing (8 instances)

### Medium Priority (Architecture Integrity)
- [ ] Direct CRUD API endpoints (13 endpoints)
- [ ] Job-prototype relationship typing
- [ ] Field naming consistency (snake_case vs camelCase)

### Low Priority (Polish/Security)
- [ ] Error handling standardization
- [ ] Input validation
- [ ] Rate limiting and auth

## Success Metrics for Phase 0
- [ ] Zero `any` types in DatabaseStatements interface
- [ ] All database methods return properly typed results
- [ ] JSON parsing uses Zod validation
- [ ] Direct CRUD endpoints removed or marked deprecated
- [ ] Job parameters properly typed by job_type
- [ ] Consistent camelCase naming throughout TypeScript layer

---
*Analysis completed: Phase 0 documentation*
*Next: Create Architecture Decision Record*