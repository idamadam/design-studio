# WebContainers Integration Guide

**Status**: Implementation Ready  
**Date**: 2025-01-28  
**Related**: ADR-006 WebContainers Migration

## Overview

This guide provides detailed implementation steps for migrating from Sandpack to WebContainers, enabling true Node.js runtime in the browser for Design Studio prototypes.

## Prerequisites

### Browser Support
- **Chrome/Chromium**: Full support (recommended for development)
- **Firefox**: Beta support (test thoroughly)
- **Safari**: Beta support on macOS 16.4+
- **Cross-Origin Isolation**: Required headers for some deployments

### Dependencies
```bash
npm install @webcontainer/api
npm uninstall @codesandbox/sandpack-react  # After migration complete
```

## Implementation Phases

## Phase 1: Foundation Setup

### 1.1 Create WebContainer Component

Create `ui/src/components/WebContainerPrototype.tsx`:

```typescript
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WebContainer } from '@webcontainer/api';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';

interface WebContainerPrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
}

export default function WebContainerPrototype({ 
  prototypeId, 
  viewport 
}: WebContainerPrototypeProps) {
  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null);
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    async function initWebContainer() {
      try {
        // Boot WebContainer
        const container = await WebContainer.boot();
        setWebcontainer(container);

        // Load prototype data
        const prototype = await apiClient.getPrototype(prototypeId);
        
        // Mount file system
        await mountPrototypeFiles(container, prototype);
        
        // Install dependencies
        await installDependencies(container);
        
        // Start dev server
        const serverUrl = await startDevServer(container);
        setUrl(serverUrl);
        
        setLoading(false);
      } catch (err) {
        console.error('WebContainer initialization failed:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoading(false);
      }
    }

    initWebContainer();
    
    return () => {
      webcontainer?.teardown();
    };
  }, [prototypeId]);

  if (loading) {
    return <div className="flex items-center justify-center h-96">
      <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full" />
    </div>;
  }

  if (error) {
    return <div className="text-red-600 p-4 border border-red-200 rounded">
      Error: {error}
    </div>;
  }

  return (
    <div className="w-full h-full min-h-[600px]">
      <iframe
        ref={iframeRef}
        src={url}
        className="w-full h-full border-0"
        style={{ minHeight: '600px' }}
      />
    </div>
  );
}
```

### 1.2 File System Operations

Add helper functions to the component:

