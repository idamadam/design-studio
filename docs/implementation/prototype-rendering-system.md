# Prototype Rendering System: Technical Implementation Guide

## Overview
The Design Studio prototype rendering system enables safe execution and display of AI-generated React components with full support for modern libraries including shadcn/ui, lucide-react icons, and Tailwind CSS.

## Architecture

### High-Level Flow
```
[Database] → [API Route] → [SWC Compilation] → [Runtime Resolution] → [Iframe Render]
     ↓              ↓              ↓                    ↓                 ↓
Prototype Code → TypeScript/JSX → CommonJS → Browser Modules → React App
```

### Core Components

#### 1. Main Rendering Engine
**File**: `/ui/src/app/api/prototype-preview/[id]/route.ts`

**Purpose**: Server-side compilation and HTML generation
- Fetches prototype code from database via `apiClient.getPrototype()`
- Compiles TypeScript/JSX to CommonJS using SWC
- Injects runtime module resolver
- Returns complete HTML page with dependencies

**Key Features**:
- Multi-file prototype support via `files_json` parsing
- Automatic main component detection from `export default`
- Error handling with detailed compilation feedback
- CORS headers for cross-origin iframe loading

#### 2. Icon Bundle Generation
**File**: `/ui/scripts/generate-lucide-icons.ts`

**Purpose**: Pre-compile all lucide-react icons into browser-compatible bundle
- Scans local `node_modules/lucide-react/dist/esm/icons/` directory
- Extracts SVG data from each icon source file using regex parsing
- Generates `/ui/public/lucide-icons-bundle.js` with icon data and factory functions
- Creates TypeScript declarations for IDE support

**Generated Output**:
- **1,611 successfully parsed icons** from 3,654 source files
- **786KB bundle** with complete SVG path data
- **Runtime factory** for dynamic icon component creation

#### 3. Frontend Component
**File**: `/ui/src/components/DatabasePrototype.tsx`

**Purpose**: React component that renders prototypes in iframe
- Fetches prototype data from backend API
- Creates iframe with preview URL (`/api/prototype-preview/[id]`)
- Handles loading states and error conditions
- Provides isolated execution environment

#### 4. CORS Configuration  
**File**: `/ui/next.config.ts`

**Purpose**: Enable cross-origin resource loading
- Configures headers for `/lucide-icons-bundle.js` static asset
- Sets `Cross-Origin-Resource-Policy: cross-origin` 
- Enables `Access-Control-Allow-Origin: *` for icon bundle

## Technical Implementation Details

### Server-Side Compilation Process

#### Step 1: Code Preparation
```typescript
// Extract main component name from export statement
const exportMatch = allCode.match(/export\s+default\s+(?:function\s+)?(\w+)/);
const mainComponentName = exportMatch ? exportMatch[1] : 'App';

// Prepare code with React imports and render call
const codeWithImports = `
import React from 'react';
import ReactDOM from 'react-dom/client';
${allCode}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(React.createElement(${mainComponentName}));
`;
```

#### Step 2: SWC Transformation
```typescript
const result = await transform(codeWithImports, {
  jsc: {
    target: 'es2020',
    parser: {
      syntax: 'typescript',
      tsx: true,
      decorators: false,
      dynamicImport: false
    },
    transform: {
      react: {
        runtime: 'classic',
        pragma: 'React.createElement',
        pragmaFrag: 'React.Fragment'
      }
    },
    externalHelpers: false
  },
  module: {
    type: 'commonjs' // Enable require() in browser
  },
  minify: false,
  sourceMaps: false
});
```

#### Step 3: Runtime Module Resolution
```typescript
function require(module) {
  // Core React modules
  if (module === 'react') return window.React;
  if (module === 'react-dom/client') return window.ReactDOM;
  
  // lucide-react icons - dynamic generation
  if (module === 'lucide-react') {
    const icons = {};
    Object.keys(window.LucideIconsData).forEach(iconName => {
      const pascalCase = iconName.split('-').map(part => 
        part.charAt(0).toUpperCase() + part.slice(1)
      ).join('');
      icons[pascalCase] = window.createLucideIcon(iconName, window.LucideIconsData[iconName]);
    });
    return icons;
  }
  
  // shadcn/ui components - runtime factories
  if (module === '@/components/ui/button') {
    return {
      Button: function Button({ className = '', variant = 'default', size = 'default', children, ...props }) {
        const baseClasses = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50';
        const variants = {
          default: 'bg-blue-600 text-white shadow-sm hover:bg-blue-700',
          destructive: 'bg-red-600 text-white shadow-sm hover:bg-red-700',
          outline: 'border border-gray-300 bg-white shadow-sm hover:bg-gray-50',
          secondary: 'bg-gray-100 text-gray-900 shadow-sm hover:bg-gray-200',
          ghost: 'hover:bg-gray-100',
          link: 'text-blue-600 underline-offset-4 hover:underline'
        };
        const sizes = {
          default: 'h-9 px-4 py-2',
          sm: 'h-8 px-3 py-1', 
          lg: 'h-10 px-6 py-2',
          icon: 'h-9 w-9'
        };
        const classes = [baseClasses, variants[variant] || variants.default, sizes[size] || sizes.default, className].filter(Boolean).join(' ');
        return React.createElement('button', { className: classes, ...props }, children);
      }
    };
  }
}
```

