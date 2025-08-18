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
1. **Conditional Activation**: Only complex requests trigger planning phase
2. **User Control**: Users can approve, modify, or reject plans
3. **Session Continuity**: Full context preserved between planning and execution
4. **Graceful Degradation**: System works without planning (fallback to current behavior)
5. **Transparency**: Clear visibility into AI decision-making process

## Architecture

### Integrated Planning Flow

Planning is implemented as a **preliminary assessment step** that feeds into the existing create/modify flow, preserving all context and error handling:

```
User Request → PlanningService (Assessment Only)
    ↓
1. Assess complexity using plan mode
    ↓
2a. IF SIMPLE: Skip planning, proceed to execution
    ↓
2b. IF COMPLEX: 
    - Generate structured plan
    - Present to user via WebSocket
    - Wait for approval/modification
    ↓
3. User responds: "approved" | "modify: skip X" | "cancel"
    ↓
4. Pass approved plan + context to existing:
   runCreateWS/runModifyWS with rich prompts
    ↓
5. Execute using existing compilation & error recovery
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

  async runCreateWS(idea: string, ws: WebSocket, userId?: string, sessionId?: string): Promise<string> {
    // Optional planning phase if enabled
    if (process.env.PLANNING_ENABLED === 'true') {
      const planResult = await this.planningService.assessComplexity(idea);
      
      if (planResult.type === 'complex') {
        // Send plan to user via WebSocket
        ws.send(JSON.stringify({ 
          type: 'plan_approval_required', 
          plan: planResult.plan 
        }));
        
        // Wait for user response (handled by WebSocket message handler)
        // User can approve, modify, or cancel
        // If approved, continue with enhanced system prompt
      }
    }
    
    // Execute using existing rich prompts + optional approved plan
    const systemPrompt = buildCreatePrototypeSystemPrompt(idea, approvedPlan);
    
    // Continue with existing execution flow...
  }

  async runModifyWS(prototypeId: string, prompt: string, ws: WebSocket): Promise<void> {
    const context = await this.contextManager.getContextData(prototypeId);
    
    // Optional planning phase if enabled
    if (process.env.PLANNING_ENABLED === 'true') {
      const planResult = await this.planningService.assessComplexity(prompt, context, prototypeId);
      
      if (planResult.type === 'complex') {
        // Handle planning flow...
      }
    }
    
    // Execute using existing rich prompts + context + optional approved plan
    const systemPrompt = buildModifyPrototypeSystemPrompt(prompt, context, approvedPlan);
    
    // Continue with existing execution flow...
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

### Phase 0: Service Architecture Refactoring (PREREQUISITE) ⬜
**Status**: ⬜ Not Started  
**Effort**: 2-3 hours  
**Dependencies**: None  
**Risk**: Medium (but manageable with LLM assistance)

**Problem**: The current `simple-claude-runner.ts` (683 lines) is doing too many jobs - file collection, compilation orchestration, database operations, WebSocket communication, and Claude execution. Before adding planning functionality, we need clean service separation to avoid creating a 1000+ line monolith.

**Service Architecture Goal:**
```
SimpleClaudeRunner (Orchestrator - 150 lines)
    ├── WorkspaceService (File operations - 100 lines)
    ├── CompilationService (Already exists ✅)
    ├── ClaudeStreamingService (Already exists ✅)
    ├── PlanningService (NEW for planning - 200 lines)
    └── PrototypeStorageService (Database ops - 80 lines)
```

**Tasks:**
- [ ] Create WorkspaceService - Extract file collection, temp directory management (1 hour)
  - Move `collectAllFiles()` method
  - Add workspace creation, restoration, and cleanup methods
  - Handle prototype file restoration from database
- [ ] Create PrototypeStorageService - Extract all database operations (45 mins)
  - Move `savePrototype()`, `getPrototype()`, `addPrototypeVersion()` calls
  - Centralize all database interactions
- [ ] Unify runCreateWS & runModifyWS into single runOperation() method (45 mins)
  - These methods are 80% identical, merge them with operation type parameter
  - Reduces 380 lines → ~200 lines
- [ ] Update all service integrations and comprehensive testing (30 mins)

**Success Criteria:**
- SimpleClaudeRunner becomes a clean orchestrator (~150 lines)
- Each service has single responsibility and clear interface
- All existing functionality preserved (create/modify operations work identically)
- Test suite passes with no regressions
- Clear insertion point for PlanningService in orchestrator flow

**Why This Investment Pays Off:**
- **Cleaner ADR-012 implementation** - Planning slots in naturally between workspace setup and Claude execution
- **Future-proof architecture** - Ready for caching, analytics, multi-model support
- **Developer velocity** - Each service can be improved independently without touching others
- **Testing confidence** - Mock individual services for focused unit tests
- **Maintainability** - Clear separation of concerns, easier debugging and feature development

---

### Phase 1: Core Planning Infrastructure ⬜
**Status**: ⬜ Not Started  
**Effort**: 1.5 hours (reduced due to clean architecture)
**Dependencies**: Phase 0 complete  
**Risk**: Low

**Tasks:**
- [ ] Create PlanningService with assessment and approval flow (1 hour)
  - Implement complexity assessment using Claude SDK
  - Add plan generation and user approval workflow
  - Handle plan modifications and natural language responses
- [ ] Add planning integration to SimpleClaudeRunner orchestrator (30 mins)
  - Insert planning phase between workspace setup and Claude execution
  - Add configuration toggle for enabling/disabling planning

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
- Simple requests continue to work without planning
- Configuration allows enabling/disabling planning
- Monitoring tracks planning usage and success rates

---

**Total Updated Timeline:**
- **Phase 0 (Architecture)**: 2-3 hours
- **Phases 1-4 (Planning)**: 5 hours  
- **Total**: 7-8 hours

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

## Success Metrics
- **50% reduction** in total iterations for complex requests
- **80% user satisfaction** with planning review process
- **>95% system reliability** with graceful degradation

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