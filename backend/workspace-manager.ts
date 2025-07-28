import fs from 'fs-extra';
import path from 'path';

export default class WorkspaceManager {
  private workspacesRoot: string;
  private templatesDir: string;

  constructor() {
    // WORKSPACES_DIR is required for workspace isolation
    if (!process.env.WORKSPACES_DIR) {
      throw new Error('WORKSPACES_DIR environment variable is required. Please set it in your .env file.');
    }
    
    this.workspacesRoot = process.env.WORKSPACES_DIR;
    this.templatesDir = process.env.PROTOTYPES_TEMPLATE_DIR || path.resolve(__dirname, '../ui/prototypes');
  }

  /**
   * Create an isolated workspace directory for a job
   */
  async createWorkspace(jobId: string): Promise<string> {
    const workspaceDir = path.join(this.workspacesRoot, `job-${jobId}`);
    await fs.ensureDir(workspaceDir);
    return workspaceDir;
  }

  /**
   * Initialize workspace by copying prototype templates and workspace-specific files
   */
  async initializeWorkspace(workspaceDir: string): Promise<void> {
    try {
      // Copy all prototype templates to workspace
      await fs.copy(this.templatesDir, workspaceDir, {
        // Preserve file permissions and timestamps
        preserveTimestamps: true,
        // Skip copying node_modules if they exist
        filter: (src: string) => !src.includes('node_modules')
      });

      // Copy workspace-specific CLAUDE.md with specialized instructions
      const workspacesConfigDir = path.resolve(__dirname, 'workspaces');
      const workspaceClaudeMd = path.join(workspacesConfigDir, 'CLAUDE.md');
      if (await fs.pathExists(workspaceClaudeMd)) {
        await fs.copy(workspaceClaudeMd, path.join(workspaceDir, 'CLAUDE.md'));
      }

      // Copy workspace-specific .claude folder
      const workspaceClaudeFolder = path.join(workspacesConfigDir, '.claude');
      if (await fs.pathExists(workspaceClaudeFolder)) {
        await fs.copy(workspaceClaudeFolder, path.join(workspaceDir, '.claude'), {
          preserveTimestamps: true
        });
      }
    } catch (error) {
      console.error(`Failed to initialize workspace ${workspaceDir}:`, error);
      throw new Error(`Workspace initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Sync changes back from workspace to template directory
   */
  async syncChangesBack(workspaceDir: string): Promise<void> {
    try {
      if (await fs.pathExists(workspaceDir)) {
        // Sync changes back to templates directory
        // This preserves any changes made during job execution
        await fs.copy(workspaceDir, this.templatesDir, {
          overwrite: true,
          preserveTimestamps: true,
          // Skip copying workspace-specific files
          filter: (src: string) => !src.includes('node_modules') && !src.includes('.git')
        });
      }
    } catch (error) {
      // Non-blocking error - log but don't fail the job
      console.error(`Failed to sync changes back from workspace ${workspaceDir}:`, error);
    }
  }

  /**
   * Clean up workspace directory after job completion
   */
  async cleanupWorkspace(jobId: string): Promise<void> {
    try {
      const workspaceDir = path.join(this.workspacesRoot, `job-${jobId}`);
      if (await fs.pathExists(workspaceDir)) {
        await fs.remove(workspaceDir);
        console.log(`Cleaned up workspace for job ${jobId}`);
      }
    } catch (error) {
      // Non-blocking error - log but don't fail
      console.error(`Failed to cleanup workspace for job ${jobId}:`, error);
    }
  }

  /**
   * Get the working directory for a job
   */
  getWorkingDirectory(jobId: string): string {
    return path.join(this.workspacesRoot, `job-${jobId}`);
  }

}