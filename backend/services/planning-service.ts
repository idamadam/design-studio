import { WebSocket } from 'ws';
import { ClaudeStreamingService } from './claude-streaming-service';
import type { ContextData } from './context-manager';

export interface PlanningSession {
  sessionId: string;
  originalPrompt: string;
  context?: ContextData;
  tempDir: string;
}

export class PlanningService {
  private claudeStreamingService: ClaudeStreamingService;
  private readonly planningTimeoutMs = 5 * 60 * 1000; // 5 minutes
  
  constructor(claudeStreamingService?: ClaudeStreamingService) {
    this.claudeStreamingService = claudeStreamingService || new ClaudeStreamingService();
  }

  private log(...args: unknown[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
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
    context: ContextData | undefined,
    tempDir: string,
    ws: WebSocket
  ): Promise<string | null> {
    const planningPrompt = this.buildPlanningAssessmentPrompt(prompt, context);
    
    this.log('🤔 [Planning] Starting complexity assessment...');

    try {
      const abortController = new AbortController();
      
      // Add timeout for planning assessment
      const timeout = setTimeout(() => {
        this.log('⏰ [Planning] Assessment timeout, proceeding with simple execution');
        abortController.abort();
      }, 30000); // 30 seconds for assessment
      
      const result = await this.claudeStreamingService.executeClaudeWithStreaming(
        planningPrompt,
        { 
          cwd: tempDir, 
          permissionMode: 'default', 
          model: 'sonnet' 
        },
        ws,
        { 
          abortController,
          timeout,
          rawMessages: [],
          logPrefix: 'Planning',
          operationId: `planning-${Date.now()}`
        }
      );
      
      clearTimeout(timeout);
      
      const response = result.finalResponse?.trim() || '';
      
      this.log('🤔 [Planning] Assessment result:', response.substring(0, 100) + '...');
      
      // Simple request - no planning needed
      if (response === 'SIMPLE') {
        this.log('✅ [Planning] Simple request detected, proceeding directly');
        return null;
      }
      
      // Complex request - return session ID for client to use in followups
      if (response.includes('PLAN_REQUIRED')) {
        this.log('🧠 [Planning] Complex request detected, planning required');
        return result.sessionId;
      }

      // Fallback - if unclear response, treat as simple to avoid blocking user
      this.log('⚠️ [Planning] Unclear assessment, defaulting to simple execution');
      return null;
      
    } catch (error) {
      this.log('❌ [Planning] Assessment error:', error);
      // On error, default to simple execution to avoid blocking user
      return null;
    }
  }

  /**
   * Continue planning conversation with user feedback
   * @param userMessage - User's feedback message
   * @param conversationHistory - Full conversation history for context
   * @param ws - WebSocket for streaming response
   * @returns approved plan text, or null if conversation continues
   */
  async continuePlanning(
    userMessage: string,
    conversationHistory: Array<{ role: 'user' | 'assistant'; message: string }>,
    ws: WebSocket
  ): Promise<string | null> {
    this.log('💬 [Planning] Continuing conversation with history length:', conversationHistory.length);

    try {
      const abortController = new AbortController();
      
      // Add timeout for planning conversations
      const timeout = setTimeout(() => {
        this.log('⏰ [Planning] Conversation timeout, aborting planning');
        abortController.abort();
      }, this.planningTimeoutMs);
      
      // Build a prompt that includes full conversation history
      const conversationPrompt = this.buildContinuePlanningPrompt(conversationHistory, userMessage);

      const result = await this.claudeStreamingService.executeClaudeWithStreaming(
        conversationPrompt,
        { 
          permissionMode: 'default', 
          model: 'sonnet',
          cwd: '/tmp' // Not used in planning mode
        },
        ws,
        { 
          abortController,
          timeout,
          rawMessages: [],
          logPrefix: 'Planning',
          operationId: `planning-continue-${Date.now()}`
          // Remove sessionId and resumeSession - using conversation history instead
        }
      );
      
      clearTimeout(timeout);
      
      const response = result.finalResponse?.trim() || '';
      
      // Check if plan is approved
      if (response.includes('PLAN_APPROVED')) {
        this.log('✅ [Planning] Plan approved by user');
        // Extract the approved plan between --- markers
        const planMatch = response.match(/PLAN_APPROVED\s*---\s*([\s\S]*?)\s*---/);
        const approvedPlan = planMatch ? planMatch[1].trim() : response;
        return approvedPlan;
      }
      
      this.log('💬 [Planning] Conversation continues...');
      // Conversation continues - client will send another planning_response
      return null;

    } catch (error) {
      this.log('❌ [Planning] Conversation error:', error);
      // On error, return null to continue conversation or let user retry
      return null;
    }
  }

  /**
   * Build the complexity assessment prompt
   */
  private buildPlanningAssessmentPrompt(prompt: string, context?: ContextData): string {
    const contextSection = context ? this.buildContextSection(context) : '';

    return `You are an expert UX designer assessing the complexity of a React prototype request.

## YOUR TASK: ASSESS & PLAN

**User Request:** ${prompt}

${contextSection}

## ASSESSMENT CRITERIA

**Evaluate if this request needs planning approval:**

**NEEDS PLANNING (output detailed plan):**
- Multiple distinct features/components
- Architectural changes or refactoring  
- Ambiguous requirements needing clarification
- Cross-cutting concerns (auth, data, state management)
- Complex user flows or interactions
- Requests that could be interpreted in multiple ways

**NO PLANNING NEEDED (output "SIMPLE"):**
- Simple styling changes (colors, text, spacing)
- Single clear feature additions
- Bug fixes or small modifications
- Clear, well-defined single-component tasks
- Straightforward text or content updates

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

  /**
   * Build continue planning prompt with full conversation history
   */
  private buildContinuePlanningPrompt(
    conversationHistory: Array<{ role: 'user' | 'assistant'; message: string }>,
    currentUserMessage: string
  ): string {
    let prompt = `You are continuing a planning conversation with a user. Here is the full conversation history:

## CONVERSATION HISTORY

`;

    // Add conversation history
    conversationHistory.forEach((entry, index) => {
      const roleLabel = entry.role === 'user' ? 'User' : 'Assistant';
      prompt += `**${roleLabel} ${index + 1}:** ${entry.message}\n\n`;
    });

    prompt += `**User ${conversationHistory.length + 1} (Current):** ${currentUserMessage}

## YOUR TASK

Please respond naturally to this latest user message in the context of our planning conversation.

If the user approves the plan (says things like "looks good", "approved", "proceed", "go ahead", "let's do it", etc.), output your response followed by:

PLAN_APPROVED
---
[The final approved implementation plan in markdown format]
---

If the user wants changes, has questions, or needs clarification, continue the planning conversation naturally by addressing their concerns.

Remember the full context of our conversation and respond appropriately.`;

    return prompt;
  }

  /**
   * Build context section for planning prompts
   */
  private buildContextSection(context: ContextData): string {
    let contextSection = '';
    
    if (context.recentRuns && context.recentRuns.length > 0) {
      contextSection += '\n## CURRENT PROTOTYPE CONTEXT\n\n';
      contextSection += 'Recent development history:\n';
      
      context.recentRuns.forEach((run, index) => {
        contextSection += `\n**Change ${index + 1} (v${run.version_number}):**\n`;
        contextSection += `- User requested: "${run.prompt}"\n`;
        contextSection += `- Result: ${run.success ? 'Success' : 'Failed'}\n`;
        if (run.final_response) {
          // Add a brief snippet of the final response to understand what was done
          const snippet = run.final_response.substring(0, 150);
          contextSection += `- Implementation: ${snippet}...\n`;
        }
      });
    }

    return contextSection;
  }
}