```typescript
async function mountPrototypeFiles(
  container: WebContainer, 
  prototype: PrototypeData
) {
  // Create project structure
  const files = await createProjectStructure(prototype);
  
  // Mount the file system
  await container.mount(files);
}

async function createProjectStructure(prototype: PrototypeData) {
  // Default project template
  const files = {
    'package.json': {
      file: {
        contents: JSON.stringify({
          name: 'design-studio-prototype',
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
            preview: 'vite preview'
          },
          dependencies: {
            'react': '^18.2.0',
            'react-dom': '^18.2.0',
            '@radix-ui/react-slot': '^1.0.2',
            'class-variance-authority': '^0.7.0',
            'clsx': '^2.0.0',
            'lucide-react': '^0.300.0',
            'tailwind-merge': '^2.0.0'
          },
          devDependencies: {
            '@types/react': '^18.2.0',
            '@types/react-dom': '^18.2.0',
            '@vitejs/plugin-react': '^4.0.0',
            'autoprefixer': '^10.4.0',
            'postcss': '^8.4.0',
            'tailwindcss': '^3.3.0',
            'typescript': '^5.0.0',
            'vite': '^5.0.0'
          }
        }, null, 2)
      }
    },
    'vite.config.ts': {
      file: {
        contents: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true
  }
});`
      }
    },
    'src': {
      directory: {
        'App.tsx': {
          file: {
            contents: transformPrototypeCode(prototype.component_code)
          }
        },
        'main.tsx': {
          file: {
            contents: `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);`
          }
        },
        'index.css': {
          file: {
            contents: '@tailwind base;\n@tailwind components;\n@tailwind utilities;'
          }
        }
      }
    },
    'index.html': {
      file: {
        contents: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Design Studio Prototype</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>`
      }
    }
  };

  // Add multi-file support if available
  if (prototype.files_json) {
    const additionalFiles = JSON.parse(prototype.files_json);
    mergeFiles(files, additionalFiles);
  }

  return files;
}

function transformPrototypeCode(code: string): string {
  // Minimal transformation - mostly just import path fixes
  return code
    .replace(/"use client";\s*\n/g, '')
    .replace(/import { ([^}]+) } from "@\/components\/ui\/([^"]+)";/g, 
      (_, imports, component) => `import { ${imports} } from "./components/ui/${component}";`);
}
```

### 1.3 Development Server Management

```typescript
async function installDependencies(container: WebContainer) {
  const installProcess = await container.spawn('npm', ['install']);
  
  // Stream install progress
  installProcess.output.pipeTo(new WritableStream({
    write(data) {
      console.log('npm install:', data);
    }
  }));

  const exitCode = await installProcess.exit;
  if (exitCode !== 0) {
    throw new Error(`npm install failed with exit code ${exitCode}`);
  }
}

async function startDevServer(container: WebContainer): Promise<string> {
  // Start the development server
  const serverProcess = await container.spawn('npm', ['run', 'dev']);
  
  // Stream server output
  serverProcess.output.pipeTo(new WritableStream({
    write(data) {
      console.log('dev server:', data);
    }
  }));

  // Wait for server to be ready and return URL
  container.on('server-ready', (port, url) => {
    return url;
  });

  // Return a default URL (will be updated when server is ready)
  return 'http://localhost:3000';
}
```

## Phase 2: File Management System

### 2.1 Database Schema Extension

Update your database schema to support multi-file prototypes:

```sql
-- Add to existing prototypes table
ALTER TABLE prototypes ADD COLUMN files_json TEXT;
ALTER TABLE prototypes ADD COLUMN dependencies_json TEXT;
ALTER TABLE prototypes ADD COLUMN webcontainer_config TEXT;

-- Create file change history table
CREATE TABLE prototype_file_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prototype_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content TEXT NOT NULL,
  change_type TEXT NOT NULL, -- 'create', 'update', 'delete'
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
);
```

### 2.2 File Synchronization Service

Create `ui/src/lib/webcontainer-sync.ts`:

```typescript
import { WebContainer } from '@webcontainer/api';
import { apiClient } from './simple-api-client';

export class WebContainerSync {
  private container: WebContainer;
  private prototypeId: string;
  private syncInterval: NodeJS.Timeout | null = null;

  constructor(container: WebContainer, prototypeId: string) {
    this.container = container;
    this.prototypeId = prototypeId;
  }

  startSync() {
    // Watch for file changes
    this.container.fs.watch('.', { recursive: true }, (eventType, filename) => {
      if (filename) {
        this.handleFileChange(eventType, filename);
      }
    });

    // Periodic full sync
    this.syncInterval = setInterval(() => {
      this.syncToDatabase();
    }, 30000); // Every 30 seconds
  }

  stopSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  private async handleFileChange(eventType: string, filename: string) {
    try {
      if (eventType === 'change') {
        const content = await this.container.fs.readFile(filename, 'utf-8');
        await this.saveFileChange(filename, content, 'update');
      }
    } catch (error) {
      console.error('Failed to handle file change:', error);
    }
  }

  private async saveFileChange(
    filePath: string, 
    content: string, 
    changeType: 'create' | 'update' | 'delete'
  ) {
    // Save individual file changes for real-time updates
    await apiClient.saveFileChange({
      prototypeId: this.prototypeId,
      filePath,
      content,
      changeType
    });
  }

  private async syncToDatabase() {
    try {
      // Export entire project structure
      const projectFiles = await this.exportProject();
      
      // Update database with current state
      await apiClient.updatePrototypeFiles(this.prototypeId, {
        files_json: JSON.stringify(projectFiles),
        dependencies_json: await this.container.fs.readFile('package.json', 'utf-8')
      });
    } catch (error) {
      console.error('Failed to sync to database:', error);
    }
  }

  private async exportProject(): Promise<Record<string, string>> {
    const files: Record<string, string> = {};
    
    async function walkDirectory(path: string = '.') {
      const entries = await this.container.fs.readdir(path, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path === '.' ? entry.name : `${path}/${entry.name}`;
        
        if (entry.isDirectory() && entry.name !== 'node_modules') {
          await walkDirectory(fullPath);
        } else if (entry.isFile()) {
          files[fullPath] = await this.container.fs.readFile(fullPath, 'utf-8');
        }
      }
    }
    
    await walkDirectory.call(this);
    return files;
  }
}
```

## Phase 3: Claude Integration

### 3.1 Claude CLI in WebContainer

Enable direct Claude execution within WebContainer:

```typescript
export class ClaudeWebContainerIntegration {
  private container: WebContainer;

  constructor(container: WebContainer) {
    this.container = container;
  }

  async installClaude() {
    // Install Claude CLI in the WebContainer
    const installProcess = await this.container.spawn('npm', [
      'install', '@anthropic-ai/claude-agent-sdk', '--global'
    ]);
    
    const exitCode = await installProcess.exit;
    if (exitCode !== 0) {
      throw new Error('Failed to install Claude CLI');
    }
  }

  async executeClaudeCommand(command: string): Promise<string> {
    const process = await this.container.spawn('claude', command.split(' '));
    
    let output = '';
    process.output.pipeTo(new WritableStream({
      write(data) {
        output += data;
      }
    }));

    await process.exit;
    return output;
  }

  async modifyPrototype(instruction: string): Promise<void> {
    // Use Claude to modify files directly in WebContainer
    const command = `claude modify "${instruction}" --target ./src/App.tsx`;
    await this.executeClaudeCommand(command);
  }
}
```

### 3.2 Real-time Collaboration

Enable real-time file updates:

```typescript
export class RealtimeFileUpdates {
  private container: WebContainer;
  private websocket: WebSocket;

  constructor(container: WebContainer, websocketUrl: string) {
    this.container = container;
    this.websocket = new WebSocket(websocketUrl);
    this.setupWebSocket();
  }

  private setupWebSocket() {
    this.websocket.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      
      if (message.type === 'file_update') {
        await this.updateFile(message.filePath, message.content);
      }
    };
  }

  private async updateFile(filePath: string, content: string) {
    await this.container.fs.writeFile(filePath, content);
  }

  sendFileUpdate(filePath: string, content: string) {
    this.websocket.send(JSON.stringify({
      type: 'file_update',
      filePath,
      content
    }));
  }
}
```

## Phase 4: Migration Tools

### 4.1 Sandpack to WebContainer Migration

Create migration utility:

```typescript
export async function migrateSandpackToWebContainer(prototypeId: string) {
  const prototype = await apiClient.getPrototype(prototypeId);
  
  // Transform Sandpack format to WebContainer format
  const webcontainerFiles = {
    'src/App.tsx': transformSandpackCode(prototype.component_code),
    'package.json': generatePackageJson(prototype),
    'src/main.tsx': generateMainFile(),
    'index.html': generateIndexHtml(),
    'vite.config.ts': generateViteConfig()
  };

  // Update database
  await apiClient.updatePrototype(prototypeId, {
    files_json: JSON.stringify(webcontainerFiles),
    dependencies_json: JSON.stringify(generateDependencies(prototype))
  });
}

function transformSandpackCode(sandpackCode: string): string {
  return sandpackCode
    .replace(/"use client";\s*\n/g, '')
    .replace(/import { ([^}]+) } from "@\/components\/ui\/([^"]+)";/g, 
      (_, imports, component) => `import { ${imports} } from "../components/ui/${component}";`)
    .replace(/export default function \w+/g, 'export default function App');
}
```

### 4.2 Performance Optimization

Add optimization strategies:

```typescript
export class WebContainerOptimizer {
  static async optimizeForProduction(container: WebContainer) {
    // Pre-install common dependencies
    await container.spawn('npm', ['install', 'react', 'react-dom']);
    
    // Enable caching
    await container.fs.writeFile('.npmrc', 'cache-min=86400');
    
    // Configure TypeScript for faster compilation
    await container.fs.writeFile('tsconfig.json', JSON.stringify({
      compilerOptions: {
        skipLibCheck: true,
        noEmit: true,
        jsx: 'react-jsx'
      }
    }));
  }

  static async measurePerformance(container: WebContainer) {
    const startTime = performance.now();
    
    await container.spawn('npm', ['run', 'build']);
    
    const endTime = performance.now();
    return endTime - startTime;
  }
}
```

## Testing Strategy

### Unit Tests
```typescript
// Test WebContainer initialization
describe('WebContainerPrototype', () => {
  it('should initialize WebContainer successfully', async () => {
    const container = await WebContainer.boot();
    expect(container).toBeDefined();
    await container.teardown();
  });

  it('should mount prototype files correctly', async () => {
    const container = await WebContainer.boot();
    const prototype = mockPrototypeData();
    
    await mountPrototypeFiles(container, prototype);
    
    const appContent = await container.fs.readFile('src/App.tsx', 'utf-8');
    expect(appContent).toContain('export default function App');
    
    await container.teardown();
  });
});
```

### Integration Tests
- Test complete prototype rendering workflow
- Verify file synchronization with database
- Test Claude CLI integration
- Performance benchmarking against Sandpack

## Deployment Considerations

### Cross-Origin Isolation
Add required headers to your deployment:

```nginx
# nginx configuration
add_header Cross-Origin-Opener-Policy same-origin;
add_header Cross-Origin-Embedder-Policy require-corp;
```

### Browser Compatibility
Implement fallback for unsupported browsers:

```typescript
export function checkWebContainerSupport(): boolean {
  return 'WebAssembly' in window && 'SharedArrayBuffer' in window;
}

export function WebContainerOrFallback({ prototypeId }: Props) {
  if (checkWebContainerSupport()) {
    return <WebContainerPrototype prototypeId={prototypeId} />;
  } else {
    return <DatabasePrototype prototypeId={prototypeId} />; // Sandpack fallback
  }
}
```

## Monitoring and Debugging

### Performance Monitoring
```typescript
export class WebContainerMonitor {
  static trackInitializationTime(container: WebContainer) {
    const startTime = performance.now();
    
    container.on('boot', () => {
      const initTime = performance.now() - startTime;
      console.log(`WebContainer initialization: ${initTime}ms`);
    });
  }

  static trackMemoryUsage() {
    if ('memory' in performance) {
      const memInfo = (performance as any).memory;
      console.log('Memory usage:', {
        used: Math.round(memInfo.usedJSHeapSize / 1048576) + 'MB',
        total: Math.round(memInfo.totalJSHeapSize / 1048576) + 'MB'
      });
    }
  }
}
```

## Success Metrics

Track these metrics during and after migration:

1. **Performance**: Prototype load time < 3 seconds
2. **Reliability**: 99% successful WebContainer boots
3. **Feature Completeness**: 100% of Sandpack features working
4. **Developer Experience**: Reduced code complexity by 70%
5. **Claude Integration**: Direct AI code generation working

## Next Steps

After completing this integration:

1. **Advanced Features**: Add support for backend processes in WebContainer
2. **Collaboration**: Real-time multi-user editing
3. **Templates**: Pre-built project templates for common patterns
4. **Plugin System**: Extensible architecture for additional tools