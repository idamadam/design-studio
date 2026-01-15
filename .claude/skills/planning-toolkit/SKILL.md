---
name: planning-toolkit
description: |
  Engineering planning and research toolkit. Use when user wants to:
  - Research or explore the codebase ("how does X work", "find where Y is implemented")
  - Research UX/design patterns ("what's the best pattern for", "how should I design")
  - Create implementation plans ("plan how to build", "design the approach for")
  - Implement existing plans ("execute the plan", "implement phase N")
  - Iterate on plans ("update the plan", "refine the approach")
  Keywords: research, plan, implement, explore, design patterns, architecture
allowed-tools: Read, Grep, Glob, Bash, Write, Edit, WebSearch, WebFetch, Task
user-invocable: true
---

# Planning Toolkit

A comprehensive engineering workflow toolkit with five integrated capabilities for research, planning, and implementation.

## When to Use This Skill

Claude should automatically invoke this skill when the user:
- Asks questions about how the codebase works
- Wants to research UX patterns or design approaches
- Needs to plan a feature or change
- Has a plan ready to implement
- Wants to update or refine an existing plan

## Available Workflows

### 1. Research Codebase
**Triggers**: "research", "explore", "how does X work", "find where", "understand the codebase"
**Use**: Comprehensive codebase exploration using parallel sub-agents
**Output**: Research document at `thoughts/shared/research/YYYY-MM-DD-description.md`
**Details**: See `workflows/research-codebase.md`

### 2. Research Design Patterns
**Triggers**: "design pattern", "UX pattern", "how should I design", "best approach for UI"
**Use**: Web research for UX patterns with concrete recommendations
**Output**: Research document at `thoughts/shared/research/YYYY-MM-DD-topic-patterns.md`
**Details**: See `workflows/research-patterns.md`

### 3. Create Plan
**Triggers**: "create a plan", "plan how to", "design the implementation", "help me plan"
**Use**: Interactive plan creation with thorough research and iteration
**Output**: Implementation plan at `thoughts/shared/plans/YYYY-MM-DD-description.md`
**Details**: See `workflows/create-plan.md`

### 4. Implement Plan
**Triggers**: "implement", "execute the plan", "do phase N", "implement the plan"
**Use**: Execute approved plans with verification checkpoints
**Input**: Plan file path from `thoughts/shared/plans/`
**Details**: See `workflows/implement-plan.md`

### 5. Iterate Plan
**Triggers**: "update the plan", "iterate", "refine", "adjust the approach", "modify the plan"
**Use**: Modify existing plans based on feedback
**Input**: Plan file path + requested changes
**Details**: See `workflows/iterate-plan.md`

## Workflow Selection

Based on the user's request:

1. **Identify intent** from keywords and context
2. **Load the appropriate workflow** file for detailed instructions
3. **Follow workflow steps** to complete the task
4. **Produce expected output** (research doc, plan, or implementation)

## Templates

Reusable document structures are available in:
- `templates/plan-template.md` - Standard implementation plan structure
- `templates/research-template.md` - Research document structure with frontmatter

## Quick Reference

| User Says | Workflow | Output Location |
|-----------|----------|-----------------|
| "How does X work?" | research-codebase | `thoughts/shared/research/` |
| "Best pattern for X?" | research-patterns | `thoughts/shared/research/` |
| "Plan how to build X" | create-plan | `thoughts/shared/plans/` |
| "Implement the plan" | implement-plan | Code changes + checkmarks |
| "Update the plan to..." | iterate-plan | Updated plan file |
