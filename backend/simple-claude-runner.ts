import { Response } from 'express';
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
    // Setup SSE
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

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

CONTEXT: You are creating a React component that will be displayed in a WebContainer. Focus solely on writing component code.

AVAILABLE RESOURCES:
- shadcn/ui components are available (Button, Card, Input, Select, Badge, Textarea, etc.)
- Tailwind CSS for styling
- TypeScript support
- Common packages: framer-motion, react-hook-form, zod, date-fns, etc.

REQUIREMENTS:
- Create the main component in App.tsx
- Use TypeScript with proper typing
- Use existing shadcn/ui components only
- Use Tailwind CSS for styling
- Export as default function component
- Make it interactive and functional
- Use modern design patterns (Linear/Figma/Airbnb aesthetic)
- Neutral color palette with subtle shadows
- Clean typography and smooth transitions
- Professional, modern SaaS feel

IMPORTANT CONSTRAINTS:
- Only edit/create files - do not run servers or bash commands
- Use only available components, do not install packages
- Focus on component code only, not development infrastructure
- Include realistic mock data and working interactions
- Consider responsive design

Create the component that demonstrates the core functionality of "${idea}" with a professional, modern interface.`,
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
          
          console.log('📡 Sending to client (create):', sseData);
          res.write(`data: ${sseData}\n\n`);
          
          // If this is the final result, process it
          if (message.type === 'result') {
            console.log('✅ Claude SDK completed (create)');
            
            // Collect all generated files
            const allFiles = await this.collectAllFiles(tempDir);
            
            // Get main component code (prioritize App.tsx)
            let mainCode = '';
            if (allFiles['App.tsx']) {
              mainCode = allFiles['App.tsx'];
            } else if (allFiles['current.tsx']) {
              // Fallback to current.tsx for existing prototypes
              mainCode = allFiles['current.tsx'];
            } else {
              // If no main component found, use first .tsx file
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
    // Setup SSE
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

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

CONTEXT: You are modifying a React prototype component. Focus on updating the component code to fulfill the request.

AVAILABLE RESOURCES:
- shadcn/ui components available (Button, Card, Input, Select, Badge, Textarea, etc.)
- Tailwind CSS configured
- TypeScript support
- Existing packages: framer-motion, react-hook-form, zod, date-fns, recharts, etc.

YOUR TASK:
${prompt}

GUIDELINES:
- Modify the existing code to fulfill the request
- Maintain the current design aesthetic
- Ensure changes work with the existing component structure
- Use TypeScript properly
- Focus on the specific modification requested
- Keep the component professional and polished
- Only edit files - do not run commands or start servers
- Use existing components and packages only

The main component file is App.tsx - modify it to implement the requested changes.`,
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
          
          console.log('📡 Sending to client (modify):', sseData);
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
}