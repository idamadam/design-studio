# Development Guide

This guide covers both frontend and backend development for Design Studio as of August 2025.

## Architecture Quick Reference

```
Frontend (Next.js) ↔ Backend (Express) ↔ Pre-compiler (esbuild + Tailwind) ↔ Database (SQLite)
     │                      │                         │                         │
 ESM Renderer          WebSocket/REST            Compiled Assets         Prototype Data
```

For detailed architecture, see [how-it-works.md](how-it-works.md).

## Quick Setup

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env  # Add your CLERK_SECRET_KEY

# Development
npm run dev           # TypeScript with nodemon

# Production  
npm run build && npm run start
```

### Frontend Setup
```bash
cd ui
npm install
cp .env.local.example .env.local  # Add your Clerk keys

npm run dev           # Next.js development server
```

**Verify Setup:**
- Backend: `curl http://localhost:3001/health`
- Frontend: Visit `http://localhost:3000`
- Create a prototype to test the full flow

## Backend Development

### Core Architecture

**Key Files:**
- `simple-server.ts` - Express server with WebSocket support
- `simple-claude-runner.ts` - Pre-compilation pipeline + Claude integration  
- `simple-database.ts` - SQLite database with compiled assets storage
- `auth-middleware.ts` - Clerk JWT authentication

### API Endpoints

#### Authentication Required
All prototype operations require JWT authentication:

```typescript
// Headers required for authenticated requests
{
  "Authorization": "Bearer <clerk-jwt-token>",
  "Content-Type": "application/json"
}
```

#### Core Endpoints

```typescript
// Create new prototype with streaming
POST /api/prototypes/create
Body: { "idea": "A modern todo app with dark mode" }
Response: WebSocket stream + final { "id": "uuid" }

// Modify existing prototype  
POST /api/prototypes/:id/modify
Body: { "command": "Add delete button to each todo item" }
Response: WebSocket stream + updated prototype

// List all user's prototypes
GET /api/prototypes
Response: PrototypeData[] (without component code)

// Get single prototype with full data
GET /api/prototypes/:id  
Response: PrototypeData with compiled assets

// Get historical version files
GET /api/prototypes/:versionId/files
Response: { files: Record<string, string>, css?: string }
```

### WebSocket Streaming

**Connection:** `ws://localhost:3001`

**Authentication:** JWT token required in upgrade headers

**Message Format:**
```typescript
interface StreamEvent {
  type: 'output' | 'error' | 'complete' | 'failed';
  message?: string;
  id?: string;        // Prototype ID on completion
  error?: string;
}
```

**Usage Example:**
```typescript
const ws = new WebSocket('ws://localhost:3001', [], {
  headers: { 'Authorization': `Bearer ${jwtToken}` }
});

ws.on('message', (data) => {
  const event: StreamEvent = JSON.parse(data.toString());
  console.log(event.type, event.message);
});
```

### Pre-compilation System

**Process Flow:**
1. Claude generates/modifies code in temp directory
2. `bundleJavaScript()` uses esbuild to create ES module
3. `compileTailwindCSS()` processes styles with content scanning  
4. Compiled assets stored in database
5. Cleanup temp directory

**Key Configuration:**
```typescript
// esbuild settings (from simple-claude-runner.ts)
{
  format: 'esm',
  target: 'es2020', 
  jsx: 'automatic',
  external: ['react', 'react-dom', '@radix-ui/*', 'lucide-react', ...],
  alias: {
    '@/components/ui': '../ui/src/components/ui',
    '@/lib': '../ui/src/lib'
  }
}
```

### Database Schema

```sql
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  files_json TEXT,           -- Source files as JSON
  compiled_js TEXT,          -- esbuild output
  compiled_css TEXT,         -- Tailwind compilation
  current_version_id TEXT,
  created_at DATETIME,
  updated_at DATETIME
);

CREATE TABLE prototype_versions (
  id TEXT PRIMARY KEY,
  prototype_id TEXT,
  prompt TEXT,               -- User's modification request
  files_json TEXT,           -- Source files snapshot
  compiled_js TEXT,          -- Historical compiled assets  
  compiled_css TEXT,
  created_at DATETIME
);
```

