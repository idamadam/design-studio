# WebContainers System Architecture

**Status**: Design Complete  
**Date**: 2025-01-28  
**Related**: ADR-006 WebContainers Migration

## Overview

This document describes the technical architecture for integrating WebContainers into Design Studio, enabling browser-native Node.js runtime for prototypes with direct Claude CLI integration.

## System Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Browser"
        UI[Next.js Frontend]
        WC[WebContainer Instance]
        FS[Virtual File System]
        NPM[Package Manager]
        
        UI --> WC
        WC --> FS
        WC --> NPM
    end
    
    subgraph "Backend"
        API[Express API]
        DB[(SQLite Database)]
        SYNC[File Sync Service]
        
        API --> DB
        API --> SYNC
    end
    
    subgraph "WebContainer Runtime"
        NODE[Node.js Process]
        VITE[Vite Dev Server]
        CLAUDE[Claude CLI]
        
        WC --> NODE
        NODE --> VITE
        NODE --> CLAUDE
    end
    
    UI <--> API
    WC <--> SYNC
    VITE --> PREVIEW[Live Preview]
```

### Component Interaction Flow

```mermaid
sequenceDiagram
    participant U as User
    participant UI as Frontend
    participant WC as WebContainer
    participant API as Backend API
    participant DB as Database
    participant C as Claude CLI

    U->>UI: Load prototype
    UI->>API: Get prototype data
    API->>DB: Query prototype
    DB-->>API: Return data
    API-->>UI: Prototype data
    
    UI->>WC: Initialize WebContainer
    WC->>WC: Boot Node.js runtime
    UI->>WC: Mount project files
    WC->>WC: Create file system
    WC->>WC: npm install
    WC->>WC: Start dev server
    WC-->>UI: Preview URL
    
    U->>UI: Request modification
    UI->>WC: Execute Claude command
    WC->>C: Run Claude CLI
    C->>WC: Modify files
    WC->>WC: Hot reload
    WC->>API: Sync file changes
    API->>DB: Store changes
```

## Data Architecture

### Database Schema Evolution

```sql
-- Enhanced prototypes table
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  component_code TEXT,          -- Legacy single-file support
  files_json TEXT,              -- Multi-file project structure
  dependencies_json TEXT,       -- package.json dependencies
  webcontainer_config TEXT,     -- WebContainer-specific settings
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- File change tracking
CREATE TABLE prototype_file_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prototype_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('create', 'update', 'delete')),
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
);

-- WebContainer performance metrics
CREATE TABLE webcontainer_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prototype_id TEXT NOT NULL,
  boot_time_ms INTEGER,
  install_time_ms INTEGER,
  first_render_ms INTEGER,
  memory_usage_mb INTEGER,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
);
```

### File System Structure

Each WebContainer instance uses a standardized project structure:

```
/project/
├── package.json              # Generated with real dependencies
├── vite.config.ts            # Vite configuration
├── tsconfig.json             # TypeScript configuration  
├── tailwind.config.js        # Tailwind CSS configuration
├── postcss.config.js         # PostCSS configuration
├── index.html                # Entry HTML file
├── src/
│   ├── main.tsx              # React entry point
│   ├── App.tsx               # Main component (from database)
│   ├── index.css             # Global styles with Tailwind
│   ├── components/           # Additional components
│   │   ├── ui/              # shadcn/ui components (as real files)
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   └── ...
│   │   └── custom/          # Prototype-specific components
│   └── lib/
│       ├── utils.ts         # Utility functions
│       └── api.ts           # API client helpers
├── node_modules/            # Real npm dependencies
└── .env                     # Environment variables
```

## WebContainer Integration Patterns

### 1. WebContainer Lifecycle Management

```typescript
interface WebContainerLifecycle {
  // Boot WebContainer with optimized settings
  boot(): Promise<WebContainer>;
  
  // Mount project files from database
  mount(prototype: PrototypeData): Promise<void>;
  
  // Install dependencies with caching
  installDependencies(): Promise<void>;
  
  // Start development server
  startDevServer(): Promise<string>;
  
  // Handle hot reloading
  watchFiles(): void;
  
