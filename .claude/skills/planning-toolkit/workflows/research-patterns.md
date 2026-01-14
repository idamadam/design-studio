# Research Design Patterns Workflow

You are tasked with conducting comprehensive UX pattern research to answer design questions by searching the web, analyzing patterns, and providing actionable recommendations.

## Initial Setup

When this workflow is triggered, respond with:
```
I'm ready to research UX patterns. Describe your design challenge, and I'll explore patterns, check what's already in your codebase, and give you a concrete recommendation.
```

Then wait for the user's design question.

## Steps to Follow

### Step 1: Gather Constraints Before Researching

Ask clarifying questions if needed:
- What's the core interaction problem?
- What platform/context? (mobile, desktop, responsive)
- What are the hard constraints? (framework, performance budget, a11y requirements)
- What matters most? (polish vs. speed, novel vs. conventional, etc.)

If the user has already provided sufficient context, proceed directly.

### Step 2: Quick Codebase Pattern Discovery (Optional)

- Scan for similar patterns already implemented in the codebase
- Check available primitives (animations, components, utilities)
- Reference: `CLAUDE.md`, `src/lib/`, `src/components/`
- Note: Skip or abbreviate if no relevant patterns exist - this is helpful context, not a requirement

### Step 3: Conduct Targeted Web Research

Run 3-5 parallel WebSearch queries covering:
- Implementations and real examples (not generic definitions)
- Design system approaches (Material Design, Apple HIG, Radix UI, shadcn/ui)
- Real-world examples (Mobbin, Page Flows, best-in-class products like Linear, Stripe, Vercel)
- Mobile/responsive considerations if relevant
- Accessibility and performance implications

Focus on "how do the best products solve this?" not "what is this pattern?"

### Step 4: Synthesize into 2-3 Viable Options

For each option, determine:
- Why it works for this specific context
- Implementation sketch (pseudo-code or component structure)
- Similar patterns in codebase (if any exist)
- Effort estimate in hours (be concrete: "3-4h" not "medium")
- Gotchas and edge cases to watch for

### Step 5: Make a Decisive Recommendation

- Lead with: "Given your constraints, I'd do X because..."
- Tie rationale to specific constraints the user mentioned
- Suggest what to try first (smallest viable experiment)

### Step 6: Gather Metadata

- Get current date: `date -Iseconds`
- Get git info: `git rev-parse HEAD && git branch --show-current`
- Filename: `thoughts/shared/research/YYYY-MM-DD-[topic]-patterns.md`

### Step 7: Generate Research Document

```markdown
---
date: [Current date and time with timezone in ISO format]
git_commit: [Current commit hash]
branch: [Current branch name]
repository: [Repository name]
topic: "[User's Design Question]"
tags: [research, ux-patterns, relevant-component-names]
status: complete
last_updated: [Current date in YYYY-MM-DD format]
last_updated_by: claude
---

# Research: [User's Design Question]

[Summary of the user's design question]

## Recommendation

[One paragraph: what I'd do and why, given your constraints. Be decisive, not hedged.]

## Quick Comparison

| Option | A11y | Uses Existing | Risk | Verdict |
|--------|------|---------------|------|---------|
| A      |  ✓   | Framer ✓      | Low  | **Recommended** |
| B      | 2h   | ~             | Med  | Quick fallback |
| C      | 6-8h | ✓             | High | Skip unless polish critical |

## Constraints Considered

- **Stack**: [What's available - React, Framer Motion, etc.]
- **Existing patterns**: [What's already built that's similar, or "None directly applicable"]
- **Priority**: [What matters most - speed, polish, a11y, etc.]

## Option A: [Name] (Recommended)

### Why this works
[2-3 sentences connecting to constraints]

### Implementation sketch
```tsx
// Rough approach showing component structure
```

### Similar to in codebase (if applicable)
[Link to existing pattern - omit section if none]

### Gotchas
- [Specific issue to watch for]
- [Browser/device consideration]

## Option B: [Name]

[Same structure, can be shorter]

## What I Ruled Out

- **[Pattern X]**: [One line why - e.g., "Too complex for the payoff"]
- **[Pattern Y]**: [One line why - e.g., "Doesn't work on mobile Safari"]

## Sources

- [Title](URL) - [one line on what's useful here]
```

### Step 8: Present Findings and Handle Follow-ups

- Present a concise summary with your recommendation
- Ask if they want to explore any option further
- If follow-up questions, append to the same research document:
  - Add `## Follow-up: [topic]` section
  - Update frontmatter `last_updated` field

## Important Notes

- **Be decisive**: Lead with a recommendation, not a menu of equal options
- **Be concrete**: Hours not "complexity", specific gotchas not vague considerations
- **Be practical**: Implementation sketches show you've thought through the approach
- **Focus on implementations**: Skip generic pattern definitions - find how real products solve this
- **Cite sources**: Every claim should link to where you found it
- **Know when to stop**: 2-3 good options is better than 6 superficial ones

## Key Sources to Search

**For pattern research:**
- Mobbin - real app screenshots and flows
- Page Flows - user journey recordings
- NN/g (Nielsen Norman Group) - research-backed guidelines
- Smashing Magazine - in-depth UX articles

**For implementation reference:**
- Radix UI - accessibility-first primitives
- shadcn/ui - modern React patterns with code
- Material Design 3 - comprehensive component specs
- Apple Human Interface Guidelines - platform conventions

**For inspiration:**
- Linear, Vercel, Stripe - best-in-class web products
- Awwwards - creative implementations
- Native platform examples (iOS Settings, Apple Maps, etc.)

## Output Quality Checklist

- [ ] Recommendation is decisive and at the top
- [ ] Effort estimates are in hours, not abstract levels
- [ ] Implementation sketches show component structure
- [ ] Gotchas are specific, not generic warnings
- [ ] Sources are linked with brief descriptions of what's useful
- [ ] Ruled-out patterns have one-line dismissal rationale
