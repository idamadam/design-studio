import { Response } from 'express';
import { WebSocket } from 'ws';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';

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

  async runCreate(idea: string, res: Response): Promise<string> {
    // Setup SSE with anti-buffering headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'X-Accel-Buffering': 'no', // Disable nginx buffering
      'Transfer-Encoding': 'chunked'
    });
    
    console.log('🌊 [SSE] SSE connection established for create');

    // Send immediate heartbeat to establish stream and bypass proxy buffering
    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Stream established' })}\n\n`);

    const id = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      console.log('🚀 Starting Claude SDK for create:', {
        idea,
        tempDir,
        prompt: `Create React component for: "${idea}"`
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        console.log('⏰ Claude SDK timeout (create) - aborting');
        abortController.abort();
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' })}\n\n`);
        res.end();
      }, 30000);

      try {
        // Use Claude Code SDK
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `Create a React prototype for: "${idea}"

CONTEXT: You are creating a rich, interactive React prototype that will be displayed in a WebContainer. Focus on building a comprehensive, engaging user experience.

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
          
          console.log('📤 Claude SDK message (create):', message.type);
          
          // Convert SDK message to SSE format
          const sseData = JSON.stringify(message);
          
          console.log('📡 [SSE] Sending to client:', sseData.substring(0, 100) + (sseData.length > 100 ? '...' : ''));
          res.write(`data: ${sseData}\n\n`);
          
          // If this is the final result, process it
          if (message.type === 'result') {
            console.log('✅ Claude SDK completed (create)');
            
            // Collect all generated files
            const allFiles = await this.collectAllFiles(tempDir);
            
            // Get main component code (App.tsx is required)
            let mainCode = '';
            if (allFiles['App.tsx']) {
              mainCode = allFiles['App.tsx'];
            } else {
              // If no App.tsx found, use first .tsx file
              const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
              mainCode = tsxFile ? allFiles[tsxFile] : '';
            }
            
            // Save to database with all files
            await this.savePrototype(id, idea, mainCode, undefined, allFiles);
            
            res.write(`data: ${JSON.stringify({ type: 'complete', id })}\n\n`);
            res.end();
            
            // Cleanup
            await fs.rm(tempDir, { recursive: true, force: true });
            
            return id;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          console.log('❌ Claude SDK aborted (create)');
        } else {
          console.log('❌ Claude SDK error (create):', error);
          res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
        }
        res.end();
        await fs.rm(tempDir, { recursive: true, force: true });
        throw error;
      }
    } catch (error: any) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
      res.end();
      await fs.rm(tempDir, { recursive: true, force: true });
      throw error;
    }
    
    // Should not reach here, but TypeScript needs a return
    throw new Error('Unexpected end of runCreate method');
  }

  async runModify(prototypeId: string, prompt: string, res: Response): Promise<void> {
    // Setup SSE with anti-buffering headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'X-Accel-Buffering': 'no', // Disable nginx buffering
      'Transfer-Encoding': 'chunked'
    });
    
    console.log('🌊 [SSE] SSE connection established for modify');

    // Send immediate heartbeat to establish stream and bypass proxy buffering
    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Stream established' })}\n\n`);

    const id = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Get existing prototype from database
      const prototype = await this.getPrototype(prototypeId);
      if (!prototype) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Prototype not found' })}\n\n`);
        res.end();
        return;
      }

      // Restore full workspace context
      if (prototype.files) {
        // Restore all files from previous workspace
        for (const [filePath, content] of Object.entries(prototype.files)) {
          const fullPath = path.join(tempDir, filePath);
          const dirPath = path.dirname(fullPath);
          
          // Ensure directory exists
          await fs.mkdir(dirPath, { recursive: true });
          await fs.writeFile(fullPath, content as string);
        }
      } else {
        // Fallback: write main component as App.tsx using new API
        const { SimpleDatabase } = await import('./simple-database');
        const db = new SimpleDatabase();
        const mainComponent = db.getMainComponent(prototype.files || {});
        
        const currentPath = path.join(tempDir, 'App.tsx');
        await fs.writeFile(currentPath, mainComponent || '// No component code found');
      }

      console.log('🔄 Starting Claude SDK for modify:', {
        prototypeId,
        prompt,
        tempDir
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        console.log('⏰ Claude SDK timeout (modify) - aborting');
        abortController.abort();
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' })}\n\n`);
        res.end();
      }, 30000);

      try {
        // Use Claude Code SDK
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `MODIFICATION REQUEST: ${prompt}

CONTEXT: You are enhancing a React prototype to be more rich and interactive. Feel free to add new subcomponents and features.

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
          
          console.log('📤 Claude SDK message (modify):', message.type);
          
          // Convert SDK message to SSE format
          const sseData = JSON.stringify(message);
          
          console.log('📡 [SSE] Sending to client:', sseData.substring(0, 100) + (sseData.length > 100 ? '...' : ''));
          res.write(`data: ${sseData}\n\n`);
          
          // If this is the final result, process it
          if (message.type === 'result') {
            console.log('✅ Claude SDK completed (modify)');
            
            // Collect all modified files and save new version
            const allFiles = await this.collectAllFiles(tempDir);
            await this.addPrototypeVersion(prototypeId, prompt, allFiles);
            
            res.write(`data: ${JSON.stringify({ type: 'complete', id: prototypeId })}\n\n`);
            res.end();
            
            // Cleanup
            await fs.rm(tempDir, { recursive: true, force: true });
            
            return;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          console.log('❌ Claude SDK aborted (modify)');
        } else {
          console.log('❌ Claude SDK error (modify):', error);
          res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
        }
        res.end();
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    } catch (error: any) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
      res.end();
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }

  private async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>): Promise<void> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.savePrototype(id, title, code, description, files);
  }

  private async getPrototype(id: string): Promise<any> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    return await db.getPrototype(id);
  }

  private async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    return await db.addPrototypeVersion(prototypeId, prompt, files);
  }

  // WebSocket versions for NetSkope bypass
  async runCreateWS(idea: string, ws: WebSocket): Promise<string> {
    console.log('🔌 [WS] WebSocket create started');

    const id = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      console.log('🚀 Starting Claude SDK for create (WebSocket):', {
        idea,
        tempDir,
        prompt: `Create React component for: "${idea}"`
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        console.log('⏰ Claude SDK timeout (create WS) - aborting');
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' }));
      }, 30000);

      try {
        // Use Claude Code SDK
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `Create a React prototype for: "${idea}"

CONTEXT: You are creating a rich, interactive React prototype that will be displayed in a WebContainer. Focus on building a comprehensive, engaging user experience.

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
          
          console.log('📤 Claude SDK message (create WS):', message.type);
          
          // Convert SDK message to WebSocket format
          const wsData = JSON.stringify(message);
          
          console.log('🔌 [WS] Sending to client:', wsData.substring(0, 100) + (wsData.length > 100 ? '...' : ''));
          ws.send(wsData);
          
          // If this is the final result, process it
          if (message.type === 'result') {
            console.log('✅ Claude SDK completed (create WS)');
            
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
            
            // Save to database with all files
            await this.savePrototype(id, idea, mainCode, undefined, allFiles);
            
            ws.send(JSON.stringify({ type: 'complete', id }));
            
            // Cleanup
            await fs.rm(tempDir, { recursive: true, force: true });
            
            return id;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          console.log('❌ Claude SDK aborted (create WS)');
        } else {
          console.log('❌ Claude SDK error (create WS):', error);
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
    console.log('🔌 [WS] WebSocket modify started');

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

      console.log('🔄 Starting Claude SDK for modify (WebSocket):', {
        prototypeId,
        prompt,
        tempDir
      });

      const abortController = new AbortController();
      
      const timeout = setTimeout(() => {
        console.log('⏰ Claude SDK timeout (modify WS) - aborting');
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: 'Process timeout after 30 seconds' }));
      }, 30000);

      try {
        const query = await this.getClaudeQuery();
        for await (const message of query({
          prompt: `MODIFICATION REQUEST: ${prompt}

CONTEXT: You are enhancing a React prototype to be more rich and interactive. Feel free to add new subcomponents and features.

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
          
          console.log('📤 Claude SDK message (modify WS):', message.type);
          
          const wsData = JSON.stringify(message);
          
          console.log('🔌 [WS] Sending to client:', wsData.substring(0, 100) + (wsData.length > 100 ? '...' : ''));
          ws.send(wsData);
          
          if (message.type === 'result') {
            console.log('✅ Claude SDK completed (modify WS)');
            
            const allFiles = await this.collectAllFiles(tempDir);
            await this.addPrototypeVersion(prototypeId, prompt, allFiles);
            
            ws.send(JSON.stringify({ type: 'complete', id: prototypeId }));
            
            await fs.rm(tempDir, { recursive: true, force: true });
            return;
          }
        }
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          console.log('❌ Claude SDK aborted (modify WS)');
        } else {
          console.log('❌ Claude SDK error (modify WS):', error);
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