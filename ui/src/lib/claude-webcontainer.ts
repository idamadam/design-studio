import { WebContainer } from '@webcontainer/api';
import { secretStore } from './secret-store';

export interface ClaudeCommandResult {
  success: boolean;
  output: string;
  error?: string;
}

export interface FileChangeEvent {
  type: 'file_changed' | 'file_created' | 'file_deleted';
  path: string;
  content?: string;
}

export class ClaudeWebContainerIntegration {
  private container: WebContainer;
  private claudeInstalled = false;
  private fileWatchers: Array<(event: FileChangeEvent) => void> = [];

  constructor(container: WebContainer) {
    this.container = container;
    this.setupFileWatching();
  }

  /**
   * Install Claude CLI in the WebContainer
   */
  async installClaude(): Promise<void> {
    if (this.claudeInstalled) {
      return;
    }

    console.log('Installing Claude CLI in WebContainer...');
    
    try {
      // Install Claude CLI as a project dependency
      const installProcess = await this.container.spawn('npm', [
        'install', '@anthropic-ai/claude-code', '--save-dev'
      ]);
      
      // Stream install output with minimal logging
      installProcess.output.pipeTo(new WritableStream({
        write(data) {
          // Only log completion messages
          if (data.includes('added') || data.includes('packages')) {
            console.log('🤖 Claude CLI:', data.trim());
          }
        }
      }));

      const exitCode = await installProcess.exit;
      if (exitCode !== 0) {
        throw new Error(`Claude CLI installation failed with exit code ${exitCode}`);
      }

      this.claudeInstalled = true;
      console.log('Claude CLI installed successfully');
    } catch (error) {
      console.error('Failed to install Claude CLI:', error);
      throw error;
    }
  }

  /**
   * Check if Claude CLI is available
   */
  async isClaudeAvailable(): Promise<boolean> {
    if (!this.claudeInstalled) {
      return false;
    }

    try {
      const checkProcess = await this.container.spawn('npx', ['claude', '--version']);
      const exitCode = await checkProcess.exit;
      return exitCode === 0;
    } catch {
      return false;
    }
  }

  /**
   * Execute a Claude command
   */
  async executeClaudeCommand(
    command: string, 
    onOutput?: (output: string) => void
  ): Promise<ClaudeCommandResult> {
    if (!this.claudeInstalled) {
      await this.installClaude();
    }

    // Check if API key is available
    const apiKey = secretStore.getSecret('ANTHROPIC_API_KEY');
    if (!apiKey) {
      return {
        success: false,
        output: '',
        error: 'No API key available. Please provide your Anthropic API key.'
      };
    }

    console.log('Executing Claude command:', command);
    
    try {
      // Set environment variable for the command
      const env = { ANTHROPIC_API_KEY: apiKey };
      
      // Execute Claude command
      const process = await this.container.spawn('npx', ['claude', ...command.split(' ')], {
        env: { ...process.env, ...env }
      });
      
      let output = '';
      let errorOutput = '';
      
      // Stream output
      process.output.pipeTo(new WritableStream({
        write(data) {
          output += data;
          onOutput?.(data);
          // Only log significant Claude output, not verbose details
          const trimmed = data.trim();
          if (trimmed.length > 0 && !trimmed.startsWith('[') && !trimmed.includes('token')) {
            console.log('🤖 Claude:', trimmed);
          }
        }
      }));

      // Stream error output
      process.error?.pipeTo(new WritableStream({
        write(data) {
          errorOutput += data;
          console.error('🤖 Claude error:', data.trim());
        }
      }));

      const exitCode = await process.exit;
      
      if (exitCode === 0) {
        return {
          success: true,
          output: output
        };
      } else {
        return {
          success: false,
          output: output,
          error: errorOutput || `Command failed with exit code ${exitCode}`
        };
      }
    } catch (error) {
      console.error('Failed to execute Claude command:', error);
      return {
        success: false,
        output: '',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Use Claude to modify a specific file
   */
  async modifyFile(
    filePath: string, 
    instruction: string,
    onOutput?: (output: string) => void
  ): Promise<ClaudeCommandResult> {
    const command = `modify "${instruction}" --target "${filePath}"`;
    return this.executeClaudeCommand(command, onOutput);
  }

  /**
   * Use Claude to create a new file
   */
  async createFile(
    filePath: string, 
    description: string,
    onOutput?: (output: string) => void
  ): Promise<ClaudeCommandResult> {
    const command = `create "${description}" --output "${filePath}"`;
    return this.executeClaudeCommand(command, onOutput);
  }

  /**
   * Ask Claude a question about the codebase
   */
  async askQuestion(
    question: string,
    onOutput?: (output: string) => void
  ): Promise<ClaudeCommandResult> {
    const command = `ask "${question}"`;
    return this.executeClaudeCommand(command, onOutput);
  }

  /**
   * Set up file watching for real-time updates
   */
  private setupFileWatching(): void {
    // Watch for file changes in the WebContainer
    // Note: This is a simplified implementation
    // In practice, you'd use the WebContainer's file system events
    setInterval(async () => {
      try {
        // Check for changes in key files
        const srcFiles = await this.container.fs.readdir('src', { withFileTypes: true });
        
        // This is a basic implementation - in production you'd want
        // more sophisticated change detection
        
      } catch (error) {
        // Ignore errors for now
      }
    }, 1000);
  }

  /**
   * Add a file change listener
   */
  onFileChange(callback: (event: FileChangeEvent) => void): void {
    this.fileWatchers.push(callback);
  }

  /**
   * Remove a file change listener
   */
  removeFileChangeListener(callback: (event: FileChangeEvent) => void): void {
    const index = this.fileWatchers.indexOf(callback);
    if (index > -1) {
      this.fileWatchers.splice(index, 1);
    }
  }

  /**
   * Get the current state of a file
   */
  async readFile(filePath: string): Promise<string | null> {
    try {
      return await this.container.fs.readFile(filePath, 'utf-8');
    } catch (error) {
      console.error(`Failed to read file ${filePath}:`, error);
      return null;
    }
  }

  /**
   * Write content to a file
   */
  async writeFile(filePath: string, content: string): Promise<boolean> {
    try {
      await this.container.fs.writeFile(filePath, content);
      
      // Notify file change listeners
      this.fileWatchers.forEach(callback => {
        callback({
          type: 'file_changed',
          path: filePath,
          content: content
        });
      });
      
      return true;
    } catch (error) {
      console.error(`Failed to write file ${filePath}:`, error);
      return false;
    }
  }

  /**
   * List files in a directory
   */
  async listFiles(dirPath: string = '.'): Promise<string[]> {
    try {
      const entries = await this.container.fs.readdir(dirPath, { withFileTypes: true });
      return entries
        .filter(entry => entry.isFile())
        .map(entry => entry.name);
    } catch (error) {
      console.error(`Failed to list files in ${dirPath}:`, error);
      return [];
    }
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.fileWatchers = [];
  }
}