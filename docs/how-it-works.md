# How Design Studio Works

This document explains the current architecture of Design Studio as of August 2025.

## System Overview

Design Studio is a prototyping environment that enables rapid UI development with AI-assisted code generation. The system uses a **pre-compilation architecture** with real-time streaming for fast, reliable prototype rendering.

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │  Pre-compiler   │
│   (Next.js)     │◄──►│  (Express)      │◄──►│ (esbuild +      │
│                 │    │                 │    │  Tailwind)      │
│ • Auth UI       │    │ • WebSocket     │    │ • Bundle JS     │
│ • Prototype UI  │    │ • JWT Auth      │    │ • Compile CSS   │
│ • ESM Renderer  │    │ • Claude CLI    │    │ • Store Assets  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Authentication  │    │   Database      │    │   CDN Assets    │
│   (Clerk)       │    │   (SQLite)      │    │   (esm.sh)      │
│ • User Mgmt     │    │ • Prototypes    │    │ • React/Radix   │
│ • JWT Tokens    │    │ • Compiled JS   │    │ • External Deps │
│ • Route Guard   │    │ • Compiled CSS  │    │ • Version Pins  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Core Architecture Components

### 1. Pre-compilation System

**Key Innovation**: Instead of running code in a browser sandbox, Design Studio pre-compiles prototypes into optimized JavaScript bundles and CSS.

**Process Flow**:
1. Claude generates/modifies prototype code
2. **esbuild** bundles all TypeScript/React components into ES modules  
3. **Tailwind CSS** compiles styles based on code content scanning
4. Compiled assets stored in database
5. Frontend renders via optimized ESM imports

**Benefits**:
- ⚡ **2-3 second loading** (vs 20+ seconds for container-based systems)
- 🌐 **Universal compatibility** (works on all devices/networks)  
- 🔒 **Security** (no arbitrary code execution)
- 💾 **Caching** (compiled assets stored for instant replay)

### 2. ESM Module System

**Philosophy**: Leverage browser-native ES modules with CDN dependencies instead of complex bundling.

**Architecture** (`ui/src/lib/esm-transform.ts`):
```typescript
// External dependencies from esm.sh CDN
const ESM_DEPENDENCIES = {
  'react': 'https://esm.sh/react@18.3.1',
  '@radix-ui/react-dialog': 'https://esm.sh/@radix-ui/react-dialog@1.0.4',
  'lucide-react': 'https://esm.sh/lucide-react@0.300.0'
  // ...
}

// Prototype code transformed to use CDN imports
createModuleSystem() -> {
  moduleUrls: Map<string, blobURL>,
  importMap: ExternalDependencies,
  mainModuleUrl: string
}
```

**Rendering Process**:
1. Create blob URLs for compiled prototype modules
2. Generate HTML with **importmap** for external dependencies
3. Load in iframe with ESM imports
4. Real-time error reporting via postMessage

### 3. WebSocket Streaming

**Why WebSockets**: Replaced Server-Sent Events due to corporate proxy buffering (NetSkope) causing poor user experience.

**Real-time Communication**:
- **Client** (`ui/src/lib/simple-api-client.ts`): WebSocket connection for live Claude output
- **Server** (`backend/simple-server.ts`): WebSocketServer with per-user streams
- **Security**: JWT token validation on WebSocket upgrade

**Streaming Flow**:
```
User Request → WebSocket → Claude CLI → Stream Output → UI Updates
```

### 4. Database with Compiled Assets

**Schema Evolution**:
```sql
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT,
  files_json TEXT,        -- Source code files
  compiled_js TEXT,       -- Pre-compiled JavaScript bundle
  compiled_css TEXT,      -- Pre-compiled Tailwind CSS
  current_version_id TEXT,
  created_at DATETIME
);

CREATE TABLE prototype_versions (
  id TEXT PRIMARY KEY,
  prototype_id TEXT,
  prompt TEXT,
  files_json TEXT,
  compiled_js TEXT,       -- Historical compiled assets
  compiled_css TEXT,
  created_at DATETIME
);
```

**Key Benefits**:
- **Instant Loading**: Historical versions load from pre-compiled assets
- **Version History**: Every modification preserved with compiled state  
- **Performance**: No re-compilation for version browsing

### 5. Authentication & Security

**Stack**: Clerk for comprehensive authentication

**Frontend Security**:
- Route protection via Next.js middleware
- JWT token automatic injection into API calls
- User context propagation throughout app

**Backend Security** (`backend/auth-middleware.ts`):
- JWT verification on all protected endpoints
- User context extraction and validation
- Security event logging and monitoring

**API Protection**:
- All prototype operations require authentication
- WebSocket connections validated with JWT
- User-scoped data access controls

## Key User Flows

### Prototype Creation
1. User submits natural language request
2. Backend spawns Claude CLI via WebSocket
3. Claude generates React/TypeScript code
4. **Pre-compilation**: esbuild + Tailwind process files
5. Compiled assets stored in database
6. Frontend renders via ESM iframe system
7. User sees live prototype in ~2-3 seconds

