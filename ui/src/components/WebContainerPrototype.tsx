'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WebContainer } from '@webcontainer/api';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';

interface ViewportSize {
  width: number;
  height: number;
}

interface WebContainerPrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
}

// Global WebContainer instance management
let globalWebContainer: WebContainer | null = null;
let initializationPromise: Promise<WebContainer> | null = null;

async function getWebContainerInstance(): Promise<WebContainer> {
  // If already initializing, wait for that to complete
  if (initializationPromise) {
    return initializationPromise;
  }
  
  // If already initialized, return existing instance
  if (globalWebContainer) {
    return globalWebContainer;
  }
  
  // Start initialization
  initializationPromise = WebContainer.boot().then(container => {
    globalWebContainer = container;
    initializationPromise = null;
    return container;
  }).catch(error => {
    initializationPromise = null;
    throw error;
  });
  
  return initializationPromise;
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
  const initializingRef = useRef(false);

  useEffect(() => {
    async function initWebContainer() {
      // Prevent multiple initializations
      if (initializingRef.current) {
        return;
      }
      initializingRef.current = true;
      
      try {
        // Get or create WebContainer instance
        const container = await getWebContainerInstance();
        setWebcontainer(container);

        // Load prototype data
        const prototype = await apiClient.getPrototype(prototypeId);
        
        // Mount file system (this will replace previous files)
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
      } finally {
        initializingRef.current = false;
      }
    }

    initWebContainer();
    
    // Don't teardown on unmount since other components might be using it
    return () => {
      // Component cleanup but keep WebContainer alive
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

async function mountPrototypeFiles(
  container: WebContainer, 
  prototype: PrototypeData
) {
  // Create project structure
  const files = await createProjectStructure(prototype);
  
  // Validate file structure before mounting
  console.log('Files structure to mount:', Object.keys(files));
  
  try {
    // Mount the file system
    await container.mount(files);
    console.log('Successfully mounted files to WebContainer');
  } catch (error) {
    console.error('Failed to mount files:', error);
    console.log('File structure that failed:', files);
    throw error;
  }
}

async function createProjectStructure(prototype: PrototypeData) {
  // Default project template with correct WebContainer format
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
    'tailwind.config.js': {
      file: {
        contents: `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}`
      }
    },
    'postcss.config.js': {
      file: {
        contents: `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}`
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
    try {
      const additionalFiles = JSON.parse(prototype.files_json);
      console.log('Additional files from database:', additionalFiles);
      mergeFiles(files, additionalFiles);
    } catch (error) {
      console.error('Failed to parse files_json:', error);
    }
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

function mergeFiles(baseFiles: any, additionalFiles: any) {
  // Convert additional files to proper WebContainer format
  Object.keys(additionalFiles).forEach(filePath => {
    const content = additionalFiles[filePath];
    
    // Skip invalid content
    if (!content || (typeof content !== 'string' && typeof content !== 'object')) {
      console.warn('Skipping invalid file content for:', filePath);
      return;
    }
    
    // Handle nested paths like "components/messagelist.tsx"
    if (filePath.includes('/')) {
      createNestedPath(baseFiles, filePath, content);
    } else {
      // Handle root level files
      if (typeof content === 'string') {
        baseFiles[filePath] = {
          file: {
            contents: content
          }
        };
      } else if (content && typeof content === 'object' && content.file) {
        baseFiles[filePath] = content;
      } else if (content && typeof content === 'object' && content.directory) {
        baseFiles[filePath] = content;
      }
    }
  });
}

function createNestedPath(baseFiles: any, filePath: string, content: string | object) {
  const pathParts = filePath.split('/');
  const fileName = pathParts.pop()!;
  
  // Navigate/create directory structure
  let current = baseFiles;
  for (const part of pathParts) {
    if (!current[part]) {
      current[part] = {
        directory: {}
      };
    }
    current = current[part].directory;
  }
  
  // Add the file at the final location
  if (typeof content === 'string') {
    current[fileName] = {
      file: {
        contents: content
      }
    };
  } else if (content && typeof content === 'object' && content.file) {
    current[fileName] = content;
  }
}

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
  try {
    // Kill any existing dev server process
    await container.spawn('pkill', ['-f', 'vite']);
  } catch (e) {
    // Ignore error if no process to kill
  }

  // Start the development server
  const serverProcess = await container.spawn('npm', ['run', 'dev']);
  
  // Stream server output
  serverProcess.output.pipeTo(new WritableStream({
    write(data) {
      console.log('dev server:', data);
    }
  }));

  // Wait for server to be ready
  return new Promise((resolve) => {
    container.on('server-ready', (port, url) => {
      console.log('Server ready on:', url);
      resolve(url);
    });
    
    // Fallback timeout in case server-ready event doesn't fire
    setTimeout(() => {
      resolve('http://localhost:3000');
    }, 15000);
  });
}