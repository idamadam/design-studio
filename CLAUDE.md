# Design Studio

## Project Overview

Design Studio is a modern prototyping environment built for product designers to create, organize, and iterate on interactive UI experiments. This tool enables rapid prototyping with LLM-assisted code generation, making it easy to explore design concepts and user interactions.

## Core Features

- **Prototype Gallery**: Clean homepage showcasing all prototype experiments in a grid layout
- **Dynamic Routing**: Each prototype lives at `/prototype/[id]` for easy navigation and sharing
- **LLM-Ready Structure**: Organized folder structure optimized for AI-assisted code generation
- **Modern Design System**: Inspired by Linear, Figma, and Airbnb's minimal aesthetic
- **Top Toolbar Navigation**: Clean SaaS-style navigation for prototype switching

## Technical Stack

- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Language**: TypeScript
- **Design System**: Neutral color palette, Inter typography, subtle shadows

## Project Structure

The project is organized into two main areas:

```
design-studio/
├── ui/                             # Frontend React/Next.js application
│   ├── src/app/
│   │   ├── page.tsx                # Homepage with prototype gallery
│   │   ├── prototype/[concept]/[version]/page.tsx  # Dynamic prototype viewer
│   │   └── api/                    # Frontend API routes
│   ├── src/components/
│   │   ├── Toolbar.tsx             # Top navigation
│   │   ├── PrototypeCard.tsx       # Gallery cards
│   │   └── ui/                     # shadcn components
│   ├── src/lib/
│   │   ├── prototypes.ts           # Prototype registry
│   │   └── notes.ts                # Design notes utilities
│   ├── prototypes/
│   │   ├── [concept-name]/         # Prototype concepts
│   │   │   ├── concept.md          # Concept description
│   │   │   ├── v1.tsx              # Version iterations
│   │   │   ├── v1.notes.md         # Design notes per version
│   │   │   └── components/         # Prototype-specific components
│   │   └── [future-experiments]/   # LLM-generated prototypes
│   ├── public/thumbnails/          # Prototype preview images
│   ├── package.json
│   └── next.config.ts
└── backend/                        # (Planned) Backend API server
    ├── api/                        # RESTful API endpoints
    ├── services/                   # Claude integration services
    ├── jobs/                       # Job management system
    ├── storage/                    # Prototype persistence
    └── package.json
```

## Getting Started

### Frontend (UI)

1. Navigate to the `ui/` directory: `cd ui`
2. Run `npm install` to install dependencies
3. Run `npm run dev` to start the development server
4. Visit `http://localhost:3000` to see the prototype gallery
5. Navigate to `/prototype/starter-form/v1` to see the example prototype

### Backend (Planned)

The backend will handle Claude API integration, prototype persistence, and job management for long-running agentic requests. When implemented:

1. Navigate to the `backend/` directory: `cd backend`
2. Install dependencies and start the API server
3. Configure Claude API credentials
4. The UI will connect to the backend for AI-powered prototype generation

#### Job Management

Since Claude requests can be agentic and run for longer periods, the backend includes basic job tracking:

- **Job States**: pending, running, completed, failed
- **Simple Queue**: Basic job processing for Claude API requests
- **Status Updates**: Check job progress via API endpoints

## Adding New Prototypes

1. Create a new folder in `ui/prototypes/` with your prototype name
2. Add your prototype React component as `v1.tsx` (or appropriate version)
3. Add concept description in `concept.md`
4. Create a `components/` folder for prototype-specific components
5. Register in `ui/src/lib/prototypes.ts` with ISO timestamps (e.g., "2025-07-19T14:00:00Z")
6. Add thumbnail to `ui/public/thumbnails/`
7. Create design notes file `[version].notes.md` following the simplified format

### Design Notes Format

Design notes should be concise and actionable, limited to 3-4 bullet points maximum. Use this structure:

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