### Development Workflow

**Adding New API Endpoint:**
1. Add route in `simple-server.ts`
2. Add authentication middleware if needed
3. Add database method in `simple-database.ts`
4. Update TypeScript interfaces
5. Test with curl/Postman

**Testing Backend:**
```bash
# Unit tests (when available)
npm test

# Manual API testing
curl -X POST http://localhost:3001/api/prototypes/create \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"idea": "Simple counter app"}'
```

**Debug Mode:**
```bash
DEBUG=* npm run dev          # Enable debug logging
NODE_ENV=development npm run dev
```

## Frontend Development

### Core Architecture

**Key Directories:**
- `src/app/` - Next.js App Router pages
- `src/components/` - Shared React components  
- `src/lib/` - API client, utilities, types
- `src/components/ui/` - shadcn/ui design system

### Main Components

#### PrototypeIframe (`src/components/PrototypeIframe.tsx`)
Renders prototypes using ESM module system:

```typescript
interface PrototypeIframeProps {
  prototypeId: string;
  viewingVersionId?: string | null;
  viewport?: ViewportSize;
  onReady?: (reload: () => Promise<void>) => void;
  onRuntimeError?: (error: string, suggestion?: string) => void;
}
```

**Key Features:**
- Pre-compiled asset loading from database
- Historical version support with instant rendering
- ESM imports with CDN dependencies (esm.sh)
- Cross-origin error reporting
- Viewport-aware rendering

#### AuthenticatedApiProvider
Manages JWT token injection for API calls:

```typescript
// Wraps app to provide authenticated API client
<AuthenticatedApiProvider>
  <App />
</AuthenticatedApiProvider>
```

#### ViewportControls
Responsive design testing interface:

```typescript
// Viewport options for prototype testing
const viewportSizes = {
  mobile: { width: 375, height: 667 },
  desktop: { width: 1024, height: 768 },
  large: { width: 2560, height: 1440 }
};
```

### API Integration

**Type-Safe Client (`src/lib/simple-api-client.ts`):**
```typescript
class SimpleApiClient {
  // Automatically includes JWT token in requests
  async getPrototype(id: string): Promise<PrototypeData>;
  async createPrototype(idea: string): Promise<string>; // Returns ID
  async modifyPrototype(id: string, command: string): Promise<void>;
  
  // Compiled assets for historical versions
  async getCompiledModules(prototypeId: string): Promise<Record<string, string>>;
  async getCompiledModulesForVersion(versionId: string): Promise<{modules: Record<string, string>, css?: string}>;
}
```

**WebSocket Integration:**
```typescript
// Real-time streaming for prototype operations
const { apiClient } = await import('./simple-api-client');

// WebSocket connection managed automatically
const stream = apiClient.createPrototypeWithStreaming(idea);
stream.on('progress', (event) => {
  console.log(event.message);
});
```

### ESM Transform System

**Module Creation (`src/lib/esm-transform.ts`):**
```typescript
// Creates browser-compatible ES modules from compiled assets
const moduleSystem = await createModuleSystem(prototypeId);

// Generates iframe HTML with importmap
const html = generateIframeHTML(moduleSystem, compiledCSS);
```

**CDN Dependencies:**
```typescript
// External libraries loaded from esm.sh
const ESM_DEPENDENCIES = {
  'react': 'https://esm.sh/react@18.3.1',
  '@radix-ui/react-dialog': 'https://esm.sh/@radix-ui/react-dialog@1.0.4',
  'lucide-react': 'https://esm.sh/lucide-react@0.300.0'
  // ...
};
```

### Authentication & Security

**Route Protection (`src/middleware.ts`):**
```typescript
// Protects prototype routes with Clerk
const protectedRoutes = createRouteMatcher([
  '/prototype(.*)',
  '/api/prototype(.*)'
]);
```

**Component Usage:**
```typescript
import { useAuth } from '@clerk/nextjs';

function PrototypePage() {
  const { isSignedIn, userId } = useAuth();
  
  if (!isSignedIn) {
    return <SignInButton />;
  }
  
  return <PrototypeViewer />;
}
```

