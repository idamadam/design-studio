/**
 * ESM Transformation Utilities
 * Handles multi-file prototype transformation for browser ESM execution
 */

export interface ModuleSystem {
  moduleUrls: Map<string, string>;
  importMap: Record<string, string>;
  mainModuleUrl: string;
  preCompiled?: boolean;
  modules?: Record<string, string>;
  css?: string;
}

/**
 * Core ESM CDN dependencies mapping
 * Maps common dependencies to their ESM CDN equivalents
 */
export const ESM_DEPENDENCIES = {
  // React ecosystem - pin to exact versions to avoid version conflicts
  'react': 'https://esm.sh/react@18.3.1',
  'react-dom': 'https://esm.sh/react-dom@18.3.1',
  'react-dom/client': 'https://esm.sh/react-dom@18.3.1/client',
  'react/jsx-runtime': 'https://esm.sh/react@18.3.1/jsx-runtime',
  
  // Radix UI components (comprehensive set from WebContainer) - force React 18.3.1 compatibility
  '@radix-ui/react-slot': 'https://esm.sh/@radix-ui/react-slot@1.0.2?deps=react@18.3.1',
  '@radix-ui/react-avatar': 'https://esm.sh/@radix-ui/react-avatar@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-checkbox': 'https://esm.sh/@radix-ui/react-checkbox@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-dialog': 'https://esm.sh/@radix-ui/react-dialog@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-dropdown-menu': 'https://esm.sh/@radix-ui/react-dropdown-menu@2.0.6?deps=react@18.3.1',
  '@radix-ui/react-popover': 'https://esm.sh/@radix-ui/react-popover@1.0.6?deps=react@18.3.1',
  '@radix-ui/react-tabs': 'https://esm.sh/@radix-ui/react-tabs@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-select': 'https://esm.sh/@radix-ui/react-select@1.2.2?deps=react@18.3.1',
  '@radix-ui/react-label': 'https://esm.sh/@radix-ui/react-label@2.0.2?deps=react@18.3.1',
  '@radix-ui/react-switch': 'https://esm.sh/@radix-ui/react-switch@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-tooltip': 'https://esm.sh/@radix-ui/react-tooltip@1.0.6?deps=react@18.3.1',
  '@radix-ui/react-accordion': 'https://esm.sh/@radix-ui/react-accordion@1.1.2?deps=react@18.3.1',
  '@radix-ui/react-alert-dialog': 'https://esm.sh/@radix-ui/react-alert-dialog@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-aspect-ratio': 'https://esm.sh/@radix-ui/react-aspect-ratio@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-collapsible': 'https://esm.sh/@radix-ui/react-collapsible@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-menubar': 'https://esm.sh/@radix-ui/react-menubar@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-navigation-menu': 'https://esm.sh/@radix-ui/react-navigation-menu@1.1.3?deps=react@18.3.1',
  '@radix-ui/react-progress': 'https://esm.sh/@radix-ui/react-progress@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-radio-group': 'https://esm.sh/@radix-ui/react-radio-group@1.1.3?deps=react@18.3.1',
  '@radix-ui/react-scroll-area': 'https://esm.sh/@radix-ui/react-scroll-area@1.0.4?deps=react@18.3.1',
  '@radix-ui/react-separator': 'https://esm.sh/@radix-ui/react-separator@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-slider': 'https://esm.sh/@radix-ui/react-slider@1.1.2?deps=react@18.3.1',
  '@radix-ui/react-toggle': 'https://esm.sh/@radix-ui/react-toggle@1.0.3?deps=react@18.3.1',
  '@radix-ui/react-toggle-group': 'https://esm.sh/@radix-ui/react-toggle-group@1.0.4?deps=react@18.3.1',
  
  // Utility libraries
  'class-variance-authority': 'https://esm.sh/class-variance-authority@0.7.0',
  'clsx': 'https://esm.sh/clsx@2.0.0',
  'lucide-react': 'https://esm.sh/lucide-react@0.300.0',
  'tailwind-merge': 'https://esm.sh/tailwind-merge@2.0.0',
  
  // Additional commonly used libraries - force React 18.3.1 compatibility where needed
  'framer-motion': 'https://esm.sh/framer-motion@11.0.0?deps=react@18.3.1',
  'date-fns': 'https://esm.sh/date-fns@3.0.0',
  'react-day-picker': 'https://esm.sh/react-day-picker@9.8.0?deps=react@18.3.1',
  'react-hook-form': 'https://esm.sh/react-hook-form@7.48.0?deps=react@18.3.1',
  'zod': 'https://esm.sh/zod@3.22.0',
  '@hookform/resolvers': 'https://esm.sh/@hookform/resolvers@3.3.0?deps=react@18.3.1',
  '@hookform/resolvers/zod': 'https://esm.sh/@hookform/resolvers@3.3.0/zod?deps=react@18.3.1',
  '@tanstack/react-query': 'https://esm.sh/@tanstack/react-query@5.0.0?deps=react@18.3.1',
  'axios': 'https://esm.sh/axios@1.6.0',
  'recharts': 'https://esm.sh/recharts@2.10.0?deps=react@18.3.1',
  'react-hot-toast': 'https://esm.sh/react-hot-toast@2.4.0?deps=react@18.3.1',
  'cmdk': 'https://esm.sh/cmdk@0.2.0?deps=react@18.3.1',
  'vaul': 'https://esm.sh/vaul@0.8.0?deps=react@18.3.1',
  'sonner': 'https://esm.sh/sonner@1.3.0?deps=react@18.3.1',
  '@faker-js/faker': 'https://esm.sh/@faker-js/faker@8.3.0'
} as const;

