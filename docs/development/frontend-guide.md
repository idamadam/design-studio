# Frontend Development Guide

The Design Studio frontend is a Next.js 15 application that provides a clean, modern interface for prototype creation, management, and real-time collaboration with Claude-powered code generation.

**Related**: [Getting Started](../getting-started.md), [Backend Guide](backend-guide.md), [Architecture Overview](../architecture/overview.md)

## Architecture Overview

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Browser       │    │   Next.js       │    │   Backend       │
│   React UI      │◄──►│   App Router    │◄──►│   API + WS      │
│   WebSocket     │    │   Components    │    │   Job System    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   File System   │    │   API Cache     │    │   Database      │
│   Prototypes    │    │   5min TTL      │    │   Metadata      │
│   Components    │    │   Hot Reload    │    │   Jobs          │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Hybrid Data Architecture

Design Studio uses a hybrid approach for optimal developer experience:

- **Database**: Stores prototype metadata (title, description, tags, viewport, states)
- **File System**: Stores React component code in `/ui/prototypes/` for live reload
- **API Cache**: 5-minute cache layer for performance with instant invalidation
- **Real-time Updates**: WebSocket integration for job progress and collaboration

## Quick Start

### Prerequisites
- Node.js 18+
- Backend server running on port 3001
- Basic React/Next.js knowledge

### Setup
```bash
cd ui
npm install
npm run dev        # Starts dev server on port 3000
```

### Verify Setup
1. Visit `http://localhost:3000` - should show prototype gallery
2. Create a prototype - should connect to backend and show real-time progress
3. View existing prototype - should load with viewport controls

## Project Structure

```
ui/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── page.tsx                  # Homepage - prototype gallery
│   │   ├── prototype/[concept]/[version]/
│   │   │   ├── page.tsx              # Prototype viewer
│   │   │   └── components/           # Viewer-specific components
│   │   └── api/                      # Frontend API routes (proxy to backend)
│   ├── components/                   # Shared React components
│   │   ├── PrototypeGallery.tsx     # Main gallery interface
│   │   ├── PrototypeCard.tsx        # Gallery card component
│   │   ├── Toolbar.tsx              # Top navigation
│   │   ├── ViewportControls.tsx     # Responsive testing controls
│   │   └── ui/                      # shadcn/ui components
│   ├── lib/
│   │   ├── prototypes.ts            # Prototype registry (API-based)
│   │   ├── api-client.ts            # Type-safe backend API client
│   │   ├── types.ts                 # Frontend type definitions
│   │   └── utils.ts                 # Utility functions
│   ├── hooks/                       # Custom React hooks
│   │   ├── useViewportAware.ts      # Viewport-based responsive logic
│   │   ├── useJobs.ts               # Job management hooks
│   │   └── useStatesManager.ts      # Prototype state management
│   └── contexts/
│       └── JobContext.tsx           # Real-time job state management
├── prototypes/                      # Prototype component files
│   ├── [concept-name]/
│   │   ├── current.tsx              # Latest version (future: auto-checkpointing)
│   │   ├── v1.tsx, v2.tsx, v3.tsx   # Current: manual versions
│   │   ├── components/              # Prototype-specific components
│   │   ├── concept.md               # Concept description
│   │   └── metadata.ts              # Prototype metadata
│   └── [other-prototypes]/
├── public/
│   └── thumbnails/                  # Prototype preview images
└── package.json
```

## Core Components

### PrototypeGallery (`src/components/PrototypeGallery.tsx`)

Main interface displaying all prototypes in a responsive grid:

```typescript
interface PrototypeGalleryProps {
  prototypes: PrototypeWithIterations[];
  onCreateNew: () => void;
}

// Features:
// - Real-time prototype updates via API
// - Search and filtering
// - Responsive grid layout
// - Create new prototype interface
```

### PrototypeCard (`src/components/PrototypeCard.tsx`)

Individual prototype display with metadata and navigation:

