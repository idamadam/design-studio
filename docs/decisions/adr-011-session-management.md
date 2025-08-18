# ADR-011: Context Windows for Continuity

## Status
Active

## Context

### The Problem
Design Studio users love to iterate heavily on prototypes - often making 30+ modifications to perfect their designs. However, each Claude invocation currently operates in isolation, losing context from previous interactions. This forces users to re-explain context and limits Claude's ability to understand the evolution of a prototype.

### Current State
- Each modification creates a new `Run` in the `llm_runs` table with sequential version numbers
- `raw_messages` field stores all SDK messages from each run
- No context is provided from previous modifications
- Claude has no memory of previous work on the prototype

### User Impact
- Users must re-explain context repeatedly
- Claude makes suggestions that contradict previous decisions
- Iteration quality degrades over time
- Token costs increase due to redundant context

## Decision

We will implement **simple context windows** that provide recent modification history to Claude for better continuity.

### Core Principles
1. **Keep It Simple**: Use existing llm_runs table with minimal additions
2. **Recent Context**: Provide last N modifications as context to new requests
3. **Sequential Evolution**: Maintain the current linear versioning approach
4. **Explicit Provenance**: Track which previous runs informed each new run

## Architecture

**Key Insight**: We already have everything we need in the existing `llm_runs` table. No new fields or complex state management required.

### Data Model

```sql
-- No new tables or fields needed! Use existing llm_runs table as-is

-- Only addition: Index for efficient context lookups
CREATE INDEX IF NOT EXISTS idx_llm_runs_prototype_version ON llm_runs(prototype_id, version_id, created_at DESC);
```

### Context Flow

```
Prototype Creation
    ↓
Version 1: Initial prototype (no context needed)
    ↓
User modifies
    ↓
Version 2: Include context from Version 1
    ↓
User modifies
    ↓
Version 3: Include context from Versions 1-2 (last N versions)
    ↓
Continue sequential versioning with rolling context window
```


## UI/UX Design

### Conversation History Approach

The UI will transform from disconnected modification cycles to a continuous conversation experience where version history is naturally integrated into the message stream.

#### Core UI Principles

1. **Message Persistence**: Messages accumulate naturally across modifications instead of being cleared
2. **Inline Version Navigation**: Replace the version dropdown with embedded version markers in the conversation
3. **Natural Flow**: Each modification cycle ends with a version marker, then continues with the next user input
4. **Minimal Complexity**: No explicit "context loaded" messages - the continuous conversation makes context implicit

#### Version Marker Design

Version markers appear as conversation boundaries between modification cycles:

```
[User Message - right aligned, dark background]
User: "a super simple bare bones hello world with only 1 component"

[AI Response - left aligned, light background]
Created a simple Hello World React prototype in a single component. The app displays a clean, centered greeting card with professional styling using shadcn/ui and Tailwind CSS.

──────────────── Version 1 Created ────────────────
3 days ago • ✓ Success
[View this version]
─────────────────────────────────────────────────────

[User Message - right aligned, dark background]
User: "I'm seeing weird transparent backgrounds on the calendar cards, modal, and select menus. Please fix so the UI doesn't look broken"

[AI Response - left aligned, light background]
Perfect! I've successfully fixed all the transparent background issues in your UI components. Added solid bg-white backgrounds to popover content, dialog content, and dropdown menus.

──────────────── Version 2 Created ────────────────
2 hours ago • ✓ Success
[View this version]
─────────────────────────────────────────────────────

[User Message - right aligned, dark background]
User: "I'd like the example content to show up in the calendar view"

[AI Response - left aligned, light background]
Perfect! I've enhanced the calendar view to display the example content. Updated all MOCK_CONTENT dates to 2025/2026 and added realistic Melbourne gardening content throughout the year.

──────────────── Version 3 Created ────────────────
1 hour ago • ✓ Success
[View this version]
─────────────────────────────────────────────────────

[Continue conversation with next user input...]
```

#### Complete Conversation History

Users can scroll through the entire conversation history:
- All user prompts and AI responses are preserved and visible
- Every version marker is shown in chronological order
- Natural scrolling experience to review the complete design evolution
- Performance optimized through virtual scrolling for very long histories (50+ versions)