/**
 * Simple client-side fallback for UI components (since they still need compilation)
 * This is a basic transformation for shadcn/ui components only
 */
async function compileTypeScript(code: string, currentFile: string): Promise<string> {
  // For now, just return the code as-is since we're focusing on server compilation
  // This function is only used for UI components, and they should work with basic import resolution
  console.log(`[Client Fallback] Skipping compilation for ${currentFile} (server compilation preferred)`);
  return code;
}

/**
 * Transform import statements in a single file
 * Handles relative imports, alias imports, and external dependencies
 */
export async function transformImports(
  code: string, 
  files: Record<string, string>, 
  currentFile: string,
  moduleUrls: Map<string, string>
): Promise<string> {
  // First, compile TypeScript/JSX to JavaScript
  let transformedCode = await compileTypeScript(code, currentFile);

  // Transform relative imports (./components/Foo, ../utils/bar)
  transformedCode = transformedCode.replace(
    /import\s+([^'"]*?)\s+from\s+['"](\.[^'"]*?)['"];?/g,
    (match, importClause, importPath) => {
      // Resolve relative path to absolute file path
      const resolvedPath = resolveRelativePath(currentFile, importPath, files);
      
      if (resolvedPath && moduleUrls.has(resolvedPath)) {
        const moduleUrl = moduleUrls.get(resolvedPath);
        return `import ${importClause} from '${moduleUrl}';`;
      }
      
      // If can't resolve, leave as-is (will likely cause error, but better than silent failure)
      console.warn(`Could not resolve relative import: ${importPath} from ${currentFile}`);
      return match;
    }
  );

  // Transform @/ alias imports (shadcn/ui pattern)
  transformedCode = transformedCode.replace(
    /import\s+([^'"]*?)\s+from\s+['"]@\/([^'"]*?)['"];?/g,
    (match, importClause, importPath) => {
      // Check if it's a shadcn/ui component first
      if (importPath.startsWith('components/ui/')) {
        const componentName = importPath.replace('components/ui/', '') + '.tsx';
        if (files[componentName] && moduleUrls.has(componentName)) {
          const moduleUrl = moduleUrls.get(componentName);
          return `import ${importClause} from '${moduleUrl}';`;
        }
      }
      
      // Check if it's a known file in our project
      const possiblePaths = [
        importPath + '.tsx',
        importPath + '.ts',
        'src/' + importPath + '.tsx',
        'src/' + importPath + '.ts',
        importPath + '/index.tsx',
        importPath + '/index.ts'
      ];
      
      for (const possiblePath of possiblePaths) {
        if (files[possiblePath] && moduleUrls.has(possiblePath)) {
          const moduleUrl = moduleUrls.get(possiblePath);
          return `import ${importClause} from '${moduleUrl}';`;
        }
      }
      
      // Check if it's referencing a commonly used utility
      if (importPath === 'lib/utils') {
        // Create inline utils if not found
        return `import ${importClause} from 'data:text/javascript,${encodeURIComponent(getInlineUtils())}';`;
      }
      
      // Check if it's a common hook
      if (importPath === 'hooks/use-mobile') {
        return `import ${importClause} from 'data:text/javascript,${encodeURIComponent(getUseMobileHook())}';`;
      }
      
      console.warn(`Could not resolve @/ import: @/${importPath} from ${currentFile}`);
      return match;
    }
  );

  return transformedCode;
}

/**
 * Generate CSS variables for a specific design system theme
 */
function generateThemeCSS(theme: string = 'default'): string {
  const themes = {
    'default': {
      '--radius': '0.625rem',
      '--background': 'oklch(1 0 0)',
      '--foreground': 'oklch(0.145 0 0)',
      '--card': 'oklch(1 0 0)',
      '--card-foreground': 'oklch(0.145 0 0)',
      '--popover': 'oklch(1 0 0)',
      '--popover-foreground': 'oklch(0.145 0 0)',
      '--primary': 'oklch(0.205 0 0)',
      '--primary-foreground': 'oklch(0.985 0 0)',
      '--secondary': 'oklch(0.97 0 0)',
      '--secondary-foreground': 'oklch(0.205 0 0)',
      '--muted': 'oklch(0.97 0 0)',
      '--muted-foreground': 'oklch(0.556 0 0)',
      '--accent': 'oklch(0.97 0 0)',
      '--accent-foreground': 'oklch(0.205 0 0)',
      '--destructive': 'oklch(0.577 0.245 27.325)',
      '--destructive-foreground': 'oklch(0.985 0 0)',
      '--border': 'oklch(0.922 0 0)',
      '--input': 'oklch(0.922 0 0)',
      '--ring': 'oklch(0.708 0 0)',
      '--chart-1': 'oklch(0.646 0.222 41.116)',
      '--chart-2': 'oklch(0.6 0.118 184.704)',
      '--chart-3': 'oklch(0.398 0.07 227.392)',
      '--chart-4': 'oklch(0.828 0.189 84.429)',
      '--chart-5': 'oklch(0.769 0.188 70.08)',
    },
    'kaizen': {
      '--radius': '0.375rem',
      '--background': 'oklch(0.986 0 0)',
      '--foreground': 'oklch(0.191 0 0)',
      '--card': 'oklch(0.986 0 0)',
      '--card-foreground': 'oklch(0.191 0 0)',
      '--popover': 'oklch(0.986 0 0)',
      '--popover-foreground': 'oklch(0.191 0 0)',
      '--primary': 'oklch(0.417 0.176 279.321)', // Culture Amp purple
      '--primary-foreground': 'oklch(0.986 0 0)',
      '--secondary': 'oklch(0.951 0 0)',
      '--secondary-foreground': 'oklch(0.191 0 0)',
      '--muted': 'oklch(0.951 0 0)',
      '--muted-foreground': 'oklch(0.478 0 0)',
      '--accent': 'oklch(0.417 0.176 279.321)',
      '--accent-foreground': 'oklch(0.986 0 0)',
      '--destructive': 'oklch(0.577 0.245 27.325)',
      '--destructive-foreground': 'oklch(0.986 0 0)',
      '--border': 'oklch(0.882 0 0)',
      '--input': 'oklch(0.882 0 0)',
      '--ring': 'oklch(0.417 0.176 279.321)',
      '--chart-1': 'oklch(0.417 0.176 279.321)',
      '--chart-2': 'oklch(0.646 0.222 41.116)',
      '--chart-3': 'oklch(0.6 0.118 184.704)',
      '--chart-4': 'oklch(0.398 0.07 227.392)',
      '--chart-5': 'oklch(0.828 0.189 84.429)',
    }
  };

  const selectedTheme = themes[theme as keyof typeof themes] || themes.default;
  
  return Object.entries(selectedTheme)
    .map(([key, value]) => `    ${key}: ${value};`)
    .join('\n');
}

/**
 * Resolve relative import paths
 */
function resolveRelativePath(
  currentFile: string, 
  importPath: string, 
  files: Record<string, string>
): string | null {
  // Remove leading ./
  const cleanImportPath = importPath.replace(/^\.\//, '');
  
  // Get current file directory
  const currentDir = currentFile.includes('/') 
    ? currentFile.substring(0, currentFile.lastIndexOf('/'))
    : '';
  
  // Build possible file paths
  const possiblePaths = [
    // Direct path with extensions
    cleanImportPath + '.tsx',
    cleanImportPath + '.ts',
    cleanImportPath + '.jsx',
    cleanImportPath + '.js',
    // With current directory
    currentDir ? `${currentDir}/${cleanImportPath}.tsx` : null,
    currentDir ? `${currentDir}/${cleanImportPath}.ts` : null,
  ].filter(Boolean) as string[];
  
  // Find the first existing file
  for (const path of possiblePaths) {
    if (files[path]) {
      return path;
    }
  }
  
  return null;
}

/**
 * Load shadcn/ui components from the API
 */
async function loadShadcnComponents(): Promise<Record<string, string>> {
  try {
    const response = await fetch('/api/ui-components');
    
    if (!response.ok) {
      console.warn('Failed to load UI components from API, using fallback');
      return createFallbackUIComponents();
    }
    
    const data = await response.json();
    
    if (data.error) {
      console.warn('API returned error for UI components:', data.error);
      return createFallbackUIComponents();
    }
    
    // Convert API format to our file format
    const components: Record<string, string> = {};
    Object.entries(data.components).forEach(([fileName, componentData]) => {
      if (componentData && typeof componentData === 'object' && 'file' in componentData) {
        const fileData = componentData.file;
        if (fileData && typeof fileData === 'object' && 'contents' in fileData && typeof fileData.contents === 'string') {
          components[fileName] = fileData.contents;
        }
      }
    });
    
    console.log(`[LoadUI] Successfully loaded ${Object.keys(components).length} UI components from API`);
    return components;
    
  } catch (error) {
    console.warn('Failed to fetch UI components:', error);
    return createFallbackUIComponents();
  }
}

/**
 * Fallback UI components for when API is not available
 * These are minimal fallbacks - the real shadcn/ui components should be loaded from the API
 */
function createFallbackUIComponents(): Record<string, string> {
  console.warn('[Fallback] Using minimal UI components - API failed to load real shadcn/ui components');
  
  return {
    'button.tsx': `import * as React from "react"

const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className = "", ...props }, ref) => (
    <button
      className={\`inline-flex items-center justify-center rounded-md bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 \${className}\`}
      ref={ref}
      {...props}
    />
  )
)
Button.displayName = "Button"

export { Button }`,

    'input.tsx': `import * as React from "react"

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className = "", ...props }, ref) => (
    <input
      className={\`border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 \${className}\`}
      ref={ref}
      {...props}
    />
  )
)
Input.displayName = "Input"

export { Input }`,

    'card.tsx': `import * as React from "react"

const Card = ({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={\`bg-white border border-gray-200 rounded-lg shadow-sm \${className}\`} {...props}>
    {children}
  </div>
)

const CardContent = ({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={\`p-4 \${className}\`} {...props}>
    {children}
  </div>
)

export { Card, CardContent }`
  };
}

/**
 * Get pre-compiled modules from the server
 * Only works for prototypes that have been compiled (created/modified after compilation was added)
 */
async function getCompiledModules(prototypeId: string): Promise<Record<string, string>> {
  try {
    console.log(`[ServerCompile] Fetching compiled modules for ${prototypeId}...`);
    
    // Import the API client to use authenticated calls
    const { apiClient } = await import('./simple-api-client');
    const modules = await apiClient.getCompiledModules(prototypeId);
    
    console.log(`[ServerCompile] ✅ Received ${Object.keys(modules).length} compiled modules for ${prototypeId}`);
    
    return modules;
    
  } catch (error) {
    console.error(`[ServerCompile] Failed to get compiled modules:`, error);
    
    // Check if this is a "no compiled assets" error vs other errors
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage === 'Prototype not found' || errorMessage.includes('Pre-compiled assets not available')) {
      throw new Error(`This prototype needs to be regenerated to include compiled assets. Please create a new prototype or modify this one to add compilation support.`);
    }
    
    throw error;
  }
}

/**
 * Create a complete module system from prototype files (using server compilation)
 */
export async function createModuleSystem(prototypeId: string): Promise<ModuleSystem> {
  try {
    const moduleUrls = new Map<string, string>();
    
    // Step 1: Get server-compiled prototype modules
    const compiledPrototypeFiles = await getCompiledModules(prototypeId);
    console.log(`[ModuleSystem] Got ${Object.keys(compiledPrototypeFiles).length} compiled prototype files`);
    
    // Step 2: Load shadcn/ui components dynamically
    const uiComponents = await loadShadcnComponents();
    console.log(`[ModuleSystem] Loaded ${Object.keys(uiComponents).length} UI components`);
    
    // Step 3: Merge compiled prototype files with UI components (compiled files are already JavaScript)
    const allFiles = { ...compiledPrototypeFiles, ...uiComponents };
    
    // Step 4: Create blob URLs for all files (prototype files are pre-compiled, UI components need transformation)
    const transformedModules = new Map<string, string>();
    
    // Process prototype files (already compiled JavaScript)
    for (const [fileName, code] of Object.entries(compiledPrototypeFiles)) {
      if (!code || typeof code !== 'string') {
        console.warn(`Skipping invalid prototype file: ${fileName}`);
        continue;
      }
      
      // Apply import transformations to the compiled code
      try {
        const transformedCode = await transformImports(code, allFiles, fileName, moduleUrls);
        transformedModules.set(fileName, transformedCode);
      } catch (error) {
        console.error(`Failed to transform compiled file ${fileName}:`, error);
        transformedModules.set(fileName, code);
      }
    }
    
    // Process UI components (need compilation and transformation)
    for (const [fileName, code] of Object.entries(uiComponents)) {
      if (!code || typeof code !== 'string') {
        console.warn(`Skipping invalid UI component: ${fileName}`);
        continue;
      }
      
      try {
        // Compile TypeScript/JSX for UI components
        const compiledCode = await compileTypeScript(code, fileName);
        const transformedCode = await transformImports(compiledCode, allFiles, fileName, moduleUrls);
        transformedModules.set(fileName, transformedCode);
      } catch (error) {
        console.error(`Failed to process UI component ${fileName}:`, error);
        transformedModules.set(fileName, code);
      }
    }

    // Step 5: Create blob URLs for all transformed modules
    transformedModules.forEach((transformedCode, fileName) => {
      const blob = new Blob([transformedCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      moduleUrls.set(fileName, url);
    });
    
    // Step 6: Find main module (App.tsx or src/App.tsx)
    const mainModulePath = compiledPrototypeFiles['App.tsx'] ? 'App.tsx' : 
                          compiledPrototypeFiles['src/App.tsx'] ? 'src/App.tsx' : 
                          Object.keys(compiledPrototypeFiles)[0]; // fallback to first file
    
    if (!mainModulePath || !moduleUrls.has(mainModulePath)) {
      throw new Error('No main module found (App.tsx or src/App.tsx)');
    }
    
    // Step 7: Build comprehensive import map
    const importMap: Record<string, string> = {
      // External dependencies
      ...ESM_DEPENDENCIES,
      
      // Local prototype modules
      ...Object.fromEntries(
        Object.keys(compiledPrototypeFiles).map(fileName => {
          if (!moduleUrls.has(fileName)) return [];
          
          const url = moduleUrls.get(fileName)!;
          const aliases = [
            `./${fileName.replace(/\.(tsx|ts)$/, '')}`,
            fileName.startsWith('src/') ? `./${fileName.substring(4).replace(/\.(tsx|ts)$/, '')}` : `./src/${fileName.replace(/\.(tsx|ts)$/, '')}`,
          ];
          
          return aliases.map(alias => [alias, url]);
        }).flat()
      ),
      
      // shadcn/ui components
      ...Object.fromEntries(
        Object.keys(uiComponents)
          .filter(fileName => moduleUrls.has(fileName))
          .map(fileName => {
            const url = moduleUrls.get(fileName)!;
            const componentName = fileName.replace('.tsx', '');
            
            // Map @/components/ui/button -> button.tsx
            return [`@/components/ui/${componentName}`, url];
          })
      )
    };
    
    console.log(`[ModuleSystem] Created import map with ${Object.keys(importMap).length} entries`);
    
    return {
      moduleUrls,
      importMap,
      mainModuleUrl: moduleUrls.get(mainModulePath)!
    };
    
  } catch (error) {
    throw new Error(`Failed to create module system: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate HTML for iframe with bundled JavaScript and CSS
 */
export function generateIframeHTML(moduleSystem: ModuleSystem, compiledCSS?: string, theme?: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Design Studio Prototype</title>
  
  <!-- Import Map for External Dependencies -->
  <script type="importmap">
    {
      "imports": ${JSON.stringify(moduleSystem.importMap, null, 2)}
    }
  </script>
  
  <!-- Compiled Tailwind CSS (inline for CORS-free loading) -->
  <style>
    /* CSS Variables for shadcn/ui components - ${theme || 'default'} theme */
    :root {
${generateThemeCSS(theme)}
    }

    /* Tailwind CSS variable mappings */
    @supports (color: oklch(1 0 0)) {
      :root {
        --color-background: var(--background);
        --color-foreground: var(--foreground);
        --color-card: var(--card);
        --color-card-foreground: var(--card-foreground);
        --color-popover: var(--popover);
        --color-popover-foreground: var(--popover-foreground);
        --color-primary: var(--primary);
        --color-primary-foreground: var(--primary-foreground);
        --color-secondary: var(--secondary);
        --color-secondary-foreground: var(--secondary-foreground);
        --color-muted: var(--muted);
        --color-muted-foreground: var(--muted-foreground);
        --color-accent: var(--accent);
        --color-accent-foreground: var(--accent-foreground);
        --color-destructive: var(--destructive);
        --color-destructive-foreground: var(--destructive-foreground);
        --color-border: var(--border);
        --color-input: var(--input);
        --color-ring: var(--ring);
        --radius-sm: calc(var(--radius) - 4px);
        --radius-md: calc(var(--radius) - 2px);
        --radius-lg: var(--radius);
        --radius-xl: calc(var(--radius) + 4px);
      }
    }
    
    /* Fallback CSS if compilation failed */
    body {
      margin: 0;
      padding: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--background, #fafafa);
      color: var(--foreground, #333);
    }
    
    #root {
      min-height: 100vh;
      width: 100%;
    }
    
    * {
      box-sizing: border-box;
    }

    ${compiledCSS || `
      /* Basic fallback styles if no compiled CSS */

      /* Tailwind CSS variable mappings */
      @supports (color: oklch(1 0 0)) {
        :root {
          --color-background: var(--background);
          --color-foreground: var(--foreground);
          --color-card: var(--card);
          --color-card-foreground: var(--card-foreground);
          --color-popover: var(--popover);
          --color-popover-foreground: var(--popover-foreground);
          --color-primary: var(--primary);
          --color-primary-foreground: var(--primary-foreground);
          --color-secondary: var(--secondary);
          --color-secondary-foreground: var(--secondary-foreground);
          --color-muted: var(--muted);
          --color-muted-foreground: var(--muted-foreground);
          --color-accent: var(--accent);
          --color-accent-foreground: var(--accent-foreground);
          --color-destructive: var(--destructive);
          --color-destructive-foreground: var(--destructive-foreground);
          --color-border: var(--border);
          --color-input: var(--input);
          --color-ring: var(--ring);
          --radius-sm: calc(var(--radius) - 4px);
          --radius-md: calc(var(--radius) - 2px);
          --radius-lg: var(--radius);
          --radius-xl: calc(var(--radius) + 4px);
        }
      }
      
      /* Fallback CSS if compilation failed */
      body {
        margin: 0;
        padding: 0;
        font-family: system-ui, -apple-system, sans-serif;
        background: var(--background, #fafafa);
        color: var(--foreground, #333);
      }
      
      #root {
        min-height: 100vh;
        width: 100%;
      }
      
      * {
        box-sizing: border-box;
      }
      
      /* Basic Tailwind utilities with CSS variables */
      .bg-background { background-color: var(--background, #ffffff); }
      .bg-foreground { background-color: var(--foreground, #0a0a0a); }
      .bg-card { background-color: var(--card, #ffffff); }
      .bg-card-foreground { background-color: var(--card-foreground, #0a0a0a); }
      .bg-popover { background-color: var(--popover, #ffffff); }
      .bg-popover-foreground { background-color: var(--popover-foreground, #0a0a0a); }
      .bg-primary { background-color: var(--primary, #18181b); }
      .bg-primary-foreground { background-color: var(--primary-foreground, #fafafa); }
      .bg-secondary { background-color: var(--secondary, #f4f4f5); }
      .bg-secondary-foreground { background-color: var(--secondary-foreground, #18181b); }
      .bg-muted { background-color: var(--muted, #f4f4f5); }
      .bg-muted-foreground { background-color: var(--muted-foreground, #71717a); }
      .bg-accent { background-color: var(--accent, #f4f4f5); }
      .bg-accent-foreground { background-color: var(--accent-foreground, #18181b); }
      .bg-destructive { background-color: var(--destructive, #ef4444); }
      .bg-destructive-foreground { background-color: var(--destructive-foreground, #fafafa); }
      .text-background { color: var(--background, #ffffff); }
      .text-foreground { color: var(--foreground, #0a0a0a); }
      .text-card { color: var(--card, #ffffff); }
      .text-card-foreground { color: var(--card-foreground, #0a0a0a); }
      .text-popover { color: var(--popover, #ffffff); }
      .text-popover-foreground { color: var(--popover-foreground, #0a0a0a); }
      .text-primary { color: var(--primary, #18181b); }
      .text-primary-foreground { color: var(--primary-foreground, #fafafa); }
      .text-secondary { color: var(--secondary, #f4f4f5); }
      .text-secondary-foreground { color: var(--secondary-foreground, #18181b); }
      .text-muted { color: var(--muted, #f4f4f5); }
      .text-muted-foreground { color: var(--muted-foreground, #71717a); }
      .text-accent { color: var(--accent, #f4f4f5); }
      .text-accent-foreground { color: var(--accent-foreground, #18181b); }
      .text-destructive { color: var(--destructive, #ef4444); }
      .text-destructive-foreground { color: var(--destructive-foreground, #fafafa); }
      .border-border { border-color: var(--border, #e4e4e7); }
      .border-input { border-color: var(--input, #e4e4e7); }
      .border-ring { border-color: var(--ring, #71717a); }
      .p-8 { padding: 2rem; }
      .rounded-lg { border-radius: 0.5rem; }
    `}
  </style>
  
  <!-- Error handling for cross-origin communication -->
  <script>
    window.addEventListener('error', function(event) {
      const errorInfo = {
        type: 'javascript-error',
        message: event.error?.message || event.message || 'Unknown error',
        filename: event.filename || 'unknown',
        line: event.lineno || 0,
        column: event.colno || 0,
        stack: event.error?.stack || '',
        timestamp: Date.now()
      };
      
      try {
        window.parent.postMessage({
          source: 'design-studio-modern-renderer',
          errorInfo: errorInfo
        }, '*');
      } catch (e) {
        console.warn('Could not send error to parent:', e);
      }
    });
    
    window.addEventListener('unhandledrejection', function(event) {
      const errorInfo = {
        type: 'promise-rejection',
        message: event.reason?.message || event.reason || 'Promise rejection',
        filename: 'unknown',
        line: 0,
        column: 0,
        stack: event.reason?.stack || '',
        timestamp: Date.now()
      };
      
      try {
        window.parent.postMessage({
          source: 'design-studio-modern-renderer',
          errorInfo: errorInfo
        }, '*');
      } catch (e) {
        console.warn('Could not send promise rejection to parent:', e);
      }
    });
    
    console.log('[Design Studio] Bundled renderer error reporting initialized');
  </script>
</head>
<body>
  <div id="root"></div>
  
  <script type="module">
    async function loadComponent() {
      console.log('[Design Studio] Bundled iframe script starting...');
      const rootElement = document.getElementById('root');
      
      if (!rootElement) {
        console.error('[Design Studio] Root element not found');
        return;
      }
      
      try {
        // Import React and ReactDOM from CDN
        console.log('[Design Studio] Importing React from CDN...');
        const { default: React } = await import('https://esm.sh/react@18');
        const { createRoot } = await import('https://esm.sh/react-dom@18/client');
        console.log('[Design Studio] React and ReactDOM imported successfully');
        
        // Make React globally available for the bundled code
        window.React = React;
        console.log('[Design Studio] React made globally available');
        
        // Import the bundled component (contains everything)
        const bundledModuleUrl = '${moduleSystem.mainModuleUrl}';
        console.log('[Design Studio] Importing bundled component from:', bundledModuleUrl);
        
        const module = await import(bundledModuleUrl);
        console.log('[Design Studio] Bundled component module imported:', module);
        
        // Find the component to render
        const App = module.default || module.App || Object.values(module)[0];
        
        if (!App) {
          throw new Error('No component found in bundled module exports');
        }
        
        console.log('[Design Studio] Bundled component found:', App.name || 'Anonymous');
        
        // Render the component directly
        const root = createRoot(rootElement);
        root.render(React.createElement(App));
        
        console.log('[Design Studio] Bundled component rendered successfully');
        
      } catch (error) {
        console.error('[Design Studio] Error loading bundled component:', error);
        
        // Create error display
        const errorHtml = 
          '<div style="padding: 2rem; font-family: system-ui; max-width: 600px; margin: 0 auto;">' +
            '<div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 0.5rem; padding: 1.5rem;">' +
              '<h2 style="color: #dc2626; margin: 0 0 1rem 0;">Bundle Loading Error</h2>' +
              '<p style="color: #991b1b; margin: 0;">' + error.message + '</p>' +
            '</div>' +
          '</div>';
        
        document.body.innerHTML = errorHtml;
      }
    }
    
    // Start loading
    loadComponent();
  </script>
</body>
</html>`;
}

/**
 * Inline utilities for common shadcn/ui patterns
 */
function getInlineUtils(): string {
  return `
import { clsx } from 'https://esm.sh/clsx@2.0.0';
import { twMerge } from 'https://esm.sh/tailwind-merge@2.0.0';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default { cn };
`;
}

/**
 * Common hook: use-mobile
 */
function getUseMobileHook(): string {
  return `
import React from 'https://esm.sh/react@18';

const MOBILE_BREAKPOINT = 768;

export function useMobile() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const mql = window.matchMedia(\`(max-width: \${MOBILE_BREAKPOINT - 1}px)\`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}

export default useMobile;
`;
}

/**
 * Cleanup function to revoke blob URLs
 */
export function cleanupModuleSystem(moduleSystem: ModuleSystem): void {
  moduleSystem.moduleUrls.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch (error) {
      console.warn('Failed to revoke blob URL:', url, error);
    }
  });
}