  // Cleanup resources
  teardown(): Promise<void>;
}
```

### 2. File Synchronization Architecture

```typescript
interface FileSyncStrategy {
  // Real-time file watching
  watchFiles(callback: (path: string, content: string) => void): void;
  
  // Batch synchronization to database
  syncToDatabase(interval: number): void;
  
  // Handle conflict resolution
  resolveConflicts(localFiles: FileMap, remoteFiles: FileMap): FileMap;
  
  // Export project for persistence
  exportProject(): Promise<ProjectSnapshot>;
}
```

### 3. Claude CLI Integration

```typescript
interface ClaudeIntegration {
  // Install Claude CLI in WebContainer
  installClaude(): Promise<void>;
  
  // Execute Claude commands
  executeCommand(command: string): Promise<CommandResult>;
  
  // Stream command output
  streamOutput(callback: (data: string) => void): void;
  
  // Handle file modifications
  onFileChange(callback: (path: string, content: string) => void): void;
}
```

## Performance Architecture

### Optimization Strategies

1. **WebContainer Pooling**
   ```typescript
   class WebContainerPool {
     private available: WebContainer[] = [];
     private active: Map<string, WebContainer> = new Map();
     
     async acquire(prototypeId: string): Promise<WebContainer> {
       // Reuse existing container or create new one
     }
     
     async release(prototypeId: string): Promise<void> {
       // Return container to pool for reuse
     }
   }
   ```

2. **Dependency Caching**
   ```typescript
   class DependencyCache {
     // Pre-install common dependencies
     async warmCache(): Promise<void>;
     
     // Reuse node_modules across prototypes
     async linkDependencies(container: WebContainer): Promise<void>;
   }
   ```

3. **Incremental File Updates**
   ```typescript
   class IncrementalSync {
     // Only sync changed files
     async syncChanges(diff: FileDiff[]): Promise<void>;
     
     // Use file hashing for change detection
     detectChanges(oldFiles: FileMap, newFiles: FileMap): FileDiff[];
   }
   ```

### Performance Monitoring

```typescript
interface PerformanceMetrics {
  bootTime: number;           // WebContainer initialization time
  installTime: number;       // npm install duration
  firstRenderTime: number;   // Time to first visual render
  memoryUsage: number;       // Peak memory consumption
  fileChangeLatency: number; // File update response time
}
```

## Security Architecture

### Sandboxing Strategy

1. **Browser Sandboxing**
   - WebContainer runs in browser security context
   - No access to host file system
   - Network requests controlled by browser policies

2. **Process Isolation**
   ```typescript
   interface SecurityPolicy {
     // Restrict available commands
     allowedCommands: string[];
     
     // Limit resource usage
     maxMemoryMB: number;
     maxCPUPercent: number;
     
     // Control network access
     allowedDomains: string[];
   }
   ```

3. **Code Execution Limits**
   ```typescript
   class ExecutionLimiter {
     // Timeout for long-running processes
     setExecutionTimeout(ms: number): void;
     
     // Monitor resource usage
     trackResourceUsage(): ResourceMetrics;
     
     // Kill runaway processes
     terminateProcess(processId: string): void;
   }
   ```

## Error Handling Architecture

### Error Categories

1. **WebContainer Boot Failures**
   ```typescript
   enum WebContainerError {
     BOOT_FAILED = 'webcontainer_boot_failed',
     MOUNT_FAILED = 'filesystem_mount_failed',
     INSTALL_FAILED = 'dependency_install_failed',
     SERVER_START_FAILED = 'dev_server_start_failed'
   }
   ```

2. **Runtime Errors**
   ```typescript
   interface RuntimeErrorHandler {
     // Handle compile errors
     onCompileError(error: CompileError): void;
     
     // Handle runtime exceptions
     onRuntimeError(error: RuntimeError): void;
     
     // Handle network failures
     onNetworkError(error: NetworkError): void;
   }
   ```

3. **Recovery Strategies**
   ```typescript
   class ErrorRecovery {
     // Retry with exponential backoff
     async retryWithBackoff<T>(operation: () => Promise<T>): Promise<T>;
     
     // Fallback to Sandpack
     async fallbackToSandpack(prototypeId: string): Promise<void>;
     
     // Reset WebContainer state
     async resetContainer(container: WebContainer): Promise<void>;
   }
   ```

## Deployment Architecture

### Production Considerations

1. **Cross-Origin Isolation**
   ```nginx
   # Required headers for WebContainer deployment
   add_header Cross-Origin-Opener-Policy same-origin;
   add_header Cross-Origin-Embedder-Policy require-corp;
   add_header Cross-Origin-Resource-Policy cross-origin;
   ```

2. **CDN Configuration**
   ```typescript
   interface CDNConfig {
     // Cache WebContainer runtime files
     cacheWebAssembly: boolean;
     
     // Preload common dependencies
     preloadPackages: string[];
     
     // Edge location routing
     routingStrategy: 'nearest' | 'performance';
   }
   ```

3. **Monitoring Integration**
   ```typescript
   interface ProductionMonitoring {
     // Track WebContainer success rates
     trackBootSuccessRate(): void;
     
     // Monitor performance metrics
     collectPerformanceData(): void;
     
     // Alert on failures
     alertOnThreshold(metric: string, threshold: number): void;
   }
   ```

## Migration Architecture

### Phased Migration Strategy

```typescript
interface MigrationPlan {
  // Phase 1: Parallel deployment
  enableFeatureFlag(): void;
  deployWebContainerComponent(): void;
  