#### Navigation Behavior

- **View Historical Version**: Click version marker to view that prototype state
- **History Mode Indicator**: Subtle banner when viewing non-current version
- **Return to Current**: Persistent button to return to latest version
- **Version Context**: Current viewing state clearly indicated

#### Implementation Components

1. **OutputPanel.tsx Changes**:
   - Remove automatic message clearing
   - Maintain conversation history across modifications
   - Insert version markers between modification cycles

2. **New VersionMarker.tsx Component**:
   - Display version metadata (number, timestamp, success status)
   - Show user prompt and AI summary
   - "View this version" click action
   - Clean visual boundary styling

3. **MessageRenderer.tsx Enhancements**:
   - Support rendering version markers
   - Maintain existing message rendering

4. **Header Simplification**:
   - Remove VersionDropdown.tsx (deprecated)
   - Simplify PrototypeHeaderControls.tsx
   - Minimal HistoryModeHeader.tsx when viewing history

#### User Experience Benefits

- **Continuous Context**: Users see their complete design evolution
- **Reduced Cognitive Load**: No need to remember what each version contained
- **Natural Navigation**: Click any version to view, return to current easily
- **Confidence**: Clear visual confirmation that context is preserved
- **Efficiency**: Faster iteration without re-explaining context

## Implementation Details

### 1. Context Building

```typescript
interface ContextData {
  originRun: {
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  } | null;
  recentRuns: Array<{
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  }>;
  totalVersions: number;
  estimatedTokens: number;
}

class ContextManager {
  private readonly contextWindowSize: number;
  
  constructor(private database: Database) {
    this.contextWindowSize = parseInt(process.env.CONTEXT_WINDOW_SIZE || '15');
  }

  async getContextData(prototypeId: string): Promise<ContextData | null> {
    // Get total count and origin run
    const totalVersions = await this.database.getVersionCount(prototypeId);
    
    if (totalVersions === 0 || this.contextWindowSize === 0) {
      return null;
    }
    
    // Get the first run (origin story)
    const originRun = await this.database.getFirstRun(prototypeId);
    
    // Get recent runs with completion summaries (reverse chronological - newest first)
    const recentRuns = await this.database.getRecentRunsForContext(prototypeId, this.contextWindowSize);
    
    // Estimate token count for logging
    const contextSize = JSON.stringify({ originRun, recentRuns }).length;
    const estimatedTokens = Math.ceil(contextSize / 3.3);
    console.log(`Context loaded: estimated ${estimatedTokens} tokens for prototype ${prototypeId} (${totalVersions} total versions, ${recentRuns.length} recent)`);
    
    return {
      originRun,
      recentRuns, // Already in reverse chronological order (newest first)
      totalVersions,
      estimatedTokens
    };
  }
}
```

### 2. Database Methods (in simple-database.ts)

```typescript
class Database {
  // Get total version count for gap calculation
  async getVersionCount(prototypeId: string): Promise<number> {
    const result = await this.query(`
      SELECT COUNT(*) as count FROM llm_runs 
      WHERE prototype_id = ?
    `, [prototypeId]);
    
    return result[0].count;
  }
  
  // Get the first run (origin story)
  async getFirstRun(prototypeId: string): Promise<{
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  } | null> {
    const result = await this.query(`
      SELECT version_number, prompt, success, final_response
      FROM llm_runs 
      WHERE prototype_id = ? 
      ORDER BY version_number ASC 
      LIMIT 1
    `, [prototypeId]);
    
    return result[0] || null;
  }
  
  // Get recent runs with completion summaries for context
  async getRecentRunsForContext(prototypeId: string, limit: number): Promise<Array<{
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  }>> {
    return await this.query(`
      SELECT version_number, prompt, success, final_response
      FROM llm_runs 
      WHERE prototype_id = ? 
      ORDER BY version_number DESC 
      LIMIT ?
    `, [prototypeId, limit]);
  }
}
```

### 3. Updated Claude Runner

