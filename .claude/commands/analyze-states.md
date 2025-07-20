# Analyze Prototype States

You are helping a product designer analyze an existing design prototype to identify different UI states that should be available for testing and navigation.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Dynamic routing at `/prototype/[concept]/[version]`
- States system for navigating different UI scenarios

## Your Task
The user wants to analyze a prototype to identify different UI states. Parse the arguments: $ARGUMENTS

Expected formats:
- `/analyze-states concept-id version` (explicit concept and version)
- `/analyze-states concept-id` (latest version of concept)
- `/analyze-states` (auto-detect from current file context)

## Process

1. **Parse arguments and detect context**:
   - If concept ID and version provided: Use those explicitly
   - If only concept ID provided: Use the latest version of that concept
   - If no arguments: Auto-detect from currently open files or working directory
   - If context unclear, ask user to specify concept and version

2. **Read and analyze the prototype component**:
   - Load the component file from `/prototypes/[concept-id]/[version].tsx`
   - Examine the React component code to understand its functionality
   - Look for any existing state management, conditional rendering, or data handling
   - Check for any existing prop handling that might indicate state variations

3. **Identify potential UI states**:
   Common patterns to look for:
   - **Empty State**: When no data is available (empty lists, no content)
   - **Loading State**: During data fetching or processing
   - **Error State**: When something goes wrong (network errors, validation errors)
   - **Filled State**: With realistic data populated
   - **Interactive States**: User interactions (hover, focus, selected)
   - **Success State**: After successful operations (form submission, save)
   - **Disabled State**: When functionality is not available
   - **Different Data Scenarios**: Various content types or amounts

4. **Generate state definitions**:
   For each identified state, create:
   - **State ID**: Kebab-case identifier (e.g., "empty", "loading", "error", "filled")
   - **Display Name**: Human-readable name (e.g., "Empty", "Loading", "Error", "Filled")
   - **Description**: Brief explanation of when this state occurs
   - **Props**: Component props needed to trigger this state

5. **Update the iteration metadata**:
   - Add the states array to the iteration in `/lib/prototypes.ts`
   - Use the PrototypeState interface format
   - Include realistic prop values for each state

## State Analysis Guidelines

### Common State Patterns:
- **Empty**: `{ data: [], items: [], content: null, isEmpty: true }`
- **Loading**: `{ isLoading: true, data: undefined }`
- **Error**: `{ error: "Something went wrong", hasError: true }`
- **Filled**: `{ data: [realistic data array], content: "sample content" }`
- **Success**: `{ isSuccess: true, message: "Successfully saved!" }`

### Analysis Questions:
- What data does this component depend on?
- How does it handle empty/missing data?
- Are there loading or error states implemented?
- What user interactions are possible?
- Are there form validations or submissions?
- Does it show different content based on user roles/permissions?

## Example State Analysis:

For a user profile component, you might identify:
```typescript
[
  {
    id: "empty",
    name: "Empty Profile",
    description: "New user with no profile data",
    props: { user: null, isLoading: false }
  },
  {
    id: "loading", 
    name: "Loading",
    description: "Fetching user profile data",
    props: { user: null, isLoading: true }
  },
  {
    id: "filled",
    name: "Complete Profile", 
    description: "User with full profile information",
    props: { 
      user: { 
        name: "Alex Chen", 
        email: "alex@example.com", 
        avatar: "/avatars/alex.jpg",
        bio: "Product designer passionate about user experience"
      }, 
      isLoading: false 
    }
  },
  {
    id: "error",
    name: "Error State",
    description: "Failed to load profile data", 
    props: { user: null, error: "Failed to load profile", isLoading: false }
  }
]
```

## Output Format
After analysis, provide:
1. **Summary**: Brief overview of the component and its functionality
2. **Identified States**: List of states found with explanations
3. **State Definitions**: Complete PrototypeState objects ready for implementation
4. **Implementation Notes**: Any special considerations or recommendations
5. **Component Implementation**: How to update the prototype to use these states

## Component Implementation Guide

After generating state definitions, also provide guidance on updating the prototype component to support state override:

### Required Component Changes

1. **Update Component Interface**:
```typescript
interface YourPrototypeProps {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function YourPrototype({ viewport, activeState, stateProps }: YourPrototypeProps) {
```

2. **Add State Override Hooks**:
```typescript
import { useState, useEffect } from 'react';

// For each controllable state variable, add useEffect:
useEffect(() => {
  if (stateProps?.targetState !== undefined) {
    setInternalState(stateProps.targetState);
  }
}, [stateProps?.targetState]);
```

3. **Add State Guards** (prevent internal changes when controlled):
```typescript
const handleStateChange = (newState) => {
  // Don't allow changes if controlled by state props
  if (stateProps?.targetState !== undefined) return;
  
  setInternalState(newState);
};
```

### Common Implementation Patterns

**Form States** (empty, filled, submitting, success):
- Override `formData`, `isSubmitting`, `isSubmitted` 
- Guard form input changes and submission handlers

**View States** (queue, response, settings):
- Override `currentView`, `selectedItem`
- Guard navigation functions

**Loading States** (loading, generating, processing):
- Override `isLoading`, `isGenerating`
- Guard async operations

**Data States** (empty, partial, complete):
- Override initial data props
- Guard data mutation functions

### State Props Mapping Example

If you generate these states:
```typescript
states: [
  {
    id: "loading",
    name: "Loading State", 
    description: "Show loading spinner",
    props: { isLoading: true, data: null }
  }
]
```

The component should handle:
```typescript
useEffect(() => {
  if (stateProps?.isLoading !== undefined) {
    setIsLoading(stateProps.isLoading);
  }
}, [stateProps?.isLoading]);

useEffect(() => {
  if (stateProps?.data !== undefined) {
    setData(stateProps.data);
  }
}, [stateProps?.data]);
```

### Implementation Priority

1. **High Impact States**: Visual states that dramatically change appearance
2. **User Flow States**: States that represent different user journey steps  
3. **Edge Case States**: Error, empty, loading states for comprehensive testing
4. **Interactive States**: States triggered by user actions or animations

Provide specific implementation guidance based on the analyzed component's architecture and state management patterns.

## Error Handling
- If prototype file doesn't exist, suggest checking the concept ID and version
- If component is too complex for automated analysis, provide general state suggestions
- If no obvious states are found, suggest basic empty/filled/loading states

Start by understanding which prototype to analyze, then examine the component code to identify meaningful UI states that would help designers test different scenarios.