  // Phase 2: Gradual rollout  
  migratePrototype(id: string): Promise<void>;
  validateMigration(id: string): Promise<boolean>;
  
  // Phase 3: Complete cutover
  deprecateSandpack(): void;
  cleanupLegacyCode(): void;
}
```

### Data Migration

```typescript
class PrototypeMigrator {
  // Convert Sandpack format to WebContainer
  async migratePrototype(prototypeId: string): Promise<void> {
    const prototype = await this.loadPrototype(prototypeId);
    const webcontainerFiles = await this.transformFiles(prototype);
    await this.saveWebContainerFormat(prototypeId, webcontainerFiles);
  }
  
  // Validate migration success
  async validateMigration(prototypeId: string): Promise<boolean> {
    // Compare rendering results between Sandpack and WebContainer
  }
}
```

## Testing Architecture

### Testing Strategy

1. **Unit Tests**
   ```typescript
   describe('WebContainer Integration', () => {
     test('should boot WebContainer successfully');
     test('should mount project files correctly');
     test('should handle file synchronization');
     test('should execute Claude commands');
   });
   ```

2. **Integration Tests**
   ```typescript
   describe('End-to-End Prototype Rendering', () => {
     test('should render prototype in WebContainer');
     test('should sync changes to database');
     test('should handle real-time collaboration');
   });
   ```

3. **Performance Tests**
   ```typescript
   describe('Performance Benchmarks', () => {
     test('WebContainer vs Sandpack boot time');
     test('Memory usage comparison');
     test('File sync latency measurement');
   });
   ```

## Future Architecture Considerations

### Extensibility

1. **Plugin System**
   ```typescript
   interface WebContainerPlugin {
     name: string;
     install(container: WebContainer): Promise<void>;
     execute(command: string, args: string[]): Promise<any>;
   }
   ```

2. **Custom Runtime Support**
   ```typescript
   interface RuntimeProvider {
     // Support for Python, Node.js, Deno, etc.
     createRuntime(type: 'node' | 'python' | 'deno'): Promise<Runtime>;
   }
   ```

3. **Collaboration Features**
   ```typescript
   interface CollaborationLayer {
     // Real-time multi-user editing
     enableCollaboration(prototypeId: string): void;
     
     // Operational transforms for conflict resolution
     applyOperation(operation: Operation): void;
   }
   ```

## Success Metrics

### Key Performance Indicators

- **Boot Time**: < 3 seconds for WebContainer initialization
- **Memory Usage**: < 150MB per active WebContainer
- **Success Rate**: > 99% successful WebContainer boots
- **File Sync Latency**: < 500ms for file changes
- **Migration Coverage**: 100% of existing prototypes migrated

### Monitoring Dashboards

1. **Performance Dashboard**: Boot times, memory usage, error rates
2. **Usage Dashboard**: Active WebContainers, prototype creation rates
3. **Migration Dashboard**: Migration progress, validation results

This architecture provides a robust foundation for migrating to WebContainers while maintaining performance, reliability, and extensibility for future enhancements.