```typescript
interface PrototypeCardProps {
  prototype: PrototypeWithIterations;
  onClick: (prototype: PrototypeWithIterations) => void;
}

// Features:
// - Thumbnail display
// - Metadata badges (tags, platform, responsive)
// - Iteration count and latest update
// - Navigation to prototype viewer
```

### ViewportControls (`src/components/ViewportControls.tsx`)

Responsive design testing interface:

```typescript
interface ViewportControlsProps {
  currentViewport: ViewportSize;
  onViewportChange: (viewport: ViewportSize) => void;
  responsive: boolean;
}

// Viewport options:
// - Mobile: 375px width
// - Desktop: 1024px width  
// - Large: 2560px width
```

### PrototypeFrame

Applies viewport constraints and handles responsive behavior:

```typescript
interface PrototypeFrameProps {
  viewport: ViewportSize;
  responsive: boolean;
  children: React.ReactNode;
}

// Features:
// - Viewport dimension application
// - Responsive vs fixed-size handling
// - Smooth transitions between viewports
```

## Prototype Development

### Creating New Prototypes

1. **Via UI**: Use the gallery interface to create prototypes
2. **Manually**: Create new folder in `/prototypes/` directory

#### File Structure for New Prototypes

```
prototypes/my-new-prototype/
├── concept.md              # Prototype description
├── metadata.ts             # Configuration and metadata
├── v1.tsx                  # React component (current versioning)
├── v1.notes.md            # Design notes for this version
├── components/             # Prototype-specific components
│   ├── CustomButton.tsx
│   └── Layout.tsx
└── (future: current.tsx)   # Auto-checkpointing target
```

#### Metadata Configuration

```typescript
// metadata.ts
import { PrototypeMetadata } from '@/lib/types';

const metadata: PrototypeMetadata = {
  title: "My New Prototype",
  description: "Brief description of the prototype purpose",
  tags: ["forms", "authentication", "mobile"],
  viewport: {
    responsive: true,           // Enable viewport controls
    targetPlatform: 'web'       // web | mobile | desktop | tablet
  },
  iterations: [
    {
      version: "v1",
      title: "Initial Implementation",
      description: "Basic form layout with validation",
      createdAt: "2025-01-27T14:00:00Z"
    }
  ]
};

export default metadata;
```

### Component Development

#### Viewport-Aware Components

For responsive prototypes, use viewport props instead of CSS media queries:

```typescript
interface MyPrototypeProps {
  viewport?: ViewportSize;  // Passed by PrototypeFrame
}

export default function MyPrototype({ viewport = 'desktop' }: MyPrototypeProps) {
  const isMobile = viewport === 'mobile';
  
  return (
    <div className={`p-4 ${isMobile ? 'flex-col' : 'flex-row'}`}>
      {isMobile ? <MobileLayout /> : <DesktopLayout />}
    </div>
  );
}
```

#### Using Viewport Hooks

```typescript
import { useViewportAware } from '@/hooks/useViewportAware';

export default function MyPrototype({ viewport }: { viewport?: ViewportSize }) {
  const { isMobile, isDesktop, viewportWidth } = useViewportAware(viewport);
  
  // Helper for responsive classes
  const containerClasses = useViewportClasses(viewport, {
    mobile: 'p-4 flex-col',
    desktop: 'p-8 flex-row gap-6',
    large: 'p-12 flex-row gap-8'
  });
  
  return <div className={containerClasses}>...</div>;
}
```

### Design Notes System

Simple, concise design notes limited to 3-4 bullet points:

```markdown
# v2: Mobile Responsive Form - Design Notes

- Goal: Improve form usability on mobile devices (375px viewport)
- Decision: Used CSS Grid instead of Flexbox for better responsive control
- Trade-off: Simplified visual hierarchy to fit mobile constraints
- Next: Add touch-friendly input validation feedback

Created: 2025-01-20
```

**Key Principles:**
- One clear, actionable sentence per bullet point
- Focus on "why" behind decisions, not just "what"
- Document trade-offs for future reference
- Notes appear in right sidebar for quick reference

## API Integration

### Type-Safe API Client

