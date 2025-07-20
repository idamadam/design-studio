# Create Comparison View

You are helping a product designer create a comparison view between two iterations of a design concept in their Design Studio.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Dynamic routing at `/prototype/[concept]/compare`
- Concept/iteration hierarchy for managing design variations

## Your Task
The user wants to create a comparison view with the following: $ARGUMENTS

Expected formats:
- `/compare concept-id` (compares latest 2 iterations)
- `/compare concept-id v1 v2` (compares specific versions)
- `/compare` (auto-detect concept from current context, compare latest 2)
- `/compare v1 v2` (auto-detect concept, compare specific versions)

## Process
1. **Parse the arguments and detect context**: 
   - If concept ID is provided: Extract the concept ID and optional version numbers
   - If no concept ID: Try to auto-detect the current concept from:
     - Currently open files in the IDE (check file paths for `/prototypes/[concept-id]/`)
     - Current working directory if inside a prototype folder
     - Recent file activity in prototype directories
   - If no context can be determined, ask the user to specify the concept ID

2. **Validate concept exists**: Check that the concept exists in `/lib/prototypes.ts`

3. **Determine versions to compare**:
   - If no versions specified: compare the two most recent iterations
   - If versions specified: validate they exist and use those
   - Default to side-by-side comparison of exactly 2 versions

4. **Create comparison page**:
   - `/src/app/prototype/[concept]/compare/page.tsx` - Comparison view
   - Use iframe or component embedding for side-by-side view
   - Add toggle controls for which versions to compare
   - Include iteration metadata (title, description, date)

5. **Build the comparison interface**:
   - Clean side-by-side layout
   - Version selector dropdowns
   - Iteration details panels
   - Responsive design (stack vertically on mobile)
   - Navigation back to concept overview

6. **Add comparison features**:
   - Synchronized scrolling (optional)
   - Version metadata display
   - Clear visual distinction between versions
   - Links to view individual iterations

## Design Guidelines
- Use Linear/Figma/Airbnb inspired minimal aesthetic
- Neutral color palette with subtle shadows
- Clean typography (Inter font)
- Clear visual separation between compared versions
- Professional, modern SaaS feel

## Layout Structure
```
┌─────────────── Compare: Concept Name ───────────────┐
│ [Home] > [Concept] > [Compare]                      │
├─────────────────────────────────────────────────────┤
│ [v1 ▼] vs [v2 ▼]                    [Reset] [Close]│
│                                                     │
│ ┌───── v1 ─────┐  ┌───── v2 ─────┐                │
│ │              │  │              │                │
│ │ [Component]  │  │ [Component]  │                │
│ │              │  │              │                │
│ └──────────────┘  └──────────────┘                │
│                                                     │
│ v1: Title        v2: Title                         │
│ Description      Description                        │
│ Date            Date                               │
└─────────────────────────────────────────────────────┘
```

## Error Handling
- If concept doesn't exist, show error and link to concept list
- If insufficient iterations (< 2), suggest creating more iterations
- If specific versions don't exist, show available versions
- If only 1 iteration exists, redirect to concept overview

## Mobile Considerations
- Stack comparisons vertically on mobile
- Maintain readability and usability
- Consider horizontal scroll for wider prototypes

Start by understanding which concept and versions they want to compare, then create an intuitive comparison interface.