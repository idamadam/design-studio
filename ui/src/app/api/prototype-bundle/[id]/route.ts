import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { apiClient } from '@/lib/simple-api-client';
import * as esbuild from 'esbuild-wasm';
import fs from 'fs/promises';
import path from 'path';

// Initialize esbuild once
let esbuildInitialized = false;

async function initializeEsbuild() {
  if (!esbuildInitialized) {
    await esbuild.initialize({
      wasmURL: 'https://unpkg.com/esbuild-wasm@0.19.11/esbuild.wasm',
    });
    esbuildInitialized = true;
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // Check authentication
    const { userId } = await auth();
    
    if (!userId) {
      return new NextResponse('Authentication required', { status: 401 });
    }

    const { id } = await params;
    const prototype = await apiClient.getPrototype(id);
    
    if (!prototype) {
      return new NextResponse('Prototype not found', { status: 404 });
    }

    // Initialize esbuild
    await initializeEsbuild();

    // Create a virtual file system for esbuild
    const files: Record<string, string> = {};
    
    // Add the main component
    files['main.tsx'] = `
import React from 'react';
import ReactDOM from 'react-dom/client';
${prototype.component_code}

// Get the default export
const Component = (function() {
  const exports = {};
  ${prototype.component_code.replace(/export\s+default\s+/, 'exports.default = ')}
  return exports.default;
})();

// Render the component
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(React.createElement(Component));
`;

    // Add additional files if any
    if (prototype.files_json) {
      const additionalFiles = JSON.parse(prototype.files_json);
      for (const [filePath, content] of Object.entries(additionalFiles)) {
        if (filePath.endsWith('.tsx') || filePath.endsWith('.ts') || filePath.endsWith('.jsx') || filePath.endsWith('.js')) {
          files[filePath] = content as string;
        }
      }
    }

    // Create a plugin to resolve imports
    const resolvePlugin: esbuild.Plugin = {
      name: 'resolve-imports',
      setup(build) {
        // Resolve React and ReactDOM
        build.onResolve({ filter: /^react(-dom)?$/ }, args => ({
          path: args.path,
          namespace: 'react',
        }));

        // Resolve shadcn/ui components
        build.onResolve({ filter: /^@\/components\/ui\// }, args => ({
          path: args.path,
          namespace: 'shadcn',
        }));

        // Resolve lucide-react
        build.onResolve({ filter: /^lucide-react$/ }, args => ({
          path: args.path,
          namespace: 'lucide',
        }));

        // Resolve local files
        build.onResolve({ filter: /^\./ }, args => {
          const resolvedPath = path.join(path.dirname(args.importer), args.path);
          return { path: resolvedPath, namespace: 'file' };
        });

        // Load React/ReactDOM as external globals
        build.onLoad({ filter: /.*/, namespace: 'react' }, args => ({
          contents: args.path === 'react' 
            ? 'module.exports = window.React;' 
            : 'module.exports = window.ReactDOM;',
          loader: 'js',
        }));

        // Load shadcn components as simplified implementations
        build.onLoad({ filter: /.*/, namespace: 'shadcn' }, args => {
          const componentName = args.path.split('/').pop()?.replace('.tsx', '');
          return {
            contents: getShadcnComponent(componentName || ''),
            loader: 'tsx',
          };
        });

        // Load lucide-react icons
        build.onLoad({ filter: /.*/, namespace: 'lucide' }, args => ({
          contents: `
            export const Sparkles = (props) => window.React.createElement('svg', {
              ...props,
              xmlns: 'http://www.w3.org/2000/svg',
              width: 24,
              height: 24,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 2,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            }, [
              window.React.createElement('path', { key: 1, d: 'M9 3l2 2-2 2' }),
              window.React.createElement('path', { key: 2, d: 'M15 9l2 2-2 2' }),
              window.React.createElement('path', { key: 3, d: 'M3 15l2 2-2 2' }),
              window.React.createElement('path', { key: 4, d: 'M9 21l2-2 2 2' }),
            ]);
            
            // Add other commonly used icons
            export const Mail = (props) => window.React.createElement('svg', props);
            export const Lock = (props) => window.React.createElement('svg', props);
            export const User = (props) => window.React.createElement('svg', props);
            export const Check = (props) => window.React.createElement('svg', props);
            export const X = (props) => window.React.createElement('svg', props);
            export const ChevronDown = (props) => window.React.createElement('svg', props);
            export const ArrowRight = (props) => window.React.createElement('svg', props);
          `,
          loader: 'tsx',
        }));

        // Load local files
        build.onLoad({ filter: /.*/, namespace: 'file' }, args => {
          const content = files[args.path];
          return content 
            ? { contents: content, loader: 'tsx' }
            : { contents: '', loader: 'tsx' };
        });
      },
    };

    // Bundle the code
    const result = await esbuild.build({
      stdin: {
        contents: files['main.tsx'],
        loader: 'tsx',
        resolveDir: '.',
      },
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: 'es2020',
      plugins: [resolvePlugin],
      write: false,
      minify: false,
    });

    const bundledCode = result.outputFiles?.[0]?.text || '';

    // Generate the HTML
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${prototype.title || 'Prototype'}</title>
  
  <!-- React -->
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  
  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>
  
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body>
  <div id="root">Loading...</div>
  
  <script>
    // Execute the bundled code
    ${bundledCode}
  </script>
</body>
</html>`;

    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });

  } catch (error) {
    console.error('Error generating prototype bundle:', error);
    return new NextResponse('Error generating prototype', { status: 500 });
  }
}

// Helper function to generate shadcn component code
function getShadcnComponent(name: string): string {
  const components: Record<string, string> = {
    button: `
      export const Button = React.forwardRef((props, ref) => {
        const { className = '', variant = 'default', size = 'default', children, ...rest } = props;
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
        return React.createElement('button', { ref, className: classes, ...rest }, children);
      });
      Button.displayName = 'Button';
    `,
    input: `
      export const Input = React.forwardRef((props, ref) => {
        const { className = '', ...rest } = props;
        const classes = 'flex h-9 w-full rounded-md border border-gray-300 bg-white px-3 py-1 text-sm transition-colors placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ' + className;
        return React.createElement('input', { ref, className: classes, ...rest });
      });
      Input.displayName = 'Input';
    `,
    card: `
      export const Card = React.forwardRef((props, ref) => {
        const { className = '', children, ...rest } = props;
        return React.createElement('div', { ref, className: 'rounded-lg border bg-white shadow-sm ' + className, ...rest }, children);
      });
      Card.displayName = 'Card';
      
      export const CardHeader = ({ className = '', children, ...props }) => 
        React.createElement('div', { className: 'flex flex-col space-y-1.5 p-6 ' + className, ...props }, children);
      
      export const CardTitle = ({ className = '', children, ...props }) => 
        React.createElement('h3', { className: 'font-semibold leading-none tracking-tight ' + className, ...props }, children);
      
      export const CardDescription = ({ className = '', children, ...props }) => 
        React.createElement('p', { className: 'text-sm text-gray-600 ' + className, ...props }, children);
      
      export const CardContent = ({ className = '', children, ...props }) => 
        React.createElement('div', { className: 'p-6 pt-0 ' + className, ...props }, children);
      
      export const CardFooter = ({ className = '', children, ...props }) => 
        React.createElement('div', { className: 'flex items-center p-6 pt-0 ' + className, ...props }, children);
    `,
    label: `
      export const Label = React.forwardRef((props, ref) => {
        const { className = '', children, ...rest } = props;
        const classes = 'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ' + className;
        return React.createElement('label', { ref, className: classes, ...rest }, children);
      });
      Label.displayName = 'Label';
    `,
  };

  return components[name] || `export const ${name} = (props) => React.createElement('div', props);`;
}