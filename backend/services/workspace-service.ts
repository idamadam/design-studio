import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

/**
 * WorkspaceService handles all file operations and temporary workspace management
 * for prototype creation and modification operations.
 */
export class WorkspaceService {
  private tempRoot = '/tmp/design-studio';

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  /**
   * Create a new temporary workspace directory
   */
  async createWorkspace(id?: string): Promise<string> {
    const workspaceId = id || randomUUID();
    const tempDir = path.join(this.tempRoot, workspaceId);
    await fs.mkdir(tempDir, { recursive: true });
    return tempDir;
  }

  /**
   * Restore prototype files from database into workspace
   */
  async restorePrototypeFiles(tempDir: string, files: Record<string, string>): Promise<void> {
    this.log('📁 [Workspace] Restoring prototype files to workspace');
    
    for (const [filePath, content] of Object.entries(files)) {
      const fullPath = path.join(tempDir, filePath);
      const dirPath = path.dirname(fullPath);
      
      await fs.mkdir(dirPath, { recursive: true });
      await fs.writeFile(fullPath, content as string);
    }
  }

  /**
   * Restore a single main component when no files structure exists
   */
  async restoreMainComponent(tempDir: string, mainComponent: string): Promise<void> {
    this.log('📁 [Workspace] Restoring main component to App.tsx');
    
    const currentPath = path.join(tempDir, 'App.tsx');
    await fs.writeFile(currentPath, mainComponent || '// No component code found');
  }

  /**
   * Collect all files from workspace directory
   */
  async collectAllFiles(tempDir: string): Promise<Record<string, string>> {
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
   * Clean up workspace directory
   */
  async cleanupWorkspace(tempDir: string): Promise<void> {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
      this.log('🧹 [Workspace] Cleaned up workspace:', tempDir);
    } catch (error) {
      console.warn('⚠️ [Workspace] Failed to cleanup workspace:', error);
    }
  }

  /**
   * Extract main component code from collected files
   */
  getMainComponent(allFiles: Record<string, string>): string {
    // Prefer App.tsx as the main component
    if (allFiles['App.tsx']) {
      return allFiles['App.tsx'];
    }
    
    // Fallback to any .tsx file
    const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
    return tsxFile ? allFiles[tsxFile] : '';
  }
}