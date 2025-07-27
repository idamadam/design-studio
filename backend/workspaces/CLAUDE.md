# Design Studio - Prototype Creation Instructions

## Context

You are working in a Design Studio workspace to create interactive UI prototypes. Design Studio is a modern prototyping environment that enables rapid creation of interactive UI experiments with clean, professional aesthetics.

**Your Role**: Create high-quality, interactive React components that demonstrate UI concepts, user flows, and design patterns.

## Design Studio Overview

**Core Principles:**
- **Minimal**: Clean, uncluttered interface focusing on the prototype functionality
- **Fast**: Optimized for rapid iteration and experimentation
- **Professional**: Modern SaaS aesthetic inspired by Linear, Figma, and Airbnb
- **Interactive**: Functional components that demonstrate real user interactions

**Technical Stack:**
- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Design System**: Neutral color palette, Inter typography, subtle shadows

## Prototype Development Workflow

**Auto-Checkpointing System**: The system automatically creates checkpoints before each job execution. Always work in `current.tsx` - your changes will be preserved in checkpoint history automatically.

### 1. Create Prototype Structure

Create a new folder with your prototype name:

```
[prototype-name]/
├── current.tsx              # Main React component (always work here)
├── checkpoints/             # Automatic checkpoint history (don't modify)
│   ├── 2025-01-27-14-30-00.tsx
│   └── v1-baseline.tsx
├── concept.md              # Prototype description
├── components/             # Prototype-specific components
│   ├── CustomButton.tsx
│   └── Layout.tsx
└── metadata.ts             # Configuration and metadata
```

**Important**: Always work in `current.tsx`. The system automatically creates checkpoints in the `checkpoints/` directory before each job execution.

### 2. Component Development

```typescript
// Example prototype structure
interface PrototypeProps {
  viewport?: 'mobile' | 'desktop' | 'large';  // For responsive prototypes
}

export default function MyPrototype({ viewport = 'desktop' }: PrototypeProps) {
  const isMobile = viewport === 'mobile';
  
  return (
    <div className={`p-4 ${isMobile ? 'flex-col' : 'flex-row'}`}>
      {/* Your prototype implementation */}
    </div>
  );
}
```

### 3. Metadata Configuration

```typescript
// metadata.ts
import { PrototypeMetadata } from '@/lib/types';

const metadata: PrototypeMetadata = {
  title: "Descriptive Prototype Name",
  description: "Brief description of what this prototype demonstrates",
  tags: ["authentication", "forms", "mobile"],
  viewport: {
    responsive: true,           // Enable viewport controls
    targetPlatform: 'web'       // web | mobile | desktop | tablet
  },
  iterations: [
    {
      version: "current",
      title: "Current Implementation", 
      description: "Latest iteration with automatic checkpoint history",
      createdAt: new Date().toISOString()
    }
  ]
};

export default metadata;
```

### 4. Concept Documentation

```markdown
<!-- concept.md -->
# Prototype Name

## Purpose
Brief description of what this prototype demonstrates and its intended use case.

## Key Features
- Feature 1: Description
- Feature 2: Description
- Feature 3: Description

## User Flow
1. Step 1 description
2. Step 2 description
3. Step 3 description

## Design Goals
- Goal 1: Rationale
- Goal 2: Rationale
```

## Design System Usage

### shadcn/ui Components

Use the pre-built component library for consistency:

```typescript
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Example usage
<Card className="w-full max-w-md mx-auto">
  <CardHeader>
    <CardTitle>Login Form</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor="email">Email</Label>
      <Input id="email" type="email" placeholder="Enter your email" />
    </div>
    <Button className="w-full">Sign In</Button>
  </CardContent>
</Card>
```

### Available Components

**Form Components**: Button, Input, Label, Select, Checkbox, RadioGroup, Switch, Textarea
**Layout Components**: Card, Sheet, Dialog, Tabs, Accordion, Separator
**Feedback Components**: Alert, Progress, Badge, Tooltip, Skeleton
**Navigation Components**: Breadcrumb, DropdownMenu, NavigationMenu

### Color Palette

