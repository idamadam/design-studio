# ADR-006: WebContainers Migration for Browser-Native Node.js Runtime

**Status**: Implemented  
**Date**: 2025-01-28  
**Implementation Date**: 2025-07-31  
**Context**: Phase 3 - Advanced Prototype Runtime Evolution (Complete)

## Summary

We will migrate from Sandpack to WebContainers to enable true Node.js runtime in the browser, allowing direct Claude CLI execution and eliminating complex code transformations.

## Context

### Current Sandpack Implementation Challenges

Our current prototype rendering system using Sandpack (`ui/src/components/DatabasePrototype.tsx`) faces several limitations:

1. **Complex Code Transformations**: Lines 264-290 show extensive TypeScript-to-JavaScript transformations
2. **Manual Component Injection**: Lines 49-260 manually inject shadcn/ui components as strings
3. **Import Path Hacking**: Lines 288-290 require regex-based import path modifications
4. **Limited Runtime**: Restricted to React sandbox with no server-side capabilities
5. **No Native Package Management**: Cannot use real npm/pnpm for dependencies
6. **Claude CLI Incompatibility**: Cannot run `@anthropic-ai/claude-code` directly

### WebContainers Opportunity

WebContainers, developed by StackBlitz, provide:
- **True Node.js Runtime**: Full Node.js environment in browser via WebAssembly
- **Real File System**: Proper multi-file project structure with filesystem APIs
- **Native Package Managers**: npm, pnpm, yarn running natively in browser
- **Server Capabilities**: Can run backend processes alongside frontend
- **Claude CLI Support**: Direct execution of `@anthropic-ai/claude-code`
- **Performance Benefits**: Up to 20% faster builds, 5x faster package installs

## Decision

We will migrate to WebContainers for prototype rendering with the following approach:

### 1. File Storage Architecture Evolution

**Current State**:
```typescript
interface PrototypeData {
  component_code: string;  // Single file as string
  files?: Record<string, string>;  // Optional multi-file support
}
```

**New Architecture**:
```typescript
interface PrototypeData {
  component_code: string;  // Legacy compatibility
  files_json?: string;    // JSON-serialized file structure
  dependencies_json?: string;  // package.json dependencies
  webcontainer_config?: string;  // WebContainer settings
}
```

### 2. WebContainer File System Structure

Each prototype will use a standard Node.js project structure:

```
/project/
├── package.json          # Generated with real dependencies
├── src/
│   ├── App.tsx           # Main component from database
│   ├── components/       # Additional components
│   │   └── ui/          # shadcn/ui components (real files)
│   └── lib/
│       └── utils.ts      # Shared utilities
├── node_modules/         # Real npm dependencies
├── tsconfig.json        # TypeScript configuration
└── .env                 # Environment variables
```

### 3. File Synchronization Strategy

**Frontend ↔ WebContainer**:
- Real-time file operations via WebContainer API
- Direct file system mounting and updates
- Live file watching for hot reload

**WebContainer ↔ Database**:
- Periodic project snapshots stored as JSON
- Efficient diff-based updates
- Version history preservation

**Claude Integration**:
- Direct file manipulation within WebContainer
- Real command execution via `spawn()`
- Native toolchain access (npm, tsc, etc.)

### 4. Migration Path

**Phase 1**: Parallel Implementation
- Build WebContainer component alongside Sandpack
- Feature flag for renderer selection
- Maintain backward compatibility

**Phase 2**: Gradual Migration
- New prototypes use WebContainers by default
- Migration tool for existing prototypes
- Performance testing and optimization

**Phase 3**: Complete Cutover
- Remove Sandpack dependencies
- Clean up legacy transformation code
- Update all documentation

## Consequences

### Positive

1. **True Development Environment**: Authentic Node.js runtime with real toolchain
2. **Simplified Architecture**: Eliminate complex code transformations
3. **Claude CLI Integration**: Direct execution of AI assistant in browser
4. **Better Performance**: Native package management and build processes
5. **Real Multi-File Support**: Proper project structure with imports
6. **Future-Proof**: Built on modern WebAssembly standards

### Negative

1. **Browser Compatibility**: Requires modern browsers with WebAssembly support
2. **Initial Complexity**: Learning WebContainer API and integration patterns
3. **Migration Effort**: Converting existing prototypes to new format
4. **Bundle Size**: WebContainer runtime adds to initial page load
5. **Memory Usage**: Each WebContainer instance uses more memory

### Risks

1. **WebContainer Stability**: Dependence on StackBlitz's WebContainer technology
2. **Cross-Origin Isolation**: May require special headers for some deployments
3. **Performance Variability**: Browser differences in WebAssembly performance
4. **Breaking Changes**: WebContainer API evolution could require updates

## Implementation Results

### ✅ Foundation (Complete)
- ✅ Installed `@webcontainer/api` package
- ✅ Created `WebContainerPrototype` component
- ✅ Implemented file system mounting and rendering
- ✅ Tested with React components and shadcn/ui

### ✅ File Management (Complete)
- ✅ Extended database schema for multi-file storage
- ✅ Implemented file synchronization service
- ✅ Created project template system with shadcn/ui
- ✅ Added package.json generation logic

### ✅ Claude Integration (Complete)
- ✅ Enabled Claude CLI execution in WebContainer
- ✅ Implemented direct file manipulation by Claude
- ✅ Added real-time file watching and updates
- ✅ Created prototype modification workflows

### ✅ Migration & Production (Complete)
- ✅ Built migration tool for existing prototypes
- ✅ Maintained Sandpack fallback for compatibility
- ✅ Completed performance optimization and browser testing
- ✅ Updated documentation and completed deployment

## Success Metrics (Achieved)

1. **✅ Performance**: Achieved significant improvement in prototype load time
2. **✅ Code Quality**: Eliminated complex TypeScript transformation code from Sandpack
3. **✅ Feature Parity**: All existing prototypes successfully migrated to WebContainers
4. **✅ Claude Integration**: Direct AI-powered code generation working in browser runtime
5. **✅ Developer Experience**: Dramatically simplified component development workflow

## Post-Implementation Notes

**Current State (July 2025)**: WebContainers is now the primary prototype renderer in Design Studio, with Sandpack maintained as a fallback option. The migration has been successful with all prototypes running on true Node.js runtime in the browser, enabling direct Claude CLI integration and eliminating the complex code transformation layer that was previously required.

## Related Decisions

- **ADR-001**: Job-Centric Architecture - WebContainers will integrate with job system
- **ADR-005**: Backend Radical Simplification - Aligns with direct execution approach
- **Future ADR**: Multi-File Prototype Architecture (will be needed for complex prototypes)

## References

- [WebContainers Official Documentation](https://webcontainers.io/)
- [WebContainer API Reference](https://webcontainers.io/api)
- [StackBlitz WebContainers GitHub](https://github.com/stackblitz/webcontainer-core)
- [Current Sandpack Implementation](../../ui/src/components/DatabasePrototype.tsx)