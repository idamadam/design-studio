# ADR-012: Interactive Planning Phase for Complex Prototype Requests

## Status
Active

## Context

### The Problem
Design Studio users frequently request complex prototype modifications that involve multiple features, architectural changes, or ambiguous requirements. Currently, Claude executes these requests immediately without user review, leading to:

- **150+ iteration correction cycles** (as measured in testing round 1)
- **Wasted computational resources** on unwanted features
- **User frustration** from unexpected implementation choices
- **Lack of transparency** in AI decision-making process
- **Poor user trust** due to "black box" behavior

### Current State
- All prototype creation/modification requests execute immediately via `runCreateWS` and `runModifyWS`
- No complexity assessment or user consultation
- No opportunity for users to review, approve, or modify AI plans before execution
- Single-phase execution model: Request → Execute → Result

### User Impact from DS-65 Research
From testing round 1, **100% of users** (Marcus, Pete, Alex) requested plan review capability:
- *"Could he have an interstitial step, i.e. approve a plan"* - Marcus
- *"I want to check that I want this before tasks are implemented"* - Pete
- Users want **steerability** and **transparency** over AI execution

### Business Impact
- **User Abandonment**: Black box behavior reduces professional adoption
- **Competitive Disadvantage**: Most AI tools lack transparency controls
- **Trust Erosion**: Users perceive system as unpredictable
- **Resource Waste**: Executing unwanted features wastes compute budget

## Decision

We will implement **conditional interactive planning** that provides transparency and user control for complex prototype requests while maintaining speed for simple modifications.

### Core Principles
1. **Smart Assessment**: All requests assessed for complexity, only complex ones need approval
2. **User Control**: Users can approve, modify, or reject complex plans
3. **Transparent by Default**: System explains its assessment for all requests
4. **Zero Overhead for Simple**: Simple requests proceed immediately after assessment
5. **Session Continuity**: Full context preserved between planning and execution

## Architecture

### Integrated Planning Flow

Planning is a **core assessment step** that runs for all requests but only requires user interaction for complex ones:

```
User Request → PlanningService (Always Assess)
    ↓
1. Assess complexity (< 500ms for simple requests)
    ↓
2a. IF SIMPLE: 
    - Log assessment result
    - Proceed directly to execution
    ↓
2b. IF COMPLEX: 
    - Generate structured plan
    - Present to user via WebSocket
    - Wait for approval/modification
    ↓
3. User responds: "approved" | "modify: skip X" | "cancel"
    ↓
4. Execute using existing compilation & error recovery
   with optional approved plan context
```

### Key Design Principles

1. **Assessment Layer**: PlanningService only assesses and plans, doesn't execute
2. **Context Preservation**: All existing prompts, context, and error handling preserved
3. **Graceful Integration**: Planning enhances existing flow without disruption
4. **Rich Prompts**: Approved plans passed as additional context to existing system prompts
5. **Plan Mode**: `plan` mode for assessment, full permissions for execution

## Implementation Details

### 1. Planning Assessment Prompt Design

The planning service uses a focused assessment prompt that only evaluates complexity and generates plans, without executing:

```typescript
// Location: backend/prompts/claude-prompts.ts

export function buildPlanningAssessmentPrompt(prompt: string, context?: ContextData): string {
  return `You are an expert UX designer assessing the complexity of a React prototype request.

## YOUR TASK: ASSESS & PLAN

**User Request:** ${prompt}

${context ? buildContextSection(context) : ''}

## ASSESSMENT CRITERIA

**Evaluate if this request needs planning approval:**

**NEEDS PLANNING (output detailed plan):**
- Multiple distinct features/components
- Architectural changes or refactoring  
- Ambiguous requirements needing clarification
- Cross-cutting concerns (auth, data, state management)
- Complex user flows or interactions

**NO PLANNING NEEDED (output "SIMPLE"):**
- Simple styling changes (colors, text, spacing)
- Single clear feature additions
- Bug fixes or small modifications
- Clear, well-defined single-component tasks

## OUTPUT FORMAT