```typescript
// src/lib/api-client.ts
import { CreateJobRequest, DatabaseJob } from './types';

class APIClient {
  async createJob(request: CreateJobRequest): Promise<{ jobId: string }> {
    // Type-safe job creation with runtime validation
  }
  
  async getJob(jobId: string): Promise<DatabaseJob | null> {
    // Fetch job with full type safety
  }
  
  async getPrototypes(): Promise<PrototypeWithIterations[]> {
    // Cached prototype listing with 5-minute TTL
  }
}
```

### Real-Time Job Updates

```typescript
// Using JobContext for real-time updates
import { useJob } from '@/contexts/JobContext';

function CreatePrototypeInterface() {
  const { createJob, activeJobs } = useJob();
  
  const handleCreate = async (idea: string) => {
    const jobId = await createJob({
      type: 'prototype-create',
      params: { idea }
    });
    
    // JobContext handles real-time progress via WebSocket
  };
  
  return (
    <div>
      {activeJobs.map(job => (
        <JobProgressIndicator key={job.id} job={job} />
      ))}
    </div>
  );
}
```

### Caching Strategy

```typescript
// 5-minute cache with instant invalidation
const prototypes = await getPrototypes(); // Cached
await createNewPrototype(data);           // Invalidates cache
const updated = await getPrototypes();    // Fresh data
```

## Styling & Design System

### Tailwind CSS + shadcn/ui

Design Studio uses Tailwind CSS v4 with shadcn/ui components:

```typescript
// Example component with design system
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

function PrototypeCard() {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <h3 className="text-lg font-semibold text-gray-900">
          {prototype.title}
        </h3>
      </CardHeader>
      <CardContent>
        <Button variant="outline" size="sm">
          View Prototype
        </Button>
      </CardContent>
    </Card>
  );
}
```

### Design Principles

- **Minimal**: Clean, uncluttered interface focusing on prototypes
- **Fast**: Optimized for rapid iteration and LLM code generation  
- **Professional**: Modern SaaS aesthetic (Linear, Figma, Airbnb inspired)
- **Neutral Palette**: Inter typography, subtle shadows, consistent spacing

### Component Library

All UI components from shadcn/ui available in `src/components/ui/`:
- Forms: Input, Button, Select, Checkbox, Radio
- Layout: Card, Sheet, Dialog, Tabs, Accordion
- Feedback: Alert, Progress, Badge, Tooltip
- Navigation: Breadcrumb, Menu, Pagination

## State Management

### Job State (Real-time)

```typescript
// JobContext provides real-time job updates
const JobContext = createContext<{
  activeJobs: DatabaseJob[];
  createJob: (request: CreateJobRequest) => Promise<string>;
  stopJob: (jobId: string) => Promise<void>;
  subscribeToJob: (jobId: string, callback: (job: DatabaseJob) => void) => void;
}>();
```

### Prototype State (API-driven)

```typescript
// Prototype data managed via API with caching
import { usePrototypes } from '@/hooks/usePrototypes';

function Gallery() {
  const { prototypes, loading, error, refresh } = usePrototypes();
  
  if (loading) return <PrototypeSkeleton />;
  if (error) return <ErrorBoundary error={error} />;
  
  return (
    <PrototypeGallery 
      prototypes={prototypes}
      onRefresh={refresh}
    />
  );
}
```

### Viewport State (Local)

```typescript
// Viewport preferences persisted across sessions
import { useViewportPersistence } from '@/hooks/useViewportPersistence';

function PrototypeViewer() {
  const [viewport, setViewport] = useViewportPersistence('desktop');
  
  return (
    <div>
      <ViewportControls
        currentViewport={viewport}
        onViewportChange={setViewport}
      />
      <PrototypeFrame viewport={viewport}>
        <DynamicPrototype viewport={viewport} />
      </PrototypeFrame>
    </div>
  );
}
```

## Testing

### Component Testing