**Key Principles:**
- Keep each bullet point to one clear, actionable sentence
- Focus on the "why" behind decisions, not just the "what"
- Document trade-offs to help future iterations
- Notes appear in the right sidebar above chat for quick reference

### Viewport Controls Integration

For prototypes that need to be responsive to viewport controls:

1. **Configure as responsive** in `ui/src/lib/prototypes.ts`:
   ```typescript
   viewport: {
     responsive: true,
     targetPlatform: 'web'
   }
   ```

2. **Add viewport prop to your prototype component**:
   ```typescript
   interface YourPrototypeProps {
     viewport?: 'mobile' | 'desktop' | 'large';
   }
   
   export default function YourPrototype({ viewport = 'desktop' }: YourPrototypeProps) {
     const isMobile = viewport === 'mobile';
     // Use viewport-based logic instead of CSS media queries
     return isMobile ? <MobileView /> : <DesktopView />;
   }
   ```

3. **IMPORTANT**: Use viewport prop logic instead of CSS media queries (like `md:hidden`) for responsive behavior within the prototype frame.

### Fixed-Size Prototypes

For prototypes with fixed dimensions:

```typescript
viewport: {
  responsive: false,
  defaultSize: { width: 400, height: 600 },
  targetPlatform: 'mobile'
}
```

## Design Principles

- **Minimal**: Clean, uncluttered interface focusing on the prototypes
- **Fast**: Optimized for rapid iteration and LLM code generation
- **Organized**: Clear structure for managing multiple experiments
- **Professional**: Modern SaaS aesthetic suitable for client presentations

## Usage with LLMs

This project is structured to work seamlessly with AI assistants for:
- Generating new prototype ideas
- Creating interactive components
- Exploring design patterns
- Rapid iteration on concepts

The consistent folder structure and naming conventions make it easy for LLMs to understand and extend the codebase.

## Viewport Controls System

The Design Studio includes a sophisticated viewport controls system for responsive design testing:

### Architecture

- **ViewportControls Component**: Provides mobile (375px), desktop (1024px), and large (2560px) viewport options
- **PrototypeFrame Component**: Applies viewport constraints to prototype containers
- **DynamicPrototype Component**: Passes viewport state to prototype components
- **useViewportPersistence Hook**: Persists viewport preferences across sessions

### Key Components

1. **ViewportControls** (`ui/src/components/ViewportControls.tsx`): Interactive controls with emoji buttons
2. **PrototypeFrame** (`ui/src/app/prototype/[concept]/[version]/components/PrototypeFrame.tsx`): Applies viewport dimensions
3. **DynamicPrototype** (`ui/src/app/prototype/[concept]/[version]/components/DynamicPrototype.tsx`): Passes viewport prop to prototypes

### Best Practices

- **Responsive Prototypes**: Use viewport prop instead of CSS media queries
- **Fixed Prototypes**: Use defaultSize for consistent dimensions
- **Mobile-First**: Consider mobile experience when designing responsive prototypes
- **Viewport Testing**: Test prototypes at all viewport sizes during development

### Viewport-Aware Hooks

Use the `useViewportAware` hook for easier viewport-based logic:

```typescript
import { useViewportAware } from '@/hooks/useViewportAware';

export default function YourPrototype({ viewport }: { viewport?: ViewportSize }) {
  const { isMobile, isDesktop, viewportWidth } = useViewportAware(viewport);
  
  return (
    <div className={`p-4 ${isMobile ? 'flex-col' : 'flex-row'}`}>
      {isMobile ? <MobileLayout /> : <DesktopLayout />}
    </div>
  );
}
```

For responsive classes:

```typescript
import { useViewportClasses } from '@/hooks/useViewportAware';

const containerClasses = useViewportClasses(viewport, {
  mobile: 'p-4 flex-col',
  desktop: 'p-8 flex-row gap-6',
  large: 'p-12 flex-row gap-8'
});
```