### Development Workflow

**Creating New Components:**
```typescript
// Use shadcn/ui components for consistency
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function MyComponent() {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent>
        <Button variant="outline">Action</Button>
      </CardContent>
    </Card>
  );
}
```

**Adding New Pages:**
1. Create file in `src/app/[path]/page.tsx`
2. Add authentication if needed
3. Use consistent layout patterns
4. Update navigation if needed

**Testing Frontend:**
```bash
# Development server with hot reload
npm run dev

# Type checking
npm run typecheck

# Lint checking  
npm run lint

# Build verification
npm run build
```

## Common Workflows

### Adding New Prototype Features

**1. Backend API Changes:**
```typescript
// Add endpoint in simple-server.ts
app.get('/api/prototypes/:id/metadata', requireAuth, async (req, res) => {
  const metadata = await db.getPrototypeMetadata(req.params.id);
  res.json(metadata);
});

// Add database method in simple-database.ts
getPrototypeMetadata(id: string): Promise<PrototypeMetadata> {
  // Implementation
}
```

**2. Frontend Integration:**
```typescript
// Add API client method
async getPrototypeMetadata(id: string): Promise<PrototypeMetadata> {
  return this.authenticatedFetch(`/api/prototypes/${id}/metadata`);
}

// Use in component
function PrototypeDetails({ prototypeId }: { prototypeId: string }) {
  const [metadata, setMetadata] = useState<PrototypeMetadata | null>(null);
  
  useEffect(() => {
    apiClient.getPrototypeMetadata(prototypeId)
      .then(setMetadata);
  }, [prototypeId]);
  
  return <div>{metadata?.title}</div>;
}
```

### Debugging Common Issues

**Prototype Won't Load:**
1. Check browser console for ESM import errors
2. Verify compiled assets exist in database: `SELECT compiled_js FROM prototypes WHERE id = ?`
3. Test pre-compilation manually: `npx ts-node compile-historical-version.ts <prototype-id>`

**Authentication Errors:**
1. Verify Clerk environment variables are set
2. Check JWT token in browser dev tools (Application → Storage)
3. Test backend auth: `curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/api/prototypes`

**WebSocket Connection Issues:**
1. Check browser network tab for WebSocket upgrade
2. Verify CORS configuration for WebSocket origin
3. Test connection manually: `wscat -c ws://localhost:3001 -H "Authorization: Bearer $TOKEN"`

**Compilation Errors:**
1. Check temp directory permissions: `/tmp/design-studio/`
2. Verify esbuild and Tailwind dependencies installed
3. Test compilation in isolation with minimal component

## Performance Guidelines

### Backend Performance
- **Database**: Use prepared statements, avoid N+1 queries
- **Pre-compilation**: Cache esbuild config, reuse Tailwind processor
- **WebSocket**: Implement connection pooling for high traffic
- **Memory**: Clean up temp directories, limit concurrent compilations

### Frontend Performance  
- **Bundle Size**: Use dynamic imports for prototype components
- **ESM Loading**: Minimize CDN dependencies, cache module URLs
- **React**: Use memo for expensive components, optimize re-renders
- **Images**: Optimize thumbnails, lazy load gallery items

## Architecture Decisions

For historical context on major technical decisions, see:
- [ADR-005: Backend Radical Simplification](decisions/adr-005-backend-radical-simplification.md)
- [ADR-007: Authentication System](decisions/adr-007-authentication-system.md)
- [ADR-008: Pre-compilation System](decisions/adr-008-precompilation-system.md) *(planned)*

## Contributing

### Code Standards
- **TypeScript**: Strict mode, no `any` types
- **ESLint**: Follow Next.js and Express best practices
- **Testing**: Add tests for new API endpoints and components
- **Documentation**: Update this guide when adding major features

### Pull Request Checklist
- [ ] TypeScript compilation passes (`npm run typecheck`)
- [ ] ESLint passes (`npm run lint`)  
- [ ] Authentication works for new endpoints
- [ ] Pre-compilation works with new features
- [ ] Documentation updated if needed