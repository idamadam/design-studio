'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WebContainer } from '@webcontainer/api';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { ClaudeWebContainerIntegration } from '@/lib/claude-webcontainer';
import { secretStore } from '@/lib/secret-store';

interface ViewportSize {
  width: number;
  height: number;
}

interface WebContainerPrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
  apiKey?: string;
  onClaudeOutput?: (output: string) => void;
}

// Global WebContainer instance management with caching
let globalWebContainer: WebContainer | null = null;
let initializationPromise: Promise<WebContainer> | null = null;
let dependenciesInstalled = false;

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
  viewport,
  apiKey,
  onClaudeOutput
}: WebContainerPrototypeProps) {
  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null);
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claudeIntegration, setClaudeIntegration] = useState<ClaudeWebContainerIntegration | null>(null);
  const [claudeReady, setClaudeReady] = useState(false);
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

        // Store API key in secret store if provided
        if (apiKey) {
          secretStore.setSecret('ANTHROPIC_API_KEY', apiKey);
        }

        // Load prototype data
        const prototype = await apiClient.getPrototype(prototypeId);
        
        // Mount file system (this will replace previous files)
        await mountPrototypeFiles(container, prototype, apiKey);
        
        // Install dependencies (only if not already installed)
        if (!dependenciesInstalled) {
          await installDependencies(container);
          dependenciesInstalled = true;
        } else {
          console.log('📦 Using cached dependencies');
        }
        
        // Initialize Claude integration
        const claude = new ClaudeWebContainerIntegration(container);
        setClaudeIntegration(claude);
        
        // Set up Claude output forwarding
        if (onClaudeOutput) {
          claude.onFileChange((event) => {
            onClaudeOutput(`File ${event.type}: ${event.path}`);
          });
        }
        
        // Install Claude CLI if API key is available
        if (apiKey) {
          try {
            await claude.installClaude();
            setClaudeReady(true);
            onClaudeOutput?.('Claude CLI installed and ready');
          } catch (error) {
            console.error('Failed to install Claude CLI:', error);
            onClaudeOutput?.(`Claude CLI installation failed: ${error}`);
          }
        }
        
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
      claudeIntegration?.destroy();
    };
  }, [prototypeId]);

  // Effect to handle API key changes
  useEffect(() => {
    if (apiKey && claudeIntegration && !claudeReady) {
      secretStore.setSecret('ANTHROPIC_API_KEY', apiKey);
      
      claudeIntegration.installClaude()
        .then(() => {
          setClaudeReady(true);
          onClaudeOutput?.('Claude CLI installed and ready');
        })
        .catch((error) => {
          console.error('Failed to install Claude CLI:', error);
          onClaudeOutput?.(`Claude CLI installation failed: ${error}`);
        });
    }
  }, [apiKey, claudeIntegration, claudeReady, onClaudeOutput]);

  // Expose Claude integration methods
  const executeClaudeCommand = async (command: string) => {
    if (!claudeIntegration) {
      throw new Error('Claude integration not initialized');
    }
    
    return claudeIntegration.executeClaudeCommand(command, onClaudeOutput);
  };

  // Attach methods to window for external access (for testing/debugging)
  useEffect(() => {
    if (typeof window !== 'undefined' && claudeIntegration) {
      (window as any).claudeWebContainer = {
        executeCommand: executeClaudeCommand,
        modifyFile: claudeIntegration.modifyFile.bind(claudeIntegration),
        createFile: claudeIntegration.createFile.bind(claudeIntegration),
        askQuestion: claudeIntegration.askQuestion.bind(claudeIntegration),
        readFile: claudeIntegration.readFile.bind(claudeIntegration),
        writeFile: claudeIntegration.writeFile.bind(claudeIntegration),
        isReady: claudeReady
      };
    }
  }, [claudeIntegration, claudeReady]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full" />
        <div className="text-center">
          <p className="text-lg font-medium text-neutral-900">Setting up WebContainer</p>
          <p className="text-sm text-neutral-600 mt-1">
            Installing dependencies... This takes 2-3 minutes ⏳
          </p>
          <p className="text-xs text-neutral-500 mt-2">
            WebContainers run a full Node.js environment in your browser
          </p>
        </div>
      </div>
    );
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

function createShadcnComponents(): Record<string, any> {
  // Core shadcn/ui components with essential functionality
  return {
    'button.tsx': {
      file: {
        contents: `import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline: "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }`
      }
    },
    'input.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }`
      }
    },
    'card.tsx': {
      file: {
        contents: `import * as React from "react"
import { cn } from "@/lib/utils"

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-xl border bg-card text-card-foreground shadow",
      className
    )}
    {...props}
  />
))
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn("font-semibold leading-none tracking-tight", className)}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }`
      }
    }
  };
}

