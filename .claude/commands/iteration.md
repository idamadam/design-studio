# Create New Iteration

You are helping a product designer create a new iteration of an existing design concept in their Design Studio.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Dynamic routing at `/prototype/[concept]/[version]`
- Concept/iteration hierarchy for managing design variations

## Your Task
The user wants to create a new iteration with the following: $ARGUMENTS

Expected formats:
- `/iteration concept-id "iteration description"` (explicit concept)
- `/iteration "iteration description"` (auto-detect from current file context)

## Process
1. **Parse the arguments and detect context**: 
   - If concept ID is provided: Extract the concept ID and iteration description from $ARGUMENTS
   - If only description provided: Try to auto-detect the current concept from:
     - Currently open files in the IDE (check file paths for `/prototypes/[concept-id]/`)
     - Current working directory if inside a prototype folder
     - Recent file activity in prototype directories
   - If no context can be determined, ask the user to specify the concept ID

2. **Validate concept exists**: Check that the concept exists in `/lib/prototypes.ts`

3. **Generate version number**: Look at existing iterations and create the next version (e.g., v1, v2, v3)

4. **Create iteration files**:
   - `/prototypes/[concept-id]/[version].tsx` - New iteration component
   - `/prototypes/[concept-id]/[version].notes.md` - Design decision log for this iteration
   - Use existing `/prototypes/[concept-id]/components/` directory for any new prototype-specific components
   - Update `/lib/prototypes.ts` - Add new iteration to the concept's iterations array
   - Update `/src/app/prototype/[concept]/[version]/page.tsx` - Add component import to registry

5. **Build the iteration**: Create a React component that:
   - Builds upon the existing concept
   - Implements the requested changes/improvements
   - Uses shadcn/ui components and Tailwind CSS
   - Maintains design consistency with the concept
   - Shows clear evolution from previous iterations
   - Creates new prototype-specific components in the `/prototypes/[concept-id]/components/` directory when needed

6. **Update metadata and documentation**: 
   - Add the new iteration to `/lib/prototypes.ts` with:
     - Auto-generated version number
     - Descriptive title based on the changes
     - Clear description of what's different
     - Current date stamp (use ISO format: "2025-07-19T14:00:00Z")
   - Create comprehensive design notes including:
     - What changed from the previous iteration and why
     - New design goals and decisions
     - Trade-offs made in this iteration
     - Learnings and outcomes
     - Ideas for the next iteration

7. **Analyze states automatically**: After creating the iteration, run `/analyze-states [concept-id] [version]` to automatically identify UI states and add them to the iteration metadata.

## Design Guidelines
- Use Linear/Figma/Airbnb inspired minimal aesthetic
- Neutral color palette with subtle shadows
- Clean typography (Inter font)
- Smooth hover states and transitions
- Professional, modern SaaS feel

## Example Usage
- `/iteration starter-form "Add file upload functionality"` (explicit concept)
- `/iteration "Add file upload functionality"` (auto-detect from context)
- `/iteration dashboard-analytics "Simplified card layout"`
- `/iteration mobile-onboarding "Dark mode variant"`

## Context Detection Examples
- If user has `/prototypes/starter-form/v1.tsx` open → auto-detect "starter-form"
- If user is in `/prototypes/dashboard-analytics/` directory → auto-detect "dashboard-analytics"  
- If user recently edited files in `/prototypes/mobile-onboarding/` → suggest "mobile-onboarding"

## Error Handling
- If concept doesn't exist, suggest using `/prototype` to create it first
- If iteration description is unclear, ask for clarification
- If version conflicts occur, suggest next available version

## Design Notes Template
Use this simplified structure for iteration notes (keep to 3-4 bullet points maximum):

```markdown
# [version]: [Iteration Title] - Design Notes

- Goal: [One sentence describing the main design goal or problem being solved]
- Decision: [Key design or technical decision made and why]
- Trade-off: [What was sacrificed or considered but not implemented]
- Next: [Optional: One potential improvement for future iterations]

Created: [current date]
```

**Examples:**
```markdown
# v2: Mobile Responsive Form - Design Notes

- Goal: Improve form usability on mobile devices (375px viewport)
- Decision: Used CSS Grid instead of Flexbox for better responsive control
- Trade-off: Simplified visual hierarchy to fit mobile constraints
- Next: Add touch-friendly input validation feedback

Created: 2025-07-20
```

```markdown
# v3: Dark Mode Support - Design Notes

- Goal: Add dark theme variant for better accessibility
- Decision: Used CSS custom properties for easy theme switching
- Trade-off: Removed some subtle gradients that didn't work in dark mode

Created: 2025-07-20
```

## Smart Context Detection

When concept ID is not explicitly provided, use these strategies:

1. **Check currently open files**: Look for files matching `/prototypes/[concept-id]/` pattern
2. **Analyze file paths**: Extract concept ID from paths like:
   - `/prototypes/starter-form/v1.tsx` → "starter-form"
   - `/prototypes/ai-human-support/concept.md` → "ai-human-support"
   - `/prototypes/dashboard-analytics/v2.notes.md` → "dashboard-analytics"
3. **Working directory**: If in a prototype subdirectory, use that as context
4. **Confidence confirmation**: When auto-detecting, confirm with user: "Creating iteration for [concept-id] based on current context. Proceed?"

Start by understanding what iteration they want to create, detect the appropriate context, and then build upon the existing concept.