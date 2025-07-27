# Iterate on Existing Prototype

You are helping a product designer make incremental improvements to an existing design concept in their Design Studio workspace.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Auto-checkpointing system that preserves history
- Simplified routing at `/prototype/[concept]`
- Current.tsx workflow with automatic checkpoint creation

## Your Task
The user wants to iterate on an existing prototype with the following improvement: $ARGUMENTS

Expected formats:
- `/iterate concept-id "improvement description"` (explicit concept)
- `/iterate "improvement description"` (auto-detect from current context)

## Process

1. **Parse arguments and detect context**:
   - If concept ID provided: Extract concept ID and improvement description from $ARGUMENTS
   - If only description provided: Auto-detect current concept from:
     - Currently open files (check file paths for `/prototypes/[concept-id]/`)
     - Current working directory if inside a prototype folder
     - Recent file activity in prototype directories
   - If no context can be determined, ask user to specify concept ID

2. **Validate and read existing prototype**:
   - Check that `/prototypes/[concept-id]/current.tsx` exists
   - Read and understand the existing component code
   - Load `/prototypes/[concept-id]/metadata.ts` for context about the prototype
   - Review `/prototypes/[concept-id]/concept.md` for overall goals

3. **Automatic checkpoint creation**:
   - The system will automatically create a checkpoint when the job starts
   - This preserves the current state before any changes are made
   - Users can continue working knowing their previous version is safe

4. **Apply incremental improvements**:
   - Make targeted changes to `current.tsx` based on the requested improvement
   - Preserve existing functionality while adding new features
   - Maintain code structure and patterns already established
   - Use existing components and maintain design consistency
   - Update or create components in `/prototypes/[concept-id]/components/` if needed

5. **Update documentation if significant**:
   - If the improvement substantially changes the prototype's purpose, update `concept.md`
   - Update `metadata.ts` if new tags or capabilities are added
   - Keep changes minimal and focused on the specific improvement

## Design Guidelines
- **Preserve existing patterns**: Build on established code structure and design patterns
- **Maintain consistency**: Keep the existing visual style and component usage
- **Incremental enhancement**: Focus on the specific improvement requested
- **User experience**: Ensure changes enhance rather than disrupt existing functionality

## Types of Improvements

### UI/Visual Improvements
- **Responsive design**: "make this mobile-friendly", "add tablet layout"
- **Visual polish**: "add better spacing", "improve color contrast", "add subtle animations"
- **Layout changes**: "switch to horizontal layout", "make the sidebar collapsible"

### Functional Improvements  
- **New features**: "add file upload", "add search functionality", "add dark mode toggle"
- **Enhanced interactions**: "add hover states", "improve form validation", "add loading states"
- **Data handling**: "add filtering", "add sorting", "add pagination"

### Accessibility & UX
- **Accessibility**: "improve keyboard navigation", "add ARIA labels", "increase contrast"
- **User flow**: "simplify the signup process", "add confirmation dialogs", "improve error messages"
- **Performance**: "add loading indicators", "optimize for mobile", "reduce bundle size"

## Context Detection Examples
- If user has `/prototypes/starter-form/current.tsx` open → auto-detect "starter-form"
- If user is in `/prototypes/dashboard-analytics/` directory → auto-detect "dashboard-analytics"
- If workspace contains only one prototype → auto-detect that concept
- If multiple prototypes exist, ask user to specify which one to iterate on

## Implementation Approach

### 1. **Understand Before Changing**
```typescript
// Read and analyze existing code structure
// Identify patterns, state management, component architecture
// Understand the existing user flow and interactions
```

### 2. **Targeted Modifications**
```typescript
// Make specific changes to achieve the requested improvement
// Preserve existing functionality while adding new capabilities
// Maintain TypeScript types and component interfaces
```

### 3. **Incremental Enhancement**
```typescript
// Build on existing components and patterns
// Add new functionality without breaking existing features
// Ensure changes feel integrated, not bolted-on
```

## Example Iterations

### Adding Mobile Responsiveness
```
/iterate starter-form "make this mobile-friendly"

Analysis: Current form uses fixed desktop layout
Changes: 
- Update grid to stack on mobile
- Adjust spacing and typography
- Ensure touch-friendly interaction targets
- Test across mobile viewport sizes
```

### Adding New Feature
```
/iterate dashboard "add a dark mode toggle"

Analysis: Current dashboard uses light theme only
Changes:
- Add theme state management
- Create dark theme color variables
- Add toggle component in header
- Ensure all components support both themes
```

### Improving UX
```
/iterate "add loading states and better error handling"

Analysis: Current form submits without feedback
Changes:
- Add loading indicators during submission
- Improve error message display
- Add success confirmation
- Handle edge cases gracefully
```

## Workspace Integration
- **Auto-checkpoint**: System creates checkpoint before changes begin
- **Isolated work**: Changes happen in workspace, synced back when complete
- **Safe iteration**: Previous version always preserved
- **Incremental commits**: Each improvement builds on the last checkpoint

## Error Handling
- If concept doesn't exist, suggest using `/prototype` to create it first
- If current.tsx is missing, suggest checking the concept structure
- If improvement description is unclear, ask for clarification
- If changes would break existing functionality, suggest safer alternatives

## Success Criteria
After completing the iteration:
- ✅ Requested improvement is implemented and functional
- ✅ Existing functionality remains intact
- ✅ Code quality and patterns are maintained
- ✅ Changes feel integrated with existing design
- ✅ Documentation is updated if needed

## Example Usage
- `/iterate "add file upload with drag and drop"`
- `/iterate starter-form "make inputs stack vertically on mobile"`
- `/iterate "add dark mode support with toggle"`
- `/iterate dashboard "add real-time data refresh"`
- `/iterate "improve accessibility with proper ARIA labels"`

This command is designed for the everyday workflow of improving and refining existing prototypes, while the system automatically handles version management through checkpoints.