async function mountPrototypeFiles(
  container: WebContainer, 
  prototype: PrototypeData,
  apiKey?: string
) {
  // Create project structure
  const files = await createProjectStructure(prototype, apiKey);
  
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

async function createProjectStructure(prototype: PrototypeData, apiKey?: string) {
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
            '@anthropic-ai/claude-code': '^1.0.56',
            '@radix-ui/react-accordion': '^1.2.11',
            '@radix-ui/react-alert-dialog': '^1.1.14',
            '@radix-ui/react-aspect-ratio': '^1.1.7',
            '@radix-ui/react-avatar': '^1.1.10',
            '@radix-ui/react-checkbox': '^1.3.2',
            '@radix-ui/react-collapsible': '^1.1.11',
            '@radix-ui/react-context-menu': '^2.2.15',
            '@radix-ui/react-dialog': '^1.1.14',
            '@radix-ui/react-dropdown-menu': '^2.1.15',
            '@radix-ui/react-hover-card': '^1.1.14',
            '@radix-ui/react-label': '^2.1.7',
            '@radix-ui/react-menubar': '^1.1.15',
            '@radix-ui/react-navigation-menu': '^1.2.13',
            '@radix-ui/react-popover': '^1.1.14',
            '@radix-ui/react-progress': '^1.1.7',
            '@radix-ui/react-radio-group': '^1.3.7',
            '@radix-ui/react-scroll-area': '^1.2.9',
            '@radix-ui/react-select': '^2.2.5',
            '@radix-ui/react-separator': '^1.1.7',
            '@radix-ui/react-slider': '^1.3.5',
            '@radix-ui/react-slot': '^1.2.3',
            '@radix-ui/react-switch': '^1.2.5',
            '@radix-ui/react-tabs': '^1.1.12',
            '@radix-ui/react-toggle': '^1.1.9',
            '@radix-ui/react-toggle-group': '^1.1.10',
            '@radix-ui/react-tooltip': '^1.2.7',
            'class-variance-authority': '^0.7.1',
            'clsx': '^2.1.1',
            'cmdk': '^1.1.1',
            'date-fns': '^4.1.0',
            'embla-carousel-react': '^8.6.0',
            'input-otp': '^1.4.2',
            'lucide-react': '^0.525.0',
            'next': '15.4.1',
            'next-themes': '^0.4.6',
            'react-day-picker': '^9.7.2',
            'react-hook-form': '^7.56.0',
            'react-resizable-panels': '^2.2.4',
            'recharts': '^2.15.0',
            'sonner': '^1.7.5',
            'tailwind-merge': '^2.8.0',
            'tailwindcss-animate': '^1.0.7',
            'vaul': '^1.1.3',
            'zod': '^3.25.2'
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
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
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
        },
        'lib': {
          directory: {
            'utils.ts': {
              file: {
                contents: `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`
              }
            }
          }
        },
        'components': {
          directory: {
            'ui': {
              directory: createShadcnComponents()
            }
          }
        }
      }
    },
    'tsconfig.json': {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            target: "ES2020",
            useDefineForClassFields: true,
            lib: ["ES2020", "DOM", "DOM.Iterable"],
            module: "ESNext",
            skipLibCheck: true,
            moduleResolution: "bundler",
            allowImportingTsExtensions: true,
            resolveJsonModule: true,
            isolatedModules: true,
            noEmit: true,
            jsx: "react-jsx",
            strict: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            noFallthroughCasesInSwitch: true,
            baseUrl: ".",
            paths: {
              "@/*": ["./src/*"]
            }
          },
          include: ["src"],
          references: [{ path: "./tsconfig.node.json" }]
        }, null, 2)
      }
    },
    'tsconfig.node.json': {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            composite: true,
            skipLibCheck: true,
            module: "ESNext",
            moduleResolution: "bundler",
            allowSyntheticDefaultImports: true
          },
          include: ["vite.config.ts"]
        }, null, 2)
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

  // Add API key via .env file if provided
  if (apiKey) {
    files['.env'] = {
      file: {
        contents: `ANTHROPIC_API_KEY=${apiKey}\nNODE_ENV=development`
      }
    };
    
    // Add .env to .gitignore
    files['.gitignore'] = {
      file: {
        contents: '.env\nnode_modules/\ndist/\n.DS_Store\n*.log'
      }
    };
  }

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
  console.log('Installing dependencies... This may take 2-3 minutes in WebContainers');
  
  // Use npm ci for faster installs and add performance flags
  const installProcess = await container.spawn('npm', [
    'install', 
    '--prefer-offline',
    '--no-audit',
    '--no-fund',
    '--legacy-peer-deps'
  ]);
  
  // Stream install progress with minimal logging
  let installOutput = '';
  installProcess.output.pipeTo(new WritableStream({
    write(data) {
      installOutput += data;
      // Only log important messages, not every package
      if (data.includes('added') || data.includes('packages') || data.includes('vulnerabilities')) {
        console.log('📦', data.trim());
      }
    }
  }));

  const exitCode = await installProcess.exit;
  if (exitCode !== 0) {
    throw new Error(`npm install failed with exit code ${exitCode}`);
  }
  
  console.log('✅ Dependencies installed successfully');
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
  
  // Stream server output with filtered logging
  serverProcess.output.pipeTo(new WritableStream({
    write(data) {
      // Only log server startup and important messages, not hot reload spam
      if (data.includes('Local:') || data.includes('ready') || data.includes('compiled') || data.includes('error')) {
        console.log('🚀 dev server:', data.trim());
      }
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