If COMPLEX, output this structure:
\`\`\`
PLAN_REQUIRED

## Implementation Plan

### What I understand you want:
[Clear summary in your own words]

### What I will implement:
1. **Feature/Component A**
   - Specific files to create/modify
   - Key functionality and design decisions
   
2. **Feature/Component B**
   - Specific changes and approach
   - Technical implementation details

### Technical approach:
- Architecture patterns to use
- State management strategy  
- Styling and component organization

### Questions/Clarifications:
- [Any unclear requirements]
- [Alternative approaches to consider]
\`\`\`

If SIMPLE, output exactly: "SIMPLE"

Only assess and plan - do not implement anything.`;
}
```

### 2. Planning Service Architecture

The PlanningService acts as an assessment layer that evaluates complexity and generates plans:

```typescript
// Location: backend/services/planning-service.ts

export class PlanningService {
  private claudeStreamingService: ClaudeStreamingService;
  
  constructor(claudeStreamingService?: ClaudeStreamingService) {
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
  }
  
  async assessComplexity(
    prompt: string,
    context?: ContextData,
    prototypeId?: string
  ): Promise<PlanningResult> {
    const tempDir = `/tmp/design-studio-planning/${randomUUID()}`;
    await fs.mkdir(tempDir, { recursive: true });
    
    try {
      // Use plan mode for assessment only
      const assessmentPrompt = buildPlanningAssessmentPrompt(prompt, context);
      
      const result = await this.claudeStreamingService.executeClaudeWithStreaming(
        assessmentPrompt,
        {
          cwd: tempDir,
          permissionMode: 'plan', // Claude can analyze but not modify files
          allowedTools: ['Read'],
          model: "sonnet"
        },
        null, // No WebSocket for assessment
        { logPrefix: 'Planning-Assessment' }
      );
      
      const response = result.finalResponse.trim();
      
      if (response === 'SIMPLE') {
        return { type: 'simple' };
      } else if (response.startsWith('PLAN_REQUIRED')) {
        const planContent = response.replace('PLAN_REQUIRED', '').trim();
        return { 
          type: 'complex', 
          plan: planContent,
          originalPrompt: prompt,
          context 
        };
      } else {
        // Fallback: treat as simple if format is unexpected
        return { type: 'simple' };
      }
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}

interface PlanningResult {
  type: 'simple' | 'complex';
  plan?: string;
  originalPrompt?: string;
  context?: ContextData;
}
```

### 3. Enhanced System Prompts

The existing rich system prompts are enhanced to include approved plans when available:

```typescript
// Location: backend/prompts/claude-prompts.ts

export function buildCreatePrototypeSystemPrompt(idea: string, approvedPlan?: string): string {
  let systemPrompt = `Create a React prototype for: "${idea}"

ROLE: You are an expert UX designer from a world-class product company...

[Existing rich prompt content]`;

  // Add approved plan context if available
  if (approvedPlan) {
    systemPrompt += `

## APPROVED IMPLEMENTATION PLAN

The user has reviewed and approved this implementation plan:

${approvedPlan}

Follow this approved plan exactly while implementing the prototype. Use the plan as your guide for what features to build, how to structure the code, and what technical approach to take.`;
  }

  return systemPrompt;
}

export function buildModifyPrototypeSystemPrompt(
  prompt: string, 
  context?: ContextData, 
  approvedPlan?: string
): string {
  let systemPrompt = `[Existing rich modify prompt]`;

  // Add context if available
  if (context) {
    systemPrompt += buildContextSection(context);
  }

  // Add approved plan if available
  if (approvedPlan) {
    systemPrompt += `

## APPROVED MODIFICATION PLAN

The user has reviewed and approved this modification plan:

${approvedPlan}

Follow this approved plan exactly while modifying the prototype. The plan takes precedence over the original request.`;
  }

  systemPrompt += `\n\nMODIFICATION REQUEST: ${prompt}`;
  return systemPrompt;
}
```

### 4. Integrated SimpleClaudeRunner

The existing create/modify methods are enhanced with optional planning:

```typescript
export class SimpleClaudeRunner {
  private planningService: PlanningService;

  async runOperation(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    ws: WebSocket;
    userId?: string | null;
    sessionId?: string | null;
  }): Promise<string | void> {
    // 1. Create workspace and setup context
    const tempDir = await this.workspaceService.createWorkspace();
    let context = null;
    if (operation === 'modify') {
      // ... existing context setup
    }
    
    // 2. ALWAYS assess complexity (no feature flag needed)
    const planResult = await this.planningService.assessComplexity({
      operation,
      prompt,
      prototypeId,
      context,
      tempDir
    });
    
    let approvedPlan: string | undefined;
    
    // 3. Only handle approval for complex requests
    if (planResult.type === 'complex') {
      // Send plan and wait for approval
      approvedPlan = await this.handlePlanApproval(planResult, ws);
      if (!approvedPlan) {
        // User cancelled
        await this.workspaceService.cleanupWorkspace(tempDir);
        return;
      }
    } else {
      // Simple request - log assessment and continue
      ws.send(JSON.stringify({ 
        type: 'planning_assessment', 
        message: 'Request is straightforward, proceeding directly...' 
      }));
    }
    
    // 4. Build system prompt with optional approved plan
    const systemPrompt = operation === 'modify' 
      ? buildModifyPrototypeSystemPrompt(prompt, context, approvedPlan)
      : buildCreatePrototypeSystemPrompt(prompt, approvedPlan);
    
    // 5. Initialize operation state and continue execution
    this.initializeOperationState({
      operation, prompt, prototypeId, userId, sessionId,
      tempDir, systemPrompt, parentVersionId, context,
      approvedPlan,
      planningResult: planResult.type
    });
    
    // 6. Continue with existing execution flow...
  }
}
```

## User Experience

Users interact with planning through natural conversation. Claude presents plans and waits for responses like "approved", "skip the comments feature", or "cancel".

### Message Flow Visualization

#### Case 1: Complex Request - Plan Accepted

```
User: "Add a dashboard with analytics charts, user management table, and settings panel"
  ↓
System: "Analyzing request complexity..."
  ↓
System: "Planning needed: Request involves multiple distinct features (analytics, user management, settings)"
  ↓
System: "Generating implementation plan..."
  ↓
System: [PlanApprovalCard displays]:
  
