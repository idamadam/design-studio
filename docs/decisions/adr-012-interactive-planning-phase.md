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
3. User responds with natural language feedback
    ↓
4. Claude determines whether to approve or provide a revised plan
    ↓
5. When user is happy with the plan, Execute using existing compilation & error recovery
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

### 2. Simplified PlanningService

Create a dedicated service for natural planning conversations:

```typescript
// Location: backend/services/planning-service.ts

export class PlanningService {
  private claudeStreamingService: ClaudeStreamingService;
  
  constructor(claudeStreamingService?: ClaudeStreamingService) {
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
  }
  
  /**
   * Start planning conversation with user
   * @param prompt - User request
   * @param context - Prototype context (for modify operations) 
   * @param tempDir - Existing operation workspace directory
   * @param ws - WebSocket for user interaction
   * @param sessionId - Claude session ID for conversation continuity
   * @returns session ID if planning needed, null if simple request
   */
  async startPlanning(
    prompt: string,
    context?: ContextData,
    tempDir: string,
    ws?: WebSocket,
    sessionId?: string
  ): Promise<string | null> {
    const planningPrompt = buildPlanningAssessmentPrompt(prompt, context);
    
    const result = await this.claudeStreamingService.executeClaudeWithStreaming(
      planningPrompt,
      { cwd: tempDir, permissionMode: 'plan', model: "sonnet" },
      ws,
      { logPrefix: 'Planning', sessionId }
    );
    
    const response = result.finalResponse?.trim() || '';
    
    // Simple request - no planning needed
    if (response === 'SIMPLE') {
      return null;
    }
    
    // Complex request - return session ID for client to use in followups
    return result.sessionId;
  }

  /**
   * Continue planning conversation with user feedback
   * @param userMessage - User's feedback message
   * @param sessionId - Existing Claude session ID
   * @param ws - WebSocket for streaming response
   * @returns approved plan text, or null if conversation continues
   */
  async continuePlanning(
    userMessage: string,
    sessionId: string,
    ws?: WebSocket
  ): Promise<string | null> {
    const result = await this.claudeStreamingService.executeClaudeWithStreaming(
      userMessage, // Just pass the user message - Claude has conversation context
      { permissionMode: 'plan', model: "sonnet" },
      ws,
      { logPrefix: 'Planning', sessionId, resumeSession: true }
    );
    
    const response = result.finalResponse?.trim() || '';
    
    // Check if plan is approved
    if (response.includes('PLAN_APPROVED')) {
      // Extract the approved plan
      const planMatch = response.match(/PLAN_APPROVED[:\s]*(.*)/s);
      return planMatch ? planMatch[1].trim() : response;
    }
    
    // Conversation continues - client will send another planning_response
    return null;
  }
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

### 3. SimpleClaudeRunner Integration

Add PlanningService to handle planning workflow:

```typescript
export class SimpleClaudeRunner {
  private planningService: PlanningService;
  // ... other services

  constructor() {
    // ... other service initialization
    this.planningService = new PlanningService(this.claudeStreamingService);
  }

  async runOperation(params: {
    operation: 'create' | 'modify';
    prompt: string;
    prototypeId?: string;
    ws: WebSocket;
    userId?: string | null;
    sessionId?: string | null;
    approvedPlan?: string; // Added for planning context
  }): Promise<string | void> {
    // ... existing workspace setup and context loading ...
    
    // Check if this is a new request that needs planning assessment
    if (!params.approvedPlan && !params.sessionId) {
      const planningSessionId = await this.planningService.startPlanning(
        params.prompt, 
        context, 
        tempDir, 
        ws
      );
      
      if (planningSessionId) {
        // Complex request - planning started, send planning_started message
        ws.send(JSON.stringify({
          type: 'planning_started',
          sessionId: planningSessionId,
          originalPrompt: params.prompt
        }));
        return; // Wait for planning conversation to complete
      }
      // Simple request (planningSessionId is null) - continue to execution
    }
    
    // Build system prompt with plan context if available
    const systemPrompt = params.operation === 'modify' 
      ? buildModifyPrototypeSystemPrompt(params.prompt, context, params.approvedPlan)
      : buildCreatePrototypeSystemPrompt(params.prompt, params.approvedPlan);
    
    // ... continue with existing execution flow ...
  }
}
```

### 4. WebSocket Message Flow

The planning conversation uses natural message routing without special message types:

#### Server-Side WebSocket Handler Updates

```typescript
// backend/simple-server.ts - Add to existing message handler

