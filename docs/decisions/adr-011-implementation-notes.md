# ADR-011 Implementation Notes

## Overview

This document captures key implementation decisions, learnings, and architectural insights from the Phase 1 implementation of ADR-011: Context Windows for Continuity.

## Key Implementation Decisions

### 1. Architectural Pattern: Dynamic Imports vs Dependency Injection

**Decision**: Use dynamic imports for database instantiation instead of dependency injection

**Context**: Initially implemented ContextManager with SimpleDatabase as a constructor dependency, but this violated existing architectural patterns in the codebase.

**Existing Pattern:**
```typescript
// In SimpleClaudeRunner methods
const { SimpleDatabase } = await import('./simple-database');
const db = new SimpleDatabase(); // Uses DB_PATH env var
// ... use database
db.close();
```

**Why This Pattern:**
- **Consistency**: Maintains architectural consistency across the codebase
- **Resource Management**: Explicit connection lifecycle with immediate cleanup
- **Environment-driven**: Database path controlled by DB_PATH env variable
- **Testability**: Easier to mock with dynamic imports
- **Loose Coupling**: Services don't depend on database instances

**Implementation:**
```typescript
async getContextData(prototypeId: string): Promise<ContextData | null> {
  try {
    const { SimpleDatabase } = await import('../simple-database');
    const db = new SimpleDatabase();
    
    // ... fetch context data
    
    db.close();
    return result;
  } catch (error) {
    return null; // Graceful degradation
  }
}
```

### 2. Version Number Derivation Strategy

**Decision**: Use existing `version_id` relationships with ROW_NUMBER() for sequential numbering

**Context**: The ADR originally proposed adding a `version_number` field, but we discovered existing `llm_runs.version_id` already links to `prototype_files` with creation timestamps.

**Approach:**
```sql
SELECT 
  lr.prompt, lr.success, lr.final_response,
  ROW_NUMBER() OVER (ORDER BY pf.created_at ASC) as version_number
FROM llm_runs lr
JOIN prototype_files pf ON lr.version_id = pf.id
WHERE lr.prototype_id = ? AND lr.success = 1
```

**Benefits:**
- **No Schema Changes**: Uses existing data relationships
- **Sequential Numbering**: ROW_NUMBER() provides clean 1, 2, 3... sequence
- **Success Filtering**: Only includes successful runs in context
- **Performance**: Single join with proper indexing

### 3. Error Handling Philosophy: Graceful Degradation

**Decision**: Context failures never block users - always return null and continue

**Rationale:**
- Context is an enhancement, not a requirement
- Users should never experience failures due to context issues
- System works perfectly without context (degraded experience)

**Implementation:**
```typescript
try {
  // ... context fetching logic
  return contextData;
} catch (error) {
  console.error('❌ [Context] Failed to fetch context:', error);
  return null; // Never throw, always degrade gracefully
}
```

### 4. Token Estimation Methodology

**Decision**: Use 3.3 characters per token heuristic for monitoring

**Context**: Need to estimate token usage for logging and monitoring without expensive tokenization calls.

**Approach:**
```typescript
const contextSize = JSON.stringify({ originRun, recentRuns }).length;
const estimatedTokens = Math.ceil(contextSize / 3.3);
```

**Accuracy**: Good enough for monitoring trends and ensuring context stays reasonable (~1-2k tokens).

## Testing Strategy

### Mock Architecture for Dynamic Imports

**Challenge**: Testing code that uses dynamic imports requires careful mocking

**Solution**: Module-level mocking with specific method implementations

```typescript
// Mock the SimpleDatabase module with specific methods
jest.mock('../../simple-database', () => ({
  SimpleDatabase: jest.fn().mockImplementation(() => ({
    getVersionCount: mockGetVersionCount,
    getFirstRun: mockGetFirstRun,
    getRecentRunsForContext: mockGetRecentRunsForContext,
    close: mockClose
  }))
}));
```

**Key Insight**: Direct function mocks work better than object-based mocks for dynamic imports.

## Performance Considerations

### Database Index Strategy

**Added Index:**
```sql
CREATE INDEX IF NOT EXISTS idx_llm_runs_prototype_version 
ON llm_runs(prototype_id, version_id, created_at DESC);
```

**Optimizes:**
- Context lookups by prototype
- Version ordering by creation time
- Join performance with prototype_files

### Token Budget Management

**Context Window Size**: Configurable via `CONTEXT_WINDOW_SIZE` (default: 15)
- **0**: Disables context entirely
- **1-50**: Reasonable range for most use cases
- **>50**: May cause prompt size issues

**Estimated Token Usage:**
- Origin run: ~200-500 tokens
- Recent runs: ~100-300 tokens each
- Total typical usage: 1-2k tokens

## Architectural Insights

### Service Layer Design

**Pattern**: Simple service classes with constructor configuration only

```typescript
export class ContextManager {
  private readonly contextWindowSize: number;
  
  constructor() {
    this.contextWindowSize = parseInt(process.env.CONTEXT_WINDOW_SIZE || '15');
  }
  
  async getContextData(prototypeId: string): Promise<ContextData | null> {
    // Implementation with local database instantiation
  }
}
```

**Benefits:**
- **Stateless**: No persistent connections or state
- **Configuration**: Environment-driven setup
- **Testable**: Easy to mock and test
- **Consistent**: Follows existing service patterns

### Context Data Flow

```
User Modification Request
    ↓
SimpleClaudeRunner.runModifyWS()
    ↓
ContextManager.getContextData()
    ↓ 
SimpleDatabase (local instance)
    ↓
buildModifyPrototypeSystemPrompt(prompt, context)
    ↓
Claude SDK with Context
    ↓
Enhanced Response Quality
```

## Lessons Learned

### 1. Architecture Consistency Matters

Following existing patterns (even when they seem suboptimal) maintains codebase coherence and developer mental model consistency.

### 2. Graceful Degradation is Powerful

Making features optional and non-blocking allows for experimentation without risk to core functionality.

### 3. Existing Data Often Sufficient

Before adding new fields/tables, explore what existing relationships can provide. The `llm_runs → prototype_files` relationship gave us everything we needed.

### 4. Environment Configuration is Key

Making features configurable (especially with a "disable" option) allows for easy rollback and gradual rollout.

## Future Enhancements

### Enhanced Context Quality
- Include compilation error patterns
- Add user feedback loops
- Context quality scoring

### Performance Optimizations  
- Context caching for repeated requests
- Smarter context window sizing based on content
- Token-aware context trimming

### UI Integration
- Context visualization in the UI
- Manual context editing capabilities
- Context quality feedback from users

## References

- [ADR-011: Context Windows for Continuity](./adr-011-session-management.md)
- [SimpleDatabase Implementation](../../backend/simple-database.ts)
- [ContextManager Implementation](../../backend/services/context-manager.ts)
- [Test Suite](../../backend/__tests__/services/context-manager.test.ts)