### Icon Bundle System

#### Icon Data Extraction
```typescript
// Parse lucide-react source files for SVG data
const iconNodeMatch = content.match(/const __iconNode = (\[[\s\S]*?\]);/);

if (iconNodeMatch) {
  // Convert JavaScript object notation to JSON
  const jsonString = iconNodeMatch[1]
    .replace(/(\w+):\s*"/g, '"$1": "')  // key: "value" → "key": "value"
    .replace(/(\w+):\s*{/g, '"$1": {'); // key: { → "key": {
  
  const iconArray = JSON.parse(jsonString);
  iconData[iconName] = iconArray; // Store SVG path data
}
```

#### Runtime Icon Factory
```typescript
window.createLucideIcon = function(name, iconNode) {
  return function LucideIcon(props) {
    const { size = 24, color = 'currentColor', strokeWidth = 2, ...rest } = props;
    
    const svgProps = {
      xmlns: 'http://www.w3.org/2000/svg',
      width: size,
      height: size, 
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: color,
      strokeWidth: strokeWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      ...rest
    };
    
    // Convert icon data to React elements
    const children = iconNode.map((node, index) => {
      const [type, attrs] = node;
      return window.React.createElement(type, { ...attrs, key: attrs.key || index });
    });
    
    return window.React.createElement('svg', svgProps, children);
  };
};
```

### HTML Generation