  ## Implementation Plan
  
  ### What I understand you want:
  A comprehensive dashboard with three main sections: analytics visualization, 
  user management interface, and settings configuration panel.
  
  ### What I plan to implement:
  1. **Analytics Dashboard Component**
     - Create components/AnalyticsDashboard.tsx with charts using recharts
     - Add mock analytics data with KPI cards
     - Implement responsive chart layouts
  
  2. **User Management Table**
     - Create components/UserManagementTable.tsx
     - Add user CRUD operations (mock data)
     - Include search, filtering, and pagination
  
  3. **Settings Panel**
     - Create components/SettingsPanel.tsx
     - Add form sections for user preferences, notifications, security
     - Use react-hook-form with zod validation
  
  ### Technical approach:
  - Tab-based navigation between sections
  - Shared layout component with sidebar navigation
  - Consistent styling with shadcn/ui components
  
  [Approve & Execute] [Modify Plan] [Cancel]
  ↓
User: [Clicks "Approve & Execute"]
  ↓
System: "Executing approved plan..."
  ↓
System: "Creating AnalyticsDashboard component..."
System: "Adding user management table..."
System: "Implementing settings panel..."
  ↓
System: "Dashboard implementation complete!"
```

#### Case 2: Complex Request - User Modifications (Natural Language)

```
User: "Create a blog system with posts, comments, and admin features"
  ↓
System: "Analyzing request complexity..."
  ↓
System: "Planning needed: Request involves multiple interconnected features requiring architectural decisions"
  ↓
System: "Generating implementation plan..."
  ↓
System: [PlanApprovalCard displays detailed blog system plan]
  ↓
User: "Actually, skip the comments feature for now and focus on a really polished 
       post creation experience with rich text editing and image uploads"
  ↓
System: "Plan updated based on your feedback..."
  ↓
System: "Executing modified plan..."
  ↓
System: "Creating blog post components with rich text editor..."
System: "Adding image upload functionality..."
System: "Skipping comments as requested..."
  ↓
System: "Blog system implementation complete!"
```

#### Case 2b: Complex Request - User Modifications (Button Workflow)

```
User: "Create a blog system with posts, comments, and admin features"
  ↓
System: [PlanApprovalCard displays plan with buttons]
  ↓
User: [Clicks "Modify Plan", types in textarea]:
  "Skip comments, add rich text editing and image uploads instead"
  ↓
User: [Clicks "Apply Changes & Execute"]
  ↓
System: "Executing modified plan..."
  ↓
System: "Blog system implementation complete!"
```

#### Case 3: Simple Request - Direct Execution

```
User: "Change the primary button color to blue"
  ↓
System: "Analyzing request complexity..."
  ↓
System: "Proceeding directly: Simple UI styling change, no planning needed"
  ↓
System: "Updating button styles..."
  ↓
System: "Primary button color updated to blue!"
```

## Phased Implementation Plan

### Phase 0: Service Architecture Refactoring (PREREQUISITE) ✅
**Status**: ✅ COMPLETED (2024-01-18)  
**Actual Effort**: 4 hours  
**Commits**: 
- `8a1ff51`: Clean service architecture foundation
- `83d4203`: Operation state pattern refactoring

**Problem**: The current `simple-claude-runner.ts` (683 lines) was doing too many jobs - file collection, compilation orchestration, database operations, WebSocket communication, and Claude execution. Before adding planning functionality, we needed clean service separation to avoid creating a 1000+ line monolith.

**Completed Architecture:**
```
SimpleClaudeRunner (Orchestrator - 470 lines)
    ├── WorkspaceService (File operations - 100 lines) ✅
    ├── CompilationService (Enhanced with auto-recovery - 350 lines) ✅
    ├── ClaudeStreamingService (Streaming execution - 200 lines) ✅
    ├── ContextManager (Context windows - 150 lines) ✅
    ├── PrototypeStorageService (Database ops - 100 lines) ✅
    └── PlanningService (NEW for Phase 1 - ~200 lines) ⬜
```

**Completed Tasks:**
- ✅ Created WorkspaceService - File collection, temp directory management
  - Moved `collectAllFiles()` method and workspace lifecycle management
  - Added workspace creation, restoration, and cleanup methods
  - Handles prototype file restoration from database
- ✅ Created PrototypeStorageService - All database operations
  - Moved `savePrototype()`, `getPrototype()`, `addPrototypeVersion()` calls
  - Centralized all database interactions
- ✅ Unified runCreateWS & runModifyWS into single runOperation() method
  - Merged 80% identical methods with operation type parameter
  - Reduced code duplication and improved maintainability
- ✅ **Bonus Achievement**: Operation State Pattern Refactoring
  - Eliminated long parameter lists (21+ properties across objects)
  - Added TypeScript interfaces: `OperationState`, `CompilationContext`, `OperationResult`
  - Centralized operation tracking in clean state management pattern

**Success Criteria Achieved:**
- ✅ SimpleClaudeRunner is a clean orchestrator (470 lines - acceptable given added functionality)
- ✅ Each service has single responsibility and clear interface
- ✅ All existing functionality preserved (create/modify operations work identically)
- ✅ Test suite passes with zero regressions (142 tests passing)
- ✅ Clear insertion point for PlanningService after context setup, before operation state init

**Architectural Benefits Realized:**
- **Clean Planning Integration Point** - Planning slots naturally between workspace setup and Claude execution
- **Operation State Management** - Clean data flow through typed interfaces
- **Compilation Error Recovery** - Built into CompilationService for better UX
- **Testing Confidence** - Individual services can be mocked and tested independently
- **Future-Ready Architecture** - Foundation for caching, analytics, multi-model support

---

### Phase 1: Core Planning Infrastructure ⬜
**Status**: ⬜ Not Started  
**Effort**: 1.5 hours (reduced due to clean architecture)
**Dependencies**: Phase 0 complete  
**Risk**: Low

**Tasks:**
- [ ] Create PlanningService with smart assessment (1 hour)
  - Implement fast complexity assessment for all requests
  - Generate detailed plans only for complex requests
  - Return 'simple' or 'complex' with optional plan
  - Use appropriate Claude SDK settings for speed vs detail
- [ ] Add planning integration to runOperation() (30 mins)
  - Insert assessment after context setup, before operation state init
  - Handle plan approval for complex requests only
  - Pass approved plan to operation state and system prompts
- [ ] Add WebSocket message handlers for plan approval flow (30 mins)
  - Handle plan presentation, approval, modification, cancellation
  - Integrate with existing WebSocket streaming infrastructure

**Success Criteria:**
- PlanningService handles entire planning flow internally
- Planning integrates cleanly with service architecture
- Claude SDK session resumption works correctly
- WebSocket message routing works for user responses
- No disruption to existing create/modify flow when planning disabled

---

### Phase 2: Integration & Testing ⬜
**Status**: ⬜ Not Started  
**Effort**: 1.5 hours (reduced from 2.5)
**Dependencies**: Phase 1 complete  
**Risk**: Low

**Tasks:**
- [ ] Test planning flow with sample requests (1 hour)
- [ ] Add comprehensive error handling and fallbacks (30 mins)

**Success Criteria:**
- Planning flow works end-to-end with Claude SDK
- User can approve, modify, or reject plans naturally
- Error handling gracefully falls back to direct execution
- Session resumption preserves full context

---

### Phase 3: UI Integration ⬜
**Status**: ⬜ Not Started  
**Effort**: 1.5 hours (reduced from 2)
**Dependencies**: Phase 2 complete  
**Risk**: Low

**Tasks:**
- [ ] Update OutputPanel to handle planning messages (1 hour)
- [ ] Add natural language plan response handling (30 mins)

**Success Criteria:**
- Planning messages display correctly in UI
- Users can respond naturally to plans
- Existing UI flow is preserved for simple requests
- User feedback reaches PlanningService correctly

---

### Phase 4: Production Readiness ⬜
**Status**: ⬜ Not Started  
**Effort**: 1 hour  
**Dependencies**: Phase 3 complete  
**Risk**: Low

**Tasks:**
- [ ] End-to-end testing with complex and simple requests (30 mins)
- [ ] Add configuration options and monitoring (30 mins)

**Success Criteria:**
- Planning flow works reliably in production
- Simple requests maintain performance with transparent assessment
- Monitoring tracks planning usage and success rates
- Assessment overhead stays under 500ms for simple requests

---

**Total Updated Timeline:**
- **Phase 0 (Architecture)**: 4 hours ✅ COMPLETED
- **Phases 1-4 (Planning)**: 5 hours  
- **Total**: 9 hours (8 hours original + 1 hour for operation state pattern)

---

## Trade-offs and Considerations

### Benefits
- **Reduced Iteration Cycles**: Target 150 → 3-5 iterations (DS-65 hypothesis)
- **User Trust**: Transparency builds confidence in AI decisions  
- **Resource Efficiency**: Avoid executing unwanted features
- **Context Preservation**: All existing prompts, error handling, and compilation flows preserved
- **Graceful Integration**: Planning enhances existing flow without disruption

### Costs
- **Development Effort**: ~7-8 hours total implementation time (includes architecture modernization)
- **Additional Complexity**: Planning assessment step adds to flow
- **Token Usage**: Additional Claude calls for complex request assessment
- **Refactoring Risk**: Service extraction requires careful testing to avoid regressions

### Risk Mitigation
- **Fallback Strategy**: Assessment failures default to simple execution
- **Minimal Disruption**: Planning integrates as optional enhancement to existing flow

### Performance Considerations

**Assessment Overhead:**
- Simple requests: < 500ms (single Claude call with minimal context)
- Complex requests: 2-3 seconds (detailed plan generation)
- Assessment uses faster model when possible for speed

**Why No Feature Flag:**
- Assessment is fast enough to run always
- Provides transparency for all requests
- Simpler codebase without conditional logic
- Better user experience with consistent behavior
- Eliminates configuration complexity

**Implementation Strategy:**
- Fast assessment prompt optimized for speed
- Minimal context for simple requests
- Detailed analysis only when complexity detected
- Cache assessment results for identical requests

## Success Metrics
- **50% reduction** in total iterations for complex requests
- **< 500ms overhead** for simple request assessment
- **80% user satisfaction** with planning transparency
- **>95% system reliability** with graceful degradation
- **0% regression** in simple request performance

## Research Foundation

This design follows industry-proven patterns:
- **Plan-and-Execute architectures** used by production AI agents
- **Human-in-the-Loop workflows** with checkpoint-based execution  
- **Assessment-first approaches** that preserve existing system capabilities
- **Context-aware planning** that leverages existing prototype evolution data

The integrated approach preserves all existing functionality while adding transparency and control for complex requests.

## References
- [Linear Issue DS-65](https://linear.app/idam/issue/DS-65) - Core steerability hypothesis
- [Claude Code SDK Documentation](https://docs.anthropic.com/en/docs/claude-code/sdk) - Session management
- [ADR-011: Context Windows](./adr-011-session-management.md) - Context building patterns