# Create New Design Concept

You are helping a product designer create a new design concept in their Design Studio workspace.

## Current Project Context
This is a Next.js 15 design studio with:
- shadcn/ui components for clean, modern UI
- Tailwind CSS for styling
- TypeScript for type safety
- Auto-checkpointing system for version history
- Simplified routing at `/prototype/[concept]`
- Current.tsx workflow with automatic checkpoint creation

## Your Task
The user wants to create a new design concept with the following idea: $ARGUMENTS

## Process
1. **Generate a concept ID**: Create a kebab-case ID from their idea (e.g., "dashboard-analytics" or "mobile-onboarding")

2. **Create the checkpoint-based file structure**:
   - `/prototypes/[concept-id]/current.tsx` - Main React component (always the latest working version)
   - `/prototypes/[concept-id]/checkpoints/` - Directory for automatic checkpoint history
   - `/prototypes/[concept-id]/concept.md` - Overall concept documentation
   - `/prototypes/[concept-id]/metadata.ts` - Prototype configuration and metadata
   - `/prototypes/[concept-id]/components/` - Directory for prototype-specific components
   - `/public/thumbnails/[concept-id].svg` - Simple SVG thumbnail

3. **Build the prototype**: Create a functional React component in `current.tsx` that demonstrates their idea using:
   - shadcn/ui components (Button, Card, Input, Select, Badge, etc.)
   - Tailwind CSS classes
   - Responsive design principles
   - Modern interactions and animations
   - Create prototype-specific components in the `/prototypes/[concept-id]/components/` directory when needed

4. **Set up metadata**: Create metadata.ts with:
   - Clear title and description
   - Relevant tags
   - Viewport configuration (responsive vs fixed-size)
   - Created date stamp (use ISO format: "2025-01-27T14:00:00Z")

5. **Create design documentation**:
   - Write the overall concept vision in concept.md
   - Keep documentation focused on the core concept and user goals

6. **Create initial checkpoint**: The system will automatically create the first checkpoint when a job starts, preserving the initial state

## Design Guidelines
- Use Linear/Figma/Airbnb inspired minimal aesthetic
- Neutral color palette with subtle shadows
- Clean typography (Inter font)
- Smooth hover states and transitions
- Professional, modern SaaS feel

## File Structure Created
```
[concept-id]/
├── current.tsx              # Latest working version (work here)
├── checkpoints/             # Auto-preserved history (managed by system)
├── concept.md              # Concept description and goals
├── metadata.ts             # Configuration and metadata
└── components/             # Prototype-specific components
```

## Component Template
Use this structure for `current.tsx`:

```typescript
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface [ConceptName]Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function [ConceptName]Prototype({ 
  viewport = 'desktop',
  activeState,
  stateProps 
}: [ConceptName]Props) {
  const isMobile = viewport === 'mobile';

  return (
    <div className={`w-full ${isMobile ? 'px-4 py-6' : 'max-w-4xl mx-auto px-6'}`}>
      {/* Your prototype implementation */}
      <Card className="border-neutral-200 shadow-sm">
        <CardHeader>
          <CardTitle>Your Concept Title</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Prototype content */}
        </CardContent>
      </Card>
    </div>
  );
}
```

## Metadata Template
Create `metadata.ts` with this structure:

```typescript
import { PrototypeMetadata } from '@/lib/types';

const metadata: PrototypeMetadata = {
  title: "Descriptive Prototype Name",
  description: "Brief description of what this prototype demonstrates",
  tags: ["relevant", "tags", "here"],
  viewport: {
    responsive: true,           // Enable viewport controls
    targetPlatform: 'web'       // web | mobile | desktop | tablet
  },
  created: "2025-01-27T14:00:00Z"
};

export default metadata;
```

## Concept Documentation Template
Create `concept.md` with this structure:

```markdown
# [Concept Name]

## Purpose
Brief description of what this prototype demonstrates and its intended use case.

## Key Features
- Feature 1: Description
- Feature 2: Description
- Feature 3: Description

## User Goals
- Goal 1: What users want to accomplish
- Goal 2: Secondary objectives
- Goal 3: Success criteria

## Design Principles
- Principle 1: Core design approach
- Principle 2: Key interaction patterns
- Principle 3: Visual design decisions
```

## Checkpoint System Integration
After creating the initial concept:
- The system automatically creates checkpoints when jobs start
- Users work directly on `current.tsx` - no manual versioning needed
- Checkpoint history is preserved automatically in `/checkpoints/`
- Users can focus on iterating without worrying about version management

## Next Steps
After creating the initial structure, ask the user:
1. What specific functionality or interactions they want to add
2. What user scenarios they want to test
3. What responsive behavior is needed
4. What states or variations should be considered

## Error Handling
- If concept ID conflicts with existing concept, suggest alternatives
- If description is unclear, ask for clarification about the core functionality
- Provide helpful suggestions for improving the initial implementation

## Example Usage
- `/prototype "Dashboard with real-time analytics and charts"`
- `/prototype "Mobile onboarding flow for a fitness app"`
- `/prototype "E-commerce product page with reviews and variants"`

Start by understanding their idea, then build a complete, functional prototype that demonstrates the core concept using the checkpoint-based workflow.