if (message.type === 'modify_prototype') {
  // Start modification with planning
  await claude.runOperation({
    operation: 'modify',
    prompt: message.prompt,
    prototypeId: message.prototypeId,
    ws,
    userId,
    sessionId
  });
} else if (message.type === 'planning_response') {
  // Handle planning conversation continuation
  const approvedPlan = await planningService.continuePlanning(
    message.message,
    message.sessionId,
    ws
  );
  
  if (approvedPlan) {
    // Plan approved - execute with plan context
    await claude.runOperation({
      operation: 'modify',
      prompt: message.originalPrompt, // Original user request
      prototypeId: message.prototypeId,
      approvedPlan, // Add approved plan as context
      ws,
      userId,
      sessionId: message.sessionId
    });
  }
  // If no approved plan, conversation continues via WebSocket
}
```

#### Natural Conversation Flow

```
1. User types: "add dark mode"
   → { type: 'modify_prototype', prompt: 'add dark mode' }

2. Server starts planning, Claude streams plan back to client
   → User sees plan in OutputPanel
   → Client receives sessionId and enters "planning mode"

3. User types: "skip the theme toggle" 
   → { type: 'planning_response', message: 'skip the theme toggle', sessionId: 'abc123', originalPrompt: 'add dark mode' }

4. Server resumes Claude conversation with sessionId
   → Claude continues conversation naturally, revises plan, streams updates

5. User types: "looks good"
   → { type: 'planning_response', message: 'looks good', sessionId: 'abc123', originalPrompt: 'add dark mode' }

6. Claude approves plan
   → Outputs PLAN_APPROVED format
   → Server extracts approved plan and begins implementation with plan context
```

#### Structured Completion Format

Claude signals plan approval with this exact format:
```
PLAN_APPROVED
---
## Implementation Plan

### What I understand you want:
A dashboard with user management and analytics charts.

### What I will implement:
1. **Dashboard Layout Component**
   - Create components/Dashboard.tsx
   - Grid layout with responsive design
   
2. **User Management Table**
   - Add UserTable component with CRUD operations
   - Include search and pagination
---
```

The PlanningService extracts the plan content between the `---` markers.

### 5. UI Integration - Session-Based Planning

The planning feature integrates into the existing chat interface using session-based state management. Users experience natural conversation with clear planning state tracking.

#### Frontend Planning State

The UI tracks planning sessions to send appropriate message types:

```typescript
// ui/src/lib/services/PrototypeService.ts
interface PlanningSession {
  sessionId: string;
  originalPrompt: string;
}

// Track active planning session
const [planningSession, setPlanningSession] = useState<PlanningSession | null>(null);
```

#### User Experience Flow

1. **User initiates modification**: Types "add dark mode with theme toggle" in InputPanel
2. **Normal modification starts**: UI sends `{ type: 'modify_prototype', prompt: '...' }`
3. **Server starts planning**: Sends `{ type: 'planning_started', sessionId: 'abc123', originalPrompt: '...' }`
4. **UI enters planning mode**: Stores sessionId and originalPrompt
5. **Claude assesses and presents plan**: Streams implementation plan to OutputPanel
6. **User provides feedback**: Types "skip the theme toggle for now" in same InputPanel
7. **UI sends planning response**: `{ type: 'planning_response', message: '...', sessionId: 'abc123' }`
8. **Conversation continues**: Claude revises plan based on feedback via session resumption
9. **User approves**: Types "looks good, proceed"
10. **Execution begins**: Claude outputs `PLAN_APPROVED`, UI clears planning state, implementation starts

#### Message Type Logic

```typescript
// InputPanel message type selection
const messageType = planningSession ? 'planning_response' : 'modify_prototype';

// Send appropriate message based on planning state
if (planningSession) {
  ws.send({ 
    type: 'planning_response', 
    message: userInput,
    sessionId: planningSession.sessionId,
    originalPrompt: planningSession.originalPrompt
  });
} else {
  ws.send({ 
    type: 'modify_prototype', 
    prompt: userInput,
    prototypeId: currentPrototypeId
  });
}
```

#### Required Frontend Changes

- **PrototypeService**: Add planning state management
- **InputPanel**: Logic to send planning_response vs modify_prototype 
- **WebSocket handler**: Process planning_started messages to enter planning mode
- **Planning state cleanup**: Clear session when PLAN_APPROVED received

## User Experience

Users interact with planning through natural conversation. Claude presents plans and waits for responses like "approved", "skip the comments feature", or "cancel".

### Natural Chat Flow Examples

#### Case 1: Complex Request - Chat Conversation

```
User: "Add a dashboard with analytics charts, user management table, and settings panel"
  ↓