```typescript
async runModify(prototypeId: string, userPrompt: string, ws: WebSocket) {
  // Get context data
  const context = await this.contextManager.getContextData(prototypeId);
  
  // Build final prompt
  const finalPrompt = context 
    ? buildModifyPrompt(userPrompt, context)
    : buildModifyPrompt(userPrompt);
  
  return await this.claudeStreamingService.executeClaudeWithStreaming(finalPrompt, options, ws);
}
```

### 4. Prompt Builder (in claude-prompts.ts)

```typescript
export function buildModifyPrompt(userPrompt: string, context?: ContextData): string {
  const basePrompt = buildModifyPrototypeSystemPrompt(userPrompt);
  
  if (!context) {
    return basePrompt;
  }
  
  // Build unified prototype evolution context
  let evolutionText = '';
  
  // Always show the origin
  if (context.originRun) {
    evolutionText += `Version ${context.originRun.version_number}: ${context.originRun.prompt}
Result: ${context.originRun.success ? 'Success' : 'Failed'}
Summary: ${context.originRun.final_response}`;
  }
  
  // Show gap if there are versions between origin and recent
  const recentVersionStart = context.recentRuns[context.recentRuns.length - 1]?.version_number || 1;
  const gapCount = recentVersionStart - 2; // -1 for origin, -1 for inclusive
  
  if (gapCount > 0) {
    evolutionText += `\n\n... [${gapCount} versions not shown] ...\n\n`;
  } else if (context.recentRuns.length > 0) {
    evolutionText += '\n\n---\n\n';
  }
  
  // Add recent runs (reverse chronological - newest first)
  const recentText = context.recentRuns
    .map(run => `Version ${run.version_number}: ${run.prompt}
Result: ${run.success ? 'Success' : 'Failed'}
Summary: ${run.final_response}`)
    .join('\n\n---\n\n');
  
  evolutionText += recentText;
  
  return basePrompt + `\n\nPrototype evolution:\n${evolutionText}`;
}
```

## Error Handling

Keep it simple - graceful degradation over complexity:

- **Context fetch fails**: Continue without context (degraded but working experience)
- **Context too large (>4k tokens)**: Automatically trim to most recent 5 runs
- **Missing or corrupted runs**: Skip invalid entries, use what's available
- **Database connection issues**: Fall back to no-context mode

All errors are logged but never block the user. The system works without context - it's just a nicer experience with it.

**Configuration**: Set `CONTEXT_WINDOW_SIZE=0` to disable context entirely, or adjust the number of recent runs to include (default: 15).

## Usage Example

### Unified Prototype Evolution Context
Based on real `llm_runs` data, here's what the simplified context looks like:

```
Prototype evolution:
Version 1: a super simple bare bones hello world with only 1 component
Result: Success
Summary: Created a simple Hello World React prototype in a single component. The app displays a clean, centered greeting card with professional styling using shadcn/ui and Tailwind CSS.

... [18 versions not shown] ...

Version 20: I'm seeing wierd transparent backgrounds on the following cases: 1. When I click on a calendar item and the card shows up, it seems to have a transparent bg
2. The new content modal is also like that
3. Same with any select menus..

pls fix so that the ui doesnt' look broken
Result: Success
Summary: Perfect! I've successfully fixed all the transparent background issues in your UI components. Here's what I addressed: ## Fixed Components: ✅ **Calendar item cards** - Added solid `bg-white` backgrounds to popover content and cards ✅ **New content modal** - Fixed dialog content and internal popover backgrounds ✅ **Select menus** - Ensured dropdown content has solid white backgrounds

---

Version 21: I'd like the example content to show up in the calendar view
Result: Success  
Summary: Perfect! I've successfully enhanced the calendar view to display the example content. Here's what I accomplished: ## **Key Improvements Made:** ### **1. Fixed Date Issues** Updated all MOCK_CONTENT dates from 2024 to 2025/2026 so the example content appears in the current calendar view...

---

Version 22: can we have some content already planned in the calendar so i can see what that's like?
Result: Success
Summary: Perfect! I've enhanced your calendar with 25 realistic Melbourne gardening content pieces spanning the entire year. The calendar now includes: **Spring Content** (Sep-Nov): Garden prep, native plant care, pruning guides, seed starting...

Now: [new user request]
```

## Trade-offs and Considerations

