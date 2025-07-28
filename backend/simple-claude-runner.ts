import { spawn } from 'child_process';
import { Response } from 'express';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';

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
              // Read generated files and save to database
              const currentPath = path.join(tempDir, 'current.tsx');
              const code = await fs.readFile(currentPath, 'utf-8');
              
              // Save to database
              await this.savePrototype(id, idea, code);
              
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

      // Write existing code to temp directory
      const currentPath = path.join(tempDir, 'current.tsx');
      await fs.writeFile(currentPath, prototype.component_code);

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
            // Read modified files and update database
            const modifiedCode = await fs.readFile(currentPath, 'utf-8');
            
            // Save history entry and update prototype
            await this.savePrototypeHistory(prototypeId, command, modifiedCode);
            await this.updatePrototype(prototypeId, modifiedCode);
            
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

  private async savePrototype(id: string, title: string, code: string): Promise<void> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.savePrototype(id, title, code);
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

  private async updatePrototype(id: string, code: string): Promise<void> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase();
    await db.updatePrototype(id, code);
  }
}