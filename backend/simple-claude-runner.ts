import { spawn } from 'child_process';
import { Response } from 'express';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';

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
      // Run Claude with streaming
      const claude = spawn('claude', [
        '-p', `/prototype "${idea}"`,
        '--output-format', 'stream-json',
        '--permission-mode', 'acceptEdits',
        '--model', 'sonnet'
      ], {
        cwd: tempDir,
        env: { ...process.env }
      });

      let buffer = '';
      
      // Stream output to client
      claude.stdout.on('data', (data) => {
        buffer += data.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.trim()) {
            res.write(`data: ${line}\n\n`);
          }
        }
      });

      claude.stderr.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'error', message: data.toString() })}\n\n`);
      });

      return new Promise((resolve, reject) => {
        claude.on('close', async (code) => {
          if (code === 0) {
            try {
              // Collect all generated files
              const allFiles = await this.collectAllFiles(tempDir);
              
              // Get main component code (fallback to current.tsx if available)
              const currentPath = path.join(tempDir, 'current.tsx');
              let mainCode = '';
              try {
                mainCode = await fs.readFile(currentPath, 'utf-8');
              } catch {
                // If no current.tsx, use first .tsx file found
                const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
                mainCode = tsxFile ? allFiles[tsxFile] : '';
              }
              
              // Save to database with all files
              await this.savePrototype(id, idea, mainCode, undefined, allFiles);
              
              res.write(`data: ${JSON.stringify({ type: 'complete', id })}\n\n`);
              resolve(id);
            } catch (error: any) {
              res.write(`data: ${JSON.stringify({ type: 'error', message: `Failed to save prototype: ${error.message}` })}\n\n`);
              reject(error);
            }
          } else {
            const errorMsg = 'Claude command failed';
            res.write(`data: ${JSON.stringify({ type: 'failed', error: errorMsg })}\n\n`);
            reject(new Error(errorMsg));
          }
          
          // Cleanup
          await fs.rm(tempDir, { recursive: true, force: true });
          res.end();
        });
      });
    } catch (error: any) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
      res.end();
      await fs.rm(tempDir, { recursive: true, force: true });
      throw error;
    }
  }

  async runModify(prototypeId: string, command: string, res: Response): Promise<void> {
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
        // Fallback: write main component as current.tsx
        const currentPath = path.join(tempDir, 'current.tsx');
        await fs.writeFile(currentPath, prototype.component_code);
      }

      // Run Claude modification command
      const claude = spawn('claude', [
        '-p', command,
        '--output-format', 'stream-json',
        '--permission-mode', 'acceptEdits',
        '--model', 'sonnet'
      ], {
        cwd: tempDir,
        env: { ...process.env }
      });

      let buffer = '';
      
      // Stream output to client
      claude.stdout.on('data', (data) => {
        buffer += data.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.trim()) {
            res.write(`data: ${line}\n\n`);
          }
        }
      });

      claude.stderr.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'error', message: data.toString() })}\n\n`);
      });

      claude.on('close', async (code) => {
        if (code === 0) {
          try {
            // Collect all modified files
            const allFiles = await this.collectAllFiles(tempDir);
            
            // Get main component code (fallback logic)
            let mainCode = '';
            if (allFiles['current.tsx']) {
              mainCode = allFiles['current.tsx'];
            } else {
              // Use first .tsx file found
              const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
              mainCode = tsxFile ? allFiles[tsxFile] : prototype.component_code;
            }
            
            // Save history entry and update prototype with all files
            await this.savePrototypeHistory(prototypeId, command, mainCode);
            await this.updatePrototype(prototypeId, mainCode, allFiles);
            
            res.write(`data: ${JSON.stringify({ type: 'complete', id: prototypeId })}\n\n`);
          } catch (error: any) {
            res.write(`data: ${JSON.stringify({ type: 'error', message: `Failed to save changes: ${error.message}` })}\n\n`);
          }
        } else {
          res.write(`data: ${JSON.stringify({ type: 'failed', error: 'Claude command failed' })}\n\n`);
        }
        
        // Cleanup
        await fs.rm(tempDir, { recursive: true, force: true });
        res.end();
      });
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

  private async savePrototypeHistory(prototypeId: string, command: string, code: string): Promise<void> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.savePrototypeHistory(prototypeId, command, code);
  }

  private async updatePrototype(id: string, code: string, files?: Record<string, string>): Promise<void> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.updatePrototype(id, code, files);
  }
}