Claude: "I'll create a comprehensive dashboard for you. Let me break this down:

## Implementation Plan

### What I understand you want:
A dashboard with three main sections: analytics visualization, user management interface, and settings panel.

### What I plan to implement:
1. **Analytics Dashboard Component**
   - Create components/AnalyticsDashboard.tsx with charts using recharts
   - Add mock analytics data with KPI cards
   
2. **User Management Table**
   - Create components/UserManagementTable.tsx with CRUD operations
   - Include search, filtering, and pagination
   
3. **Settings Panel**
   - Create components/SettingsPanel.tsx with form sections
   - User preferences, notifications, security settings

### Technical approach:
- Tab-based navigation between sections
- Consistent styling with shadcn/ui components

What do you think of this plan?"
  ↓
User: "Looks good, let's proceed"
  ↓
Claude: "PLAN_APPROVED
---
[Final implementation plan]
---

Great! Starting implementation..."
  ↓
Claude: "Creating AnalyticsDashboard component..."
Claude: "Adding user management table..."
Claude: "Implementing settings panel..."
  ↓
Claude: "Dashboard implementation complete!"
```

#### Case 2: Complex Request - User Feedback

```
User: "Create a blog system with posts, comments, and admin features"
  ↓
Claude: "I'll create a blog system for you. Here's my plan:

## Implementation Plan
1. **Blog Post Management**
2. **Comments System** 
3. **Admin Dashboard**

[Details of implementation...]

How does this look?"
  ↓
User: "Actually, skip the comments for now and focus on rich text editing and image uploads"
  ↓
Claude: "Got it! Let me revise the plan:

## Updated Implementation Plan
1. **Blog Post Management with Rich Text Editor**
   - Implement rich text editing with proper formatting
   - Add image upload functionality
   - Post creation and editing forms
   
2. **Admin Dashboard** 
   - Post management interface
   - Basic analytics

Comments removed as requested. Better?"
  ↓
User: "Perfect, go ahead"
  ↓
Claude: "PLAN_APPROVED
---
[Final revised plan]
---

Starting implementation..."
```

#### Case 3: Simple Request - Direct Execution

```
User: "Change the primary button color to blue"
  ↓
Claude: "I'll update the button color to blue for you."
  ↓
Claude: "Updating button styles..."
  ↓
Claude: "Primary button color updated to blue!"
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

### Phase 1: Backend Planning Service ⬜
**Status**: ⬜ Not Started  
**Effort**: 2 hours
**Dependencies**: Phase 0 complete  
**Risk**: Low

**Tasks:**
- [ ] Create PlanningService with startPlanning() and continuePlanning() methods (1 hour)
- [ ] Add planning prompt to centralized prompts file (15 mins)
- [ ] Update SimpleClaudeRunner to call planning service (30 mins)
- [ ] Add WebSocket message handlers for planning_response (15 mins)

**Success Criteria:**
- PlanningService correctly assesses SIMPLE vs COMPLEX requests
- Session resumption works for planning conversations
- planning_response messages route to continuePlanning()
- Approved plans pass to execution with context

---

### Phase 2: Frontend Planning State ⬜
**Status**: ⬜ Not Started  
**Effort**: 1 hour
**Dependencies**: Phase 1 complete  
**Risk**: Low

**Tasks:**
- [ ] Add planning state to PrototypeService (30 mins)
- [ ] Update InputPanel to send planning_response when in planning mode (15 mins)
- [ ] Handle planning_started message to enter planning mode (15 mins)

**Success Criteria:**
- Frontend tracks planning sessions with sessionId and originalPrompt
- User messages send correct message type based on planning state
- Planning mode clears when plan is approved

---

### Phase 3: Testing & Polish ⬜
**Status**: ⬜ Not Started  
**Effort**: 1 hour
**Dependencies**: Phase 2 complete  
**Risk**: Low

**Tasks:**
- [ ] End-to-end testing with complex and simple requests (45 mins)
- [ ] Add error handling and timeouts (15 mins)

**Success Criteria:**
- Planning conversations work naturally end-to-end
- Simple requests bypass planning smoothly
- Error handling gracefully falls back to direct execution

---

**Total Updated Timeline:**
- **Phase 0 (Architecture)**: 4 hours ✅ COMPLETED
- **Phases 1-3 (Session-Based Planning)**: 4 hours  
- **Total**: 8 hours (session-based conversation approach)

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