### Benefits
- **Better Iteration Quality**: Claude understands recent decisions and context
- **Simple Implementation**: Uses existing infrastructure with minimal changes
- **Cost Optimization**: Send only recent runs, not entire history
- **Complete Audit Trail**: Track exactly what influenced each version
- **No Complex State**: No session management overhead

### Costs
- **Context Tokens**: ~1-2k additional tokens per request (~$0.003)
- **Storage**: Minimal - just one field addition to existing table

### Risks
- **Context Quality**: Simple summaries might miss nuanced details

### Mitigations
- **Rolling Window**: Limit to last N runs (configurable)
- **Token Budgets**: Configurable limits on context size
- **Future Enhancement**: Can improve context building without schema changes
- **Easy Rollback**: Feature can be disabled instantly by setting `CONTEXT_WINDOW_SIZE=0`

## Alternatives Considered

### 1. Complex Session Management with State
**Rejected**: Too complex, unclear benefits over simple context windows

### 2. No Context at All
**Rejected**: Poor user experience, Claude would repeat work

### 3. Full Message History
**Rejected**: Token costs would grow exponentially with heavy iteration

## Success Metrics

### Backend Context Management
- **Context Quality**: Users report Claude "remembers" recent work
- **Iteration Speed**: Faster modifications due to preserved context  
- **Token Efficiency**: Stable ~2k token overhead regardless of prototype age

### UI/UX Experience
- **Conversation Continuity**: Users understand their complete design evolution
- **Navigation Efficiency**: Reduced time to find and view specific versions
- **Context Confidence**: Users trust that the system maintains context without explicit confirmation
- **Cognitive Load Reduction**: Less mental effort required to track modification history
- **Version Discovery**: Easier exploration of design iterations and decision points

### Overall User Satisfaction
- **Iteration Quality**: Higher quality modifications due to visible context and history
- **Tool Confidence**: Users feel the system is intelligent and maintains state
- **Design Process**: Positive feedback on the iterative design experience
- **Learning Curve**: New users quickly understand the conversation-based interface


## Implementation Details

### Actual Implementation (Phase 1 Complete)

**Key Files Created/Modified:**
- `backend/services/context-manager.ts` - Core context fetching logic
- `backend/services/index.ts` - Export ContextManager 
- `backend/simple-database.ts` - Added 3 context methods + index
- `backend/prompts/claude-prompts.ts` - Context formatting in prompts
- `backend/simple-claude-runner.ts` - Integration into modification workflow
- `backend/__tests__/services/context-manager.test.ts` - Comprehensive unit tests
- `backend/.env.example` - CONTEXT_WINDOW_SIZE configuration

**Architecture Decisions:**
- **Database Pattern**: Followed existing pattern of local instantiation via dynamic imports
- **Version Derivation**: Used existing `version_id` relationships with ROW_NUMBER() for sequential numbering
- **Error Handling**: Graceful degradation - context failures never block users
- **Token Estimation**: 3.3 chars/token heuristic for monitoring
- **Configuration**: Environment variable for window size (default: 15, 0 to disable)

**Context Data Structure:**
```typescript
interface ContextData {
  originRun: RunContext | null;     // First prototype version
  recentRuns: RunContext[];         // Last N successful versions
  totalVersions: number;            // Total version count
  estimatedTokens: number;          // Token usage estimation
}
```

**Context Formatting:**
- Shows origin run (version 1) + recent runs
- Gap indicators when versions are skipped
- Success/failure status for each version
- User prompts and AI summaries included

## Phased Implementation Plan

### Phase 1: Backend Foundation ✅ 
**Status**: ✅ Complete  
**Effort**: 2.5 hours (actual)  
**Dependencies**: None  
**Risk**: Very Low

**Tasks:**
- [x] Add database index for efficient lookups (5 mins)
- [x] Implement ContextManager class with error handling (1 hour)
- [x] Add CONTEXT_WINDOW_SIZE configuration support (30 mins)
- [x] Add basic unit tests for ContextManager (30 mins)
- [x] Follow existing architectural patterns (database instantiation)
- [x] Export ContextManager from services module