```typescript
// Example component test
import { render, screen } from '@testing-library/react';
import PrototypeCard from '../PrototypeCard';

describe('PrototypeCard', () => {
  const mockPrototype = {
    id: 'test-prototype',
    title: 'Test Prototype',
    description: 'Test description',
    // ... other required fields
  };

  it('renders prototype information', () => {
    render(<PrototypeCard prototype={mockPrototype} onClick={jest.fn()} />);
    
    expect(screen.getByText('Test Prototype')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
  });
});
```

### Integration Testing

```typescript
// API integration testing
import { APIClient } from '../api-client';

describe('API Client', () => {
  it('creates job with type safety', async () => {
    const client = new APIClient();
    
    const response = await client.createJob({
      type: 'prototype-create',
      params: { idea: 'Test prototype' }
    });
    
    expect(response.jobId).toBeDefined();
  });
});
```

### Visual Testing

```bash
# Storybook for component development
npm run storybook

# Visual regression testing (future)
npm run visual-test
```

## Performance

### Next.js Optimizations

- **App Router**: Faster navigation with nested layouts
- **Dynamic Imports**: Prototype components loaded on-demand
- **Image Optimization**: Automatic thumbnail optimization
- **Caching**: 5-minute API cache with instant invalidation

### Bundle Analysis

```bash
# Analyze bundle size
npm run analyze

# Check for large dependencies
npm run bundle-analyzer
```

### Performance Monitoring

```typescript
// Performance metrics collection
import { performance } from 'perf_hooks';

const startTime = performance.now();
await loadPrototype(id);
const loadTime = performance.now() - startTime;

// Target: <200ms prototype load time
```

## Deployment

### Development Build

```bash
npm run dev     # Development with hot reload
npm run build   # Production build
npm run start   # Production server
```

### Production Deployment

```bash
# Static export (if needed)
npm run build
npm run export

# Docker deployment
docker build -t design-studio-ui .
docker run -p 3000:3000 design-studio-ui
```

### Environment Variables

```bash
# .env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001

# Production
NEXT_PUBLIC_API_URL=https://api.designstudio.com
NEXT_PUBLIC_WS_URL=wss://api.designstudio.com
```

## Troubleshooting

### Common Issues

**Prototype Not Loading**
```bash
# Check file exists
ls prototypes/my-prototype/v1.tsx

# Check component exports
grep "export default" prototypes/my-prototype/v1.tsx
```

**API Connection Issues**
```bash
# Verify backend is running
curl http://localhost:3001/api/jobs

# Check WebSocket connection
wscat -c ws://localhost:3001
```

**Viewport Controls Not Working**
```typescript
// Ensure prototype accepts viewport prop
interface MyPrototypeProps {
  viewport?: ViewportSize;  // Required for viewport controls
}
```

**Hot Reload Issues**
```bash
# Clear Next.js cache
rm -rf .next
npm run dev

# Check file watcher limits (Linux)
echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf
```

### Debug Mode

```bash
# Enable Next.js debug mode
DEBUG=* npm run dev

# Component debug
NEXT_DEBUG=1 npm run dev
```

## Contributing

### Code Style

- **TypeScript**: Strict mode, proper typing
- **ESLint**: Next.js recommended + custom rules
- **Prettier**: Consistent formatting
- **Components**: Functional components with TypeScript

### Component Guidelines

1. **Props Interface**: Always define TypeScript interfaces
2. **Default Props**: Use default parameters
3. **Error Boundaries**: Wrap dynamic content
4. **Accessibility**: Include ARIA labels and semantic HTML
5. **Performance**: Use React.memo for expensive components

### Pull Request Process

1. **Component Tests**: Add tests for new components
2. **Type Safety**: Ensure proper TypeScript usage
3. **Design System**: Use existing shadcn/ui components
4. **Documentation**: Update component docs
5. **Performance**: Check bundle size impact

---

**Related Documentation**:
- [Backend Development Guide](backend-guide.md)
- [Getting Started Guide](../getting-started.md)
- [Architecture Overview](../architecture/overview.md)
- [Current Priorities](../roadmap/current-priorities.md)