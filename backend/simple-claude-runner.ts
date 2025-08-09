import { WebSocket } from 'ws';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  private async getClaudeQuery() {
    // Use Function constructor to prevent TypeScript from transforming the import
    const importClaudeCode = new Function('return import("@anthropic-ai/claude-code")');
    const { query } = await importClaudeCode();
    return query;
  }

  private async collectAllFiles(tempDir: string): Promise<Record<string, string>> {
    const files: Record<string, string> = {};
    
    const scanDirectory = async (dir: string, basePath: string = ''): Promise<void> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = basePath ? path.join(basePath, entry.name) : entry.name;
        
        // Skip system files and directories
        if (entry.name.startsWith('.') || entry.name === 'node_modules') {
          continue;
        }
        
        if (entry.isDirectory()) {
          await scanDirectory(fullPath, relativePath);
        } else if (entry.isFile()) {
          // Only collect text files (tsx, ts, js, jsx, css, md, etc.)
          const ext = path.extname(entry.name).toLowerCase();
          const textExtensions = ['.tsx', '.ts', '.js', '.jsx', '.css', '.md', '.json', '.html', '.txt'];
          
          if (textExtensions.includes(ext)) {
            try {
              files[relativePath] = await fs.readFile(fullPath, 'utf-8');
            } catch (error) {
              // Skip files that can't be read
              console.warn(`Could not read file ${relativePath}:`, error);
            }
          }
        }
      }
    };
    
    await scanDirectory(tempDir);
    return files;
  }

  /**
   * Pre-compile prototype files to JavaScript bundle and CSS
   * This runs immediately after Claude finishes and before saving to database
   */
  private async preCompilePrototype(files: Record<string, string>): Promise<{js: string, css: string}> {
    this.log('📦 [PreCompile] Starting pre-compilation for prototype files...');
    
    try {
      // Step 1: Bundle JavaScript with esbuild
      const bundledJS = await this.bundleJavaScript(files);
      
      // Step 2: Compile CSS with Tailwind
      const compiledCSS = await this.compileTailwindCSS(files);
      
      this.log('✅ [PreCompile] Pre-compilation completed successfully');
      return { js: bundledJS, css: compiledCSS };
      
    } catch (error) {
      console.error('❌ [PreCompile] Pre-compilation failed:', error);
      throw new Error(`Pre-compilation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Bundle all prototype files into a single JavaScript module using esbuild
   */
  private async bundleJavaScript(files: Record<string, string>): Promise<string> {
    this.log('🔧 [Bundle] Bundling JavaScript files...');
    
    // Create temporary directory for bundling
    const tempBundleDir = path.join(this.tempRoot, 'bundle-' + randomUUID());
    await fs.mkdir(tempBundleDir, { recursive: true });
    
    try {
      // Write all prototype files to temp directory
      for (const [fileName, sourceCode] of Object.entries(files)) {
        const fullPath = path.join(tempBundleDir, fileName);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        
        await fs.writeFile(fullPath, sourceCode);
      }
      
      // Find entry point (App.tsx or first .tsx file)
      const entryPoint = files['App.tsx'] ? 'App.tsx' : 
                        files['src/App.tsx'] ? 'src/App.tsx' :
                        Object.keys(files).find(f => f.endsWith('.tsx')) || Object.keys(files)[0];
      
      if (!entryPoint) {
        throw new Error('No entry point found in prototype files');
      }
      
      this.log(`🎯 [Bundle] Using entry point: ${entryPoint}`);
      
      // Bundle with esbuild
      const result = await build({
        entryPoints: [path.join(tempBundleDir, entryPoint)],
        bundle: true,
        format: 'esm',
        target: 'es2020',
        jsx: 'automatic', // Use React 17+ automatic JSX transform (handles imports better)
        jsxImportSource: 'react', // Explicitly set React as the JSX import source
        
        // Path resolution for components AND React consolidation
        alias: {
          '@/components/ui': path.join(process.cwd(), 'components/ui'),
          '@/lib': path.join(process.cwd(), 'lib'),
          // Ensure all React imports resolve to the same external instance
          'react': 'react',
          'react-dom': 'react-dom',
        },
        
        // Keep all external dependencies external (will be loaded from CDN)
        external: [
          'react', 
          'react-dom',
          'react/jsx-runtime', // Needed for automatic JSX transform
          'framer-motion',
          'lucide-react',
          'sonner',
          // Radix UI components (explicit list instead of wildcard)
          '@radix-ui/react-slot',
          '@radix-ui/react-avatar',
          '@radix-ui/react-checkbox',
          '@radix-ui/react-dialog',
          '@radix-ui/react-dropdown-menu',
          '@radix-ui/react-popover',
          '@radix-ui/react-tabs',
          '@radix-ui/react-select',
          '@radix-ui/react-label',
          '@radix-ui/react-switch',
          '@radix-ui/react-tooltip',
          '@radix-ui/react-accordion',
          '@radix-ui/react-alert-dialog',
          '@radix-ui/react-aspect-ratio',
          '@radix-ui/react-collapsible',
          '@radix-ui/react-menubar',
          '@radix-ui/react-navigation-menu',
          '@radix-ui/react-progress',
          '@radix-ui/react-radio-group',
          '@radix-ui/react-scroll-area',
          '@radix-ui/react-separator',
          '@radix-ui/react-slider',
          '@radix-ui/react-toggle',
          '@radix-ui/react-toggle-group',
          // Other dependencies
          'class-variance-authority',
          'clsx',
          'tailwind-merge',
          'date-fns',
          'react-day-picker',
          'react-hook-form',
          'zod',
          '@hookform/resolvers',
          '@hookform/resolvers/zod',
          '@tanstack/react-query',
          'axios',
          'recharts',
          'react-hot-toast',
          'cmdk',
          'vaul',
          '@faker-js/faker'
        ],
        
        write: false,
        metafile: true,
      });
      
      if (!result.outputFiles || result.outputFiles.length === 0) {
        throw new Error('esbuild produced no output files');
      }
      
      const bundledCode = result.outputFiles[0].text;
      this.log(`✅ [Bundle] Bundling completed: ${bundledCode.length} chars`);
      
      return bundledCode;
      
    } finally {
      // Cleanup temp directory
      await fs.rm(tempBundleDir, { recursive: true, force: true });
    }
  }

  /**
   * Compile Tailwind CSS from all source files
   */
  private async compileTailwindCSS(files: Record<string, string>): Promise<string> {
    this.log('🎨 [CSS] Compiling Tailwind CSS...');
    
    try {
      // Combine all source code for Tailwind content scanning
      const allSourceCode = Object.values(files).join('\n');
      
      // Also include shadcn components for complete scanning
      const shadcnComponentsDir = path.join(process.cwd(), 'components/ui');
      const shadcnComponents: string[] = [];
      
      try {
        const componentFiles = await fs.readdir(shadcnComponentsDir);
        for (const file of componentFiles) {
          if (file.endsWith('.tsx')) {
            const componentPath = path.join(shadcnComponentsDir, file);
            const componentCode = await fs.readFile(componentPath, 'utf-8');
            shadcnComponents.push(componentCode);
          }
        }
      } catch (error) {
        console.warn('⚠️ [CSS] Could not read shadcn components:', error);
      }
      
      const completeSourceCode = [allSourceCode, ...shadcnComponents].join('\n');
      
      // Create dynamic Tailwind config
      const tailwindConfig = {
        content: [
          { raw: completeSourceCode, extension: 'tsx' }
        ],
        theme: {
          extend: {},
        },
        plugins: [],
      };
      
      // Process CSS with PostCSS + Tailwind
      const css = '@tailwind base;\n@tailwind components;\n@tailwind utilities;';
      
      const result = await postcss([
        tailwindcss(tailwindConfig),
        autoprefixer,
      ]).process(css, { from: undefined });
      
      this.log(`✅ [CSS] CSS compilation completed: ${result.css.length} chars`);
      return result.css;
      
    } catch (error) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('❌ [CSS] CSS compilation failed:', error);
      }
      throw error;
    }
  }

  // NOTE: SSE methods removed - prototype creation/modification now handled via WebSocket
  // See runCreateWS() and runModifyWS() methods below

  private async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>, compiled?: {js: string, css: string}): Promise<void> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.savePrototype(id, title, code, description, files, compiled);
  }

  private async getPrototype(id: string): Promise<any> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    return await db.getPrototype(id);
  }

  private async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    return await db.addPrototypeVersion(prototypeId, prompt, files, compiled);
  }

  // WebSocket versions for NetSkope bypass
  async runCreateWS(idea: string, ws: WebSocket): Promise<string> {
    this.log('🔌 [WS] WebSocket create started');

    const id = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      this.log('🚀 Starting Claude SDK for create (WebSocket):', {
        idea,
        tempDir,
        prompt: `Create React component for: "${idea}"`
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (create WS) - aborting');
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' }));
      }, 30000);

      try {
        // Use Claude Code SDK
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `Create a React prototype for: "${idea}"

ROLE: You are an expert UX designer from a world-class product company (think Linear, Figma, Stripe, or Airbnb) who also happens to be an exceptional prototype developer. You have deep expertise in:
- User experience design and product thinking
- Understanding user needs and designing elegant solutions
- Creating intuitive, delightful interfaces that users love
- Modern design systems and interaction patterns
- Writing clean, interactive prototype code that brings designs to life

APPROACH: Think like a designer first, then implement like an expert developer. Consider the user journey, information architecture, and interaction design before diving into code. Your prototypes should demonstrate thoughtful UX decisions and showcase best-in-class interaction patterns.

PRAGMATIC FOCUS: While maintaining design excellence, be strategic about scope. Focus on getting the core user needs right rather than adding every possible feature. Build something that works well and feels great to use, but don't over-engineer. Prioritize the 20% of features that deliver 80% of the value.

When using tools like TodoWrite, structure your todos like a designer would - focusing on user experience outcomes, design phases, and iterative improvements rather than just technical tasks.

CONTEXT: You are creating a rich, interactive React prototype that will be displayed in a WebContainer. Focus on building a comprehensive, engaging user experience that demonstrates excellent design thinking.

AVAILABLE RESOURCES:
- All shadcn/ui components (Button, Card, Input, Select, Badge, Textarea, Dialog, Popover, Tabs, etc.)
- Tailwind CSS for styling
- TypeScript support
- Pre-installed packages: framer-motion, react-hook-form, zod, date-fns, recharts, etc.

COMPONENT USAGE GUIDELINES:
- For toast notifications: Use "sonner" (import { toast } from "sonner"), NOT the deprecated "toaster" component
- For form validation: Use react-hook-form with zod
- For animations: Use framer-motion
- For date handling: Use date-fns
- For icons: Use only VALID lucide-react icons (Home, User, Settings, Search, Plus, X, ChevronDown, ChevronRight, Check, Star, Heart, Edit, Trash, Download, Upload, Mail, Phone, Calendar, Clock, etc.)
- NEVER use non-existent icons like "Surprise" - always use standard lucide icon names

ARCHITECTURE REQUIREMENTS:
- Create the main component in App.tsx
- Build reusable subcomponents for complex functionality
- Use TypeScript with proper typing throughout
- Implement state management with React hooks
- Add form validation where appropriate (react-hook-form + zod)

FILE ORGANIZATION:
- Main component: App.tsx (required)
- Additional components: components/ComponentName.tsx
- Utility functions: utils/utilityName.ts  
- Custom hooks: hooks/useHookName.ts
- Types/interfaces: types/interfaces.ts
- Constants: constants/index.ts

IMPORT PATTERNS:
- From App.tsx: import Component from "./components/ComponentName"
- Between components: import utils from "../utils/utilityName"
- Use relative imports, not absolute @/ paths

EXAMPLES:
✅ Correct: Create "components/UserCard.tsx" for a user card component
✅ Correct: Create "utils/formatDate.ts" for date utilities  
❌ Wrong: Create "src/components/UserCard.tsx" (src/ is auto-added)
❌ Wrong: Create "UserCard.tsx" in root (should be in components/)

DESIGN & INTERACTION REQUIREMENTS:
- Use modern design patterns (Linear/Figma/Airbnb aesthetic)
- Professional, clean SaaS interface with proper backgrounds and contrast
- Smooth animations and transitions (framer-motion)
- Interactive elements with proper hover/focus states
- Responsive design that works across screen sizes
- Rich data visualization where relevant (recharts)

STYLING REQUIREMENTS:
- Always use proper background colors: bg-background for main areas, bg-card for components
- Ensure components have solid backgrounds, not transparent (use bg-white, bg-card, etc.)
- Use shadcn/ui component variants properly (e.g., Button variant="default" not transparent)
- Apply proper text colors: text-foreground, text-muted-foreground
- Wrap main content in containers with bg-background or bg-white
- Use proper spacing with Tailwind classes (p-4, p-6, etc.)
- Ensure cards and modals have solid backgrounds with proper shadows

CONTENT & FUNCTIONALITY:
- Include realistic, comprehensive mock data
- Build working forms with validation
- Add interactive features like filtering, sorting, search
- Create multiple views/modes where applicable
- Implement loading states and user feedback
- Add contextual actions and micro-interactions

IMPORTANT CONSTRAINTS:
- Only edit/create files - do not run servers or bash commands
- Use only available packages, do not install new ones
- Focus on component code only, not development infrastructure

Create a comprehensive, feature-rich prototype that demonstrates the full potential of "${idea}" with multiple subcomponents and rich interactions.`,
          abortController,
          options: {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          }
        })) {
          clearTimeout(timeout);
          
          this.log('📤 Claude SDK message (create WS):', message.type);
          
          // Convert SDK message to WebSocket format
          const wsData = JSON.stringify(message);
          
          this.log('🔌 [WS] Sending to client:', wsData.substring(0, 100) + (wsData.length > 100 ? '...' : ''));
          ws.send(wsData);
          
          // If this is the final result, process it
          if (message.type === 'result') {
            this.log('✅ Claude SDK completed (create WS)');
            
            // Collect all generated files
            const allFiles = await this.collectAllFiles(tempDir);
            
            // Get main component code (App.tsx is required)
            let mainCode = '';
            if (allFiles['App.tsx']) {
              mainCode = allFiles['App.tsx'];
            } else {
              const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
              mainCode = tsxFile ? allFiles[tsxFile] : '';
            }
            
            // Pre-compile JavaScript and CSS before saving
            this.log('🔄 [WS] Starting pre-compilation...');
            const compiled = await this.preCompilePrototype(allFiles);
            
            // Save to database with all files and compiled assets
            await this.savePrototype(id, idea, mainCode, undefined, allFiles, compiled);
            
            ws.send(JSON.stringify({ type: 'complete', id }));
            
            // Cleanup
            await fs.rm(tempDir, { recursive: true, force: true });
            
            return id;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (create WS)');
        } else {
          this.log('❌ Claude SDK error (create WS):', error);
          ws.send(JSON.stringify({ type: 'error', message: error.message }));
        }
        await fs.rm(tempDir, { recursive: true, force: true });
        throw error;
      }
    } catch (error: any) {
      ws.send(JSON.stringify({ type: 'error', message: error.message }));
      await fs.rm(tempDir, { recursive: true, force: true });
      throw error;
    }
    
    throw new Error('Unexpected end of runCreateWS method');
  }

  async runModifyWS(prototypeId: string, prompt: string, ws: WebSocket): Promise<void> {
    this.log('🔌 [WS] WebSocket modify started');

    const id = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Get existing prototype from database
      const prototype = await this.getPrototype(prototypeId);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return;
      }

      // Restore full workspace context
      if (prototype.files) {
        for (const [filePath, content] of Object.entries(prototype.files)) {
          const fullPath = path.join(tempDir, filePath);
          const dirPath = path.dirname(fullPath);
          
          await fs.mkdir(dirPath, { recursive: true });
          await fs.writeFile(fullPath, content as string);
        }
      } else {
        const { SimpleDatabase } = await import('./simple-database');
        const db = new SimpleDatabase();
        const mainComponent = db.getMainComponent(prototype.files || {});
        
        const currentPath = path.join(tempDir, 'App.tsx');
        await fs.writeFile(currentPath, mainComponent || '// No component code found');
      }

      this.log('🔄 Starting Claude SDK for modify (WebSocket):', {
        prototypeId,
        prompt,
        tempDir
      });

      const abortController = new AbortController();
      
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (modify WS) - aborting');
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' }));
      }, 30000);

      try {
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `MODIFICATION REQUEST: ${prompt}

ROLE: You are an expert UX designer from a world-class product company (think Linear, Figma, Stripe, or Airbnb) who also happens to be an exceptional prototype developer. You have deep expertise in:
- User experience design and product thinking
- Understanding user needs and designing elegant solutions
- Creating intuitive, delightful interfaces that users love
- Modern design systems and interaction patterns
- Writing clean, interactive prototype code that brings designs to life

APPROACH: Think like a designer first, then implement like an expert developer. Consider the user journey, information architecture, and interaction design before making changes. Your modifications should demonstrate thoughtful UX decisions and showcase best-in-class interaction patterns.

PRAGMATIC FOCUS: While maintaining design excellence, be strategic about scope. Focus on addressing the core request effectively rather than adding every possible enhancement. Make smart improvements that have the biggest impact on user experience without over-complicating the prototype.

When using tools like TodoWrite, structure your todos like a designer would - focusing on user experience outcomes, design phases, and iterative improvements rather than just technical tasks.

CONTEXT: You are enhancing a React prototype to be more rich and interactive. Feel free to add new subcomponents and features that improve the overall user experience.

AVAILABLE RESOURCES:
- All shadcn/ui components (Button, Card, Input, Select, Badge, Textarea, Dialog, Popover, Tabs, etc.)
- Tailwind CSS configured
- TypeScript support
- Existing packages: framer-motion, react-hook-form, zod, date-fns, recharts, etc.

COMPONENT USAGE GUIDELINES:
- For toast notifications: Use "sonner" (import { toast } from "sonner"), NOT the deprecated "toaster" component
- For form validation: Use react-hook-form with zod
- For animations: Use framer-motion
- For date handling: Use date-fns
- For icons: Use only VALID lucide-react icons (Home, User, Settings, Search, Plus, X, ChevronDown, ChevronRight, Check, Star, Heart, Edit, Trash, Download, Upload, Mail, Phone, Calendar, Clock, etc.)
- NEVER use non-existent icons like "Surprise" - always use standard lucide icon names

YOUR TASK:
${prompt}

ENHANCEMENT GUIDELINES:
- Add new subcomponents if they improve the user experience
- Enhance interactivity with animations and state management
- Improve the visual design and user interface
- Add comprehensive functionality beyond the basic request
- Maintain the current design aesthetic while elevating it
- Use TypeScript properly throughout
- Consider adding forms, data visualization, or interactive features
- Only edit files - do not run commands or start servers

STYLING REQUIREMENTS:
- Always use proper background colors: bg-background for main areas, bg-card for components
- Ensure components have solid backgrounds, not transparent (use bg-white, bg-card, etc.)
- Use shadcn/ui component variants properly (e.g., Button variant="default" not transparent)
- Apply proper text colors: text-foreground, text-muted-foreground
- Wrap main content in containers with bg-background or bg-white
- Use proper spacing with Tailwind classes (p-4, p-6, etc.)
- Ensure cards and modals have solid backgrounds with proper shadows

FILE ORGANIZATION:
When creating new files, follow this structure:
- components/NewComponentName.tsx
- utils/newUtility.ts
- hooks/useNewHook.ts
- types/newTypes.ts
- constants/newConstants.ts

IMPORT PATTERNS:
- Always use relative imports from the component's location
- From App.tsx: import Component from "./components/ComponentName"
- Between components: import utils from "../utils/utilityName"

The main component is App.tsx, but feel free to create supporting components to build a rich, engaging experience.`,
          abortController,
          options: {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          }
        })) {
          clearTimeout(timeout);
          
          this.log('📤 Claude SDK message (modify WS):', message.type);
          
          const wsData = JSON.stringify(message);
          
          this.log('🔌 [WS] Sending to client:', wsData.substring(0, 100) + (wsData.length > 100 ? '...' : ''));
          ws.send(wsData);
          
          if (message.type === 'result') {
            this.log('✅ Claude SDK completed (modify WS)');
            
            const allFiles = await this.collectAllFiles(tempDir);
            
            // Pre-compile JavaScript and CSS before saving new version
            this.log('🔄 [WS] Starting pre-compilation for modified prototype...');
            const compiled = await this.preCompilePrototype(allFiles);
            
            await this.addPrototypeVersion(prototypeId, prompt, allFiles, compiled);
            
            ws.send(JSON.stringify({ type: 'complete', id: prototypeId }));
            
            await fs.rm(tempDir, { recursive: true, force: true });
            return;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (modify WS)');
        } else {
          this.log('❌ Claude SDK error (modify WS):', error);
          ws.send(JSON.stringify({ type: 'error', message: error.message }));
        }
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    } catch (error: any) {
      ws.send(JSON.stringify({ type: 'error', message: error.message }));
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}