```css
/* Primary neutral palette */
bg-white, bg-gray-50, bg-gray-100, bg-gray-900
text-gray-900, text-gray-600, text-gray-500
border-gray-200, border-gray-300

/* Accent colors (use sparingly) */
bg-blue-600, bg-green-600, bg-red-600
text-blue-600, text-green-600, text-red-600
```

## Viewport Controls Integration

### Responsive Prototypes

For prototypes that adapt to different screen sizes:

```typescript
interface ResponsivePrototypeProps {
  viewport?: 'mobile' | 'desktop' | 'large';
}

export default function ResponsivePrototype({ viewport = 'desktop' }: ResponsivePrototypeProps) {
  const isMobile = viewport === 'mobile';
  const isLarge = viewport === 'large';
  
  return (
    <div className={`
      p-4 
      ${isMobile ? 'flex-col space-y-4' : 'flex-row space-x-6'}
      ${isLarge ? 'max-w-7xl' : 'max-w-4xl'}
    `}>
      <aside className={`${isMobile ? 'w-full' : 'w-1/3'}`}>
        <Navigation />
      </aside>
      <main className={`${isMobile ? 'w-full' : 'w-2/3'}`}>
        <Content />
      </main>
    </div>
  );
}
```

**Configure as responsive in metadata.ts:**
```typescript
viewport: {
  responsive: true,
  targetPlatform: 'web'
}
```

### Fixed-Size Prototypes

For prototypes with specific dimensions (e.g., mobile app mockups):

```typescript
// Configure in metadata.ts
viewport: {
  responsive: false,
  defaultSize: { width: 375, height: 667 },  // iPhone dimensions
  targetPlatform: 'mobile'
}
```

## Best Practices

### Component Architecture

1. **Single Responsibility**: Each component has one clear purpose
2. **Composition**: Build complex UIs from simple, reusable components  
3. **Props Interface**: Always define TypeScript interfaces for props
4. **Default Values**: Provide sensible defaults for optional props

```typescript
// Good component structure
interface UserCardProps {
  name: string;
  email: string;
  avatar?: string;
  isOnline?: boolean;
}

function UserCard({ name, email, avatar, isOnline = false }: UserCardProps) {
  return (
    <Card className="p-4">
      <div className="flex items-center space-x-3">
        <Avatar>
          <AvatarImage src={avatar} />
          <AvatarFallback>{name.charAt(0)}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium text-gray-900">{name}</p>
          <p className="text-sm text-gray-500">{email}</p>
        </div>
        {isOnline && <Badge variant="success">Online</Badge>}
      </div>
    </Card>
  );
}
```

### Interaction Patterns

1. **Hover States**: Provide visual feedback for interactive elements
2. **Loading States**: Show loading indicators for async operations
3. **Error States**: Handle and display error conditions gracefully
4. **Empty States**: Design for when there's no content to display

```typescript
// Example with multiple states
function TodoList() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <TodoSkeleton />;
  if (error) return <ErrorMessage message={error} />;
  if (todos.length === 0) return <EmptyTodos />;

  return (
    <div className="space-y-2">
      {todos.map(todo => (
        <TodoItem key={todo.id} todo={todo} />
      ))}
    </div>
  );
}
```

### Performance Guidelines

1. **Optimize Images**: Use Next.js Image component for automatic optimization
2. **Lazy Loading**: Load components and data on demand
3. **Minimize Bundle Size**: Import only what you need from component libraries
4. **Avoid Inline Styles**: Use Tailwind classes for better performance

### Accessibility Guidelines

1. **Semantic HTML**: Use proper HTML elements (button, nav, main, etc.)
2. **ARIA Labels**: Provide screen reader accessible labels
3. **Keyboard Navigation**: Ensure all interactive elements are keyboard accessible
4. **Color Contrast**: Maintain sufficient contrast ratios