### Prototype Modification  
1. User requests changes via chat interface
2. Claude modifies existing files or creates new ones
3. **Incremental compilation**: Only changed components re-compiled
4. New version stored with compiled assets
5. UI hot-swaps to updated version
6. Version history preserved for rollback

### Historical Version Viewing
1. User selects version from dropdown
2. **Instant loading**: Pre-compiled assets fetched from database
3. No re-compilation needed - renders immediately
4. Full prototype functionality preserved

## Performance Architecture

### Compilation Optimization
- **esbuild**: Sub-second JavaScript bundling
- **Tailwind JIT**: Only compiled CSS actually used in components
- **External Dependencies**: Cached from esm.sh CDN
- **Incremental Updates**: Only recompile changed files

### Runtime Optimization
- **ESM Imports**: Browser-native module system
- **Blob URLs**: Local compilation results without network round-trips
- **iframe Isolation**: Component errors don't crash main UI  
- **Memory Management**: Cleanup blob URLs when versions change

## Error Handling & Developer Experience

### Compile-time Errors
- **TypeScript Errors**: Surfaced during esbuild compilation
- **Import Resolution**: Clear messages for missing dependencies
- **Syntax Errors**: Caught before reaching browser

### Runtime Errors  
- **Cross-origin Communication**: iframe errors reported to parent
- **Component Errors**: User-friendly error messages with suggestions
- **Import Errors**: Specific guidance for common issues (missing exports, etc.)

### Developer Feedback
- **Progress Streaming**: Real-time Claude output via WebSocket
- **Error Context**: Stack traces and suggested fixes
- **Performance Metrics**: Compilation time and bundle size tracking

## Technology Stack Summary

### Frontend
- **Framework**: Next.js 15 with App Router
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Authentication**: Clerk React components
- **Rendering**: Custom ESM iframe system with blob URLs

### Backend  
- **Runtime**: Node.js with Express
- **Database**: SQLite with better-sqlite3
- **Compilation**: esbuild + PostCSS + Tailwind CLI
- **Streaming**: WebSocket (ws library)
- **Authentication**: Clerk backend SDK

### AI Integration
- **Claude Agent SDK**: @anthropic-ai/claude-agent-sdk via dynamic imports
- **Execution**: Direct CLI spawning with streaming output
- **Context**: Full project files provided to Claude

## Frontend Architecture

### Service-Driven Design

The frontend separates business logic into domain services for optimal maintainability:

**Domain Services Layer** (`ui/src/lib/services/` - 463 lines):
1. **PrototypeService** (114 lines): Handles prototype modifications via WebSocket streaming
2. **CreationService** (109 lines): Manages new prototype creation workflows  
3. **ErrorRecoveryService** (95 lines): Provides automated error fixing capabilities
4. **VersionHistoryService** (140 lines): Handles version navigation and metadata

**React Integration Layer** (`ui/src/hooks/` - 456 lines):
Custom hooks bridge services to React components:
- Handle state management and lifecycle
- Provide streaming progress updates
- Manage UI feedback and error states
- Enable clean component composition

**Component Architecture**:
- **Small Components**: Single responsibility, focused functionality
- **Direct Hook Usage**: No prop drilling, components access data directly
- **Clean Separation**: UI concerns separate from business logic

### Architecture Benefits

**Before Refactoring**:
- Main component: 522 lines (monolithic)
- Complex nested callbacks and state management
- Mixed business logic and UI concerns
- Difficult to test and maintain

**After Refactoring**:
- Main component: 409 lines (22% reduction)
- 4 domain services: 463 lines (business logic extracted)
- 4 custom hooks: 456 lines (state management layer) 
- Clean architecture with separated concerns
- Highly testable and maintainable

**Total Architecture**:
- **1,328 lines** properly organized across layers
- **Clean separation** of business logic, state management, and UI
- **Excellent maintainability** and developer experience
- **Production-ready** patterns suitable for large-scale applications

### Data Flow Architecture

```
User Interaction → Custom Hook → Domain Service → API Client → WebSocket/HTTP
                              ↓
Component Re-render ← React State ← Service Result ← Streaming Response
```

This architecture ensures:
- **Testability**: Services can be unit tested without React
- **Reusability**: Services work across multiple components  
- **Performance**: Targeted re-renders with focused state management
- **Developer Experience**: Clear patterns and separation of concerns

For detailed development patterns and examples, see [frontend-architecture.md](frontend-architecture.md).

## Future Architecture Considerations

### Scalability
- **Compilation Queue**: For high-traffic scenarios
- **CDN Integration**: Compiled asset caching and distribution
- **Database Sharding**: Multi-tenant prototype storage

### Features
- **Real-time Collaboration**: Multi-user editing with operational transforms
- **Template System**: Pre-compiled prototype templates
- **Plugin Architecture**: Custom compilation steps and transformations

This architecture represents the current state as of August 2025, focusing on speed, reliability, and developer experience through pre-compilation and modern web standards.