#### Complete Page Template
```typescript
const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Prototype Preview</title>
  
  <!-- Core React Dependencies -->
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  
  <!-- Pre-generated Icon Bundle -->
  <script src="/lucide-icons-bundle.js"></script>
  
  <!-- Complete Tailwind CSS Implementation -->
  <style>
    /* 500+ Tailwind utility classes implemented as CSS */
  </style>
</head>
<body>
  <div id="root">
    <div style="display: flex; align-items: center; justify-content: center; min-height: 400px;">
      <div>Loading...</div>
    </div>
  </div>
  
  <script>
    // Dependency loading coordination
    // Runtime module resolution injection
    // Compiled prototype code execution
  </script>
</body>
</html>`;
```

## Supported Components

### shadcn/ui Components (45+ implemented)
- **Button**: All variants (default, destructive, outline, secondary, ghost, link)
- **Input**: Text inputs with focus states and validation styling
- **Label**: Form labels with proper accessibility
- **Card**: Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter
- **Select**: Dropdown selects with proper styling
- **Checkbox**: Form checkboxes with focus states
- **ScrollArea**: Scrollable containers with custom styling
- **Textarea**: Multi-line text inputs

### lucide-react Icons (1,611 available)
- **Coverage**: All successfully parsed icons from local package
- **Format**: SVG-based with full customization support
- **Props**: size, color, strokeWidth, and all standard SVG attributes
- **Examples**: Sparkles, ArrowLeft, Send, Loader2, Terminal, Monitor, etc.

### React Features
- **useState**: Full state management support
- **useEffect**: Lifecycle and side effect management  
- **Event Handlers**: onClick, onChange, onSubmit, etc.
- **Props**: Component props and children
- **Conditional Rendering**: if statements, ternary operators
- **Lists**: map() rendering with keys

### Styling Systems
- **Tailwind CSS**: 500+ utility classes implemented
- **CSS-in-JS**: Inline styles supported
- **CSS Modules**: Not supported (use Tailwind or inline styles)
- **Styled Components**: Not supported (use Tailwind or inline styles)

## Usage Examples

### Basic Component
```tsx
export default function SimpleExample() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Hello World</h1>
      <p className="text-gray-600">This is a basic prototype.</p>
    </div>
  );
}
```

### With shadcn Components
```tsx
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function ShadcnExample() {
  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Example Card</CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="default">Click Me</Button>
      </CardContent>
    </Card>
  );
}
```

### With Icons and State
```tsx
import { useState } from 'react';
import { Sparkles, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function InteractiveExample() {
  const [likes, setLikes] = useState(0);
  
  return (
    <div className="p-8 text-center">
      <Sparkles className="w-8 h-8 mx-auto mb-4 text-blue-600" />
      <h1 className="text-2xl font-bold mb-4">Interactive Demo</h1>
      <p className="mb-4">Likes: {likes}</p>
      <Button onClick={() => setLikes(likes + 1)} className="flex items-center space-x-2">
        <Heart className="w-4 h-4" />
        <span>Like</span>
      </Button>
    </div>
  );
}
```

## Error Handling

### Compilation Errors
- **Syntax Errors**: SWC transformation failures show detailed error messages
- **Import Errors**: Missing modules display helpful "Module not found" messages
- **Type Errors**: TypeScript errors caught during compilation phase

### Runtime Errors  
- **Component Errors**: React error boundaries catch rendering failures
- **Missing Dependencies**: Clear error messages for unavailable modules
- **Icon Errors**: Fallback handling for missing or malformed icons

### Network Errors
- **Database Failures**: API client shows connection error messages
- **Resource Loading**: CORS and 404 errors displayed in loading states
- **Bundle Loading**: Icon bundle failures gracefully degrade

## Performance Considerations

### Bundle Sizes
- **Icon Bundle**: 786KB (loads once, cached by browser)
- **React Dependencies**: ~130KB (loaded from CDN, cached globally)
- **Compiled Code**: Varies by prototype complexity (typically <50KB)

### Loading Performance
- **Compilation**: Near-instant SWC transformation (~10-50ms)
- **Icon Generation**: One-time script execution (~2-5 seconds)
- **Rendering**: Native React performance in iframe

### Memory Usage
- **Icon Data**: ~2MB in memory for all icon definitions
- **Component Cache**: Minimal memory footprint for runtime factories
- **Iframe Isolation**: Each prototype runs in separate context

## Troubleshooting

### Common Issues

#### Icons Not Loading
```bash
# Regenerate icon bundle
cd ui
npm run generate-icons
# Or manually
npx tsx scripts/generate-lucide-icons.ts
```

#### CORS Errors
Check `next.config.ts` headers configuration:
```typescript
{
  source: '/lucide-icons-bundle.js',
  headers: [
    { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
    { key: 'Access-Control-Allow-Origin', value: '*' }
  ]
}
```

#### Compilation Failures
1. Check SWC configuration in preview route
2. Verify TypeScript syntax in prototype code
3. Ensure all imports are supported modules

#### Component Not Found
1. Check if component is implemented in runtime resolver
2. Add new shadcn components to require() function
3. Verify correct import path syntax

### Debug Mode
Add debug logging to preview route:
```typescript
console.log('Compiling prototype:', prototypeId);
console.log('Component code length:', allCode.length);
console.log('Main component:', mainComponentName);
```

## Extending the System

### Adding New shadcn Components
1. Implement component factory in `require()` function
2. Include Tailwind classes for proper styling
3. Test with incremental prototype
4. Update documentation

### Adding New Icon Libraries
1. Create generation script similar to lucide
2. Update runtime resolver for new library
3. Add proper TypeScript declarations
4. Test loading and rendering

### Supporting New Frameworks
1. Add framework dependencies to HTML template
2. Implement module resolver for framework imports
3. Update compilation configuration if needed
4. Create test prototypes for validation

## Maintenance

### Regular Tasks
- **Icon Bundle Updates**: Regenerate when lucide-react updates
- **Dependency Updates**: Keep React/ReactDOM versions current
- **Component Coverage**: Add new shadcn components as they're released
- **Performance Monitoring**: Track bundle sizes and loading times

### Monitoring
- **Error Rates**: Track compilation and rendering failures
- **Performance**: Monitor SWC compilation times
- **Usage**: Track which components and icons are used most
- **Browser Compatibility**: Test across different browsers and versions

## Security Considerations

### Iframe Isolation
- Prototypes run in isolated iframe context
- No access to parent window or sensitive data
- CORS policies prevent unauthorized resource access

### Code Execution
- Server-side compilation prevents client-side code injection
- SWC validates syntax before execution
- Runtime module resolver controls available imports

### Resource Loading
- Static asset serving with proper CORS headers
- No eval() or similar dynamic code execution
- Controlled dependency loading from trusted sources

This implementation provides a robust, secure, and performant foundation for rendering AI-generated React prototypes with full modern library support.