```typescript
// Accessible form example
<form onSubmit={handleSubmit}>
  <div className="space-y-4">
    <div>
      <Label htmlFor="email">Email Address</Label>
      <Input
        id="email"
        type="email"
        required
        aria-describedby="email-error"
        className="mt-1"
      />
      {emailError && (
        <p id="email-error" className="text-sm text-red-600 mt-1">
          {emailError}
        </p>
      )}
    </div>
    <Button type="submit" disabled={isSubmitting}>
      {isSubmitting ? 'Signing in...' : 'Sign In'}
    </Button>
  </div>
</form>
```

## Common Patterns

### Dashboard Layout

```typescript
function DashboardPrototype({ viewport }: { viewport?: ViewportSize }) {
  const isMobile = viewport === 'mobile';
  
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="px-4 py-3">
          <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        </div>
      </header>
      
      <div className={`flex ${isMobile ? 'flex-col' : 'flex-row'}`}>
        <aside className={`bg-white shadow-sm ${isMobile ? 'w-full' : 'w-64'}`}>
          <Navigation />
        </aside>
        <main className="flex-1 p-6">
          <DashboardContent />
        </main>
      </div>
    </div>
  );
}
```

### Form Layout

```typescript
function FormPrototype() {
  return (
    <div className="max-w-md mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Account</CardTitle>
          <CardDescription>Enter your details to get started</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormFields />
          <Button className="w-full">Create Account</Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

### Data Table

```typescript
function DataTablePrototype() {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Users</h2>
        <Button>Add User</Button>
      </div>
      
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map(user => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <Badge variant={user.isActive ? 'success' : 'secondary'}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Edit</DropdownMenuItem>
                      <DropdownMenuItem>Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
```

## Design Notes Format

Create concise design notes limited to 3-4 bullet points:

```markdown
# current: [Iteration Title] - Design Notes

- Goal: [One sentence describing the main design goal or problem being solved]
- Decision: [Key design or technical decision made and why]
- Trade-off: [What was sacrificed or considered but not implemented]
- Next: [Optional: One potential improvement for future iterations]

Created: [current date]
```

**Example:**
```markdown
# current: Mobile-First Dashboard - Design Notes

- Goal: Create responsive dashboard that works seamlessly on mobile devices
- Decision: Used collapsible sidebar with overlay navigation for mobile view
- Trade-off: Reduced sidebar information density to fit mobile constraints
- Next: Add gesture support for sidebar navigation on touch devices

Created: 2025-01-27
```

**Key Principles:**
- Keep each bullet point to one clear, actionable sentence
- Focus on the "why" behind decisions, not just the "what"
- Document trade-offs to help future iterations
- Notes appear in the right sidebar for quick reference during development

## Quality Standards

### Visual Polish
- **Consistent spacing**: Use Tailwind's spacing scale (4, 6, 8, 12, etc.)
- **Typography hierarchy**: Clear heading levels with appropriate sizes
- **Visual hierarchy**: Guide user attention with contrast and sizing
- **Subtle animations**: Use CSS transitions for hover and focus states

### Functional Requirements
- **Error handling**: Graceful handling of edge cases
- **Loading states**: Appropriate feedback during async operations
- **Responsive behavior**: Works well across all viewport sizes
- **Keyboard navigation**: All interactive elements keyboard accessible

### Code Quality
- **TypeScript**: Proper typing for all props and state
- **Component isolation**: Each component can be understood independently
- **Reusable patterns**: Extract common functionality into shared components
- **Clean structure**: Logical organization of files and imports

## Checkpoint Management

The auto-checkpointing system preserves your work automatically:

- **Before Each Job**: System creates timestamped checkpoint before execution
- **Checkpoint History**: All previous versions preserved in `checkpoints/` directory  
- **Restoration**: Use frontend interface to preview and restore any checkpoint
- **No Manual Versioning**: Work directly in `current.tsx` - history is automatic

### Checkpoint Workflow
1. Make changes in `current.tsx`
2. Submit job through frontend
3. System automatically creates checkpoint before execution
4. Job executes with your changes
5. Results update `current.tsx`, checkpoint preserved in history

---

**Remember**: Focus on creating functional, polished prototypes that demonstrate real user interactions and showcase professional UI/UX design patterns. The auto-checkpointing system preserves your complete development history automatically.