**Success Criteria:** ✅ All Met
- ✅ Context can be fetched for any prototype
- ✅ Graceful degradation when context unavailable  
- ✅ Configurable window size works (0-50 range)
- ✅ All error scenarios handled without crashes
- ✅ 101 tests passing (7 new ContextManager tests)

---

### Phase 2: Backend Integration ✅
**Status**: ✅ Complete  
**Effort**: 2 hours  
**Dependencies**: Phase 1 complete  
**Risk**: Low

**Tasks:**
- [x] Integrate ContextManager into SimpleClaudeRunner (1.5 hours)
- [x] Update prompt building with context formatting (1 hour)
- [x] Add context size monitoring and logging (30 mins)

**Success Criteria:** ✅ Fully Met
- ✅ Claude receives context on all modification requests
- ✅ Token usage estimated and logged (3.3 chars/token estimation)
- ✅ Existing functionality completely unaffected
- ✅ Enhanced context quality monitoring with breakdown and warnings

---

### Phase 3: Database-Driven Conversation History ⬜
**Status**: ⬜ Not Started  
**Effort**: 3 hours  
**Dependencies**: None (can run parallel to Phase 1-2)  
**Risk**: Low

**Approach**: Load version history from database and display as conversation UI.

**Tasks:**
- [ ] Add `final_response` column to `prototype_files` table (30 mins)
- [ ] Update save methods to store `final_response` with each version (30 mins)
- [ ] Create API endpoint to fetch version history with summaries (30 mins)
- [ ] Create VersionMarker.tsx component for display (1 hour)
- [ ] Update OutputPanel.tsx to show: database history + current streaming messages (30 mins)

**Success Criteria:**
- Version history loads from database on page load
- Each version shows as a conversation marker with `final_response` summary
- Current streaming messages appear temporarily during modifications
- Click navigation to historical versions works
- Simple database-driven approach
- Works across page refreshes automatically

**Key Insight**: The database already contains all the conversation history we need via `final_response` summaries. No need to persist UI state - just load from database and display!

---

### Phase 4: Testing & Production Readiness ⬜
**Status**: ⬜ Not Started  
**Effort**: 2.5 hours  
**Dependencies**: Phase 3 complete  
**Risk**: Low

**Tasks:**
- [ ] End-to-end testing of complete context flow (1 hour)
- [ ] Performance testing with 100+ version prototypes (30 mins)
- [ ] UI polish and edge case handling (1 hour)

**Success Criteria:**
- All integration tests passing
- Performance meets targets (<3s load with context)
- Production monitoring in place
- Ready for user testing

---

## Implementation Status Tracking

**Current Phase**: Phase 3 (Database-Driven Conversation History) - Ready to Start  
**Overall Progress**: 🟢 Phase 1 Complete, 🟢 Phase 2 Complete  
**Estimated Completion**: 8.5 total hours across all phases (4.5 hours saved via simplified approach)  
**Next Milestone**: Database-Driven Conversation History

**Completed:**
- ✅ Technical design and architecture
- ✅ Error handling strategy (graceful degradation)
- ✅ Database approach (existing llm_runs + version_id relationships)
- ✅ ContextManager implementation with proper architectural patterns
- ✅ Integration into SimpleClaudeRunner modification workflow
- ✅ Context formatting and prompt building
- ✅ Comprehensive unit testing (7 new tests)
- ✅ CONTEXT_WINDOW_SIZE configuration support
- ✅ Enhanced context quality monitoring with breakdown and warnings

**Ready for Next Phase:**
- ⬜ Database-Driven Conversation History (Phase 3)

**Blocked/Risks:**
- None currently identified

**Phase Dependencies:**
- Phases 1-2 (Backend) can run independently 
- Phase 3 (Database-driven conversation history) can run parallel to backend work
- Phase 4 requires Phase 3 completion

This phased approach allows for:
- **Early validation** of backend context system
- **Parallel development** of frontend and backend
- **Incremental rollout** with Phase 1-2 giving immediate value
- **Risk mitigation** through small, testable increments

## References

- [Claude Code SDK Documentation](https://docs.anthropic.com/en/docs/claude-code/sdk)
- [ADR-009: WebSocket Streaming](./adr-009-websocket-streaming.md)
- [ADR-010: Production Test Infrastructure](./adr-010-production-test-infrastructure.md)