import fs from 'fs-extra';
import path from 'path';

export default class WorkspaceManager {
  private workspacesRoot: string;
  private templatesDir: string;

  constructor() {
    // Configure directories from environment or use defaults
    this.workspacesRoot = process.env.WORKSPACES_DIR || path.resolve(__dirname, '../workspaces');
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
   * Initialize workspace by copying prototype templates
   */
  async initializeWorkspace(workspaceDir: string): Promise<void> {
    try {
      // Only copy if we're using workspace isolation (not development mode)
      if (process.env.WORKSPACES_DIR) {
        // Copy all prototype templates to workspace
        await fs.copy(this.templatesDir, workspaceDir, {
          // Preserve file permissions and timestamps
          preserveTimestamps: true,
          // Skip copying node_modules if they exist
          filter: (src: string) => !src.includes('node_modules')
        });
      }
    } catch (error) {
      console.error(`Failed to initialize workspace ${workspaceDir}:`, error);
      throw new Error(`Workspace initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Sync changes back from workspace to template directory
   * Only syncs if workspace isolation is enabled
   */
  async syncChangesBack(workspaceDir: string): Promise<void> {
    try {
      // Only sync if we're using workspace isolation
      if (process.env.WORKSPACES_DIR && await fs.pathExists(workspaceDir)) {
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
      // Only cleanup if we're using workspace isolation
      if (process.env.WORKSPACES_DIR) {
        const workspaceDir = path.join(this.workspacesRoot, `job-${jobId}`);
        if (await fs.pathExists(workspaceDir)) {
          await fs.remove(workspaceDir);
          console.log(`Cleaned up workspace for job ${jobId}`);
        }
      }
    } catch (error) {
      // Non-blocking error - log but don't fail
      console.error(`Failed to cleanup workspace for job ${jobId}:`, error);
    }
  }

  /**
   * Get the working directory for a job
   * Returns workspace dir if isolation is enabled, otherwise templates dir
   */
  getWorkingDirectory(jobId: string): string {
    if (process.env.WORKSPACES_DIR) {
      return path.join(this.workspacesRoot, `job-${jobId}`);
    }
    return this.templatesDir;
  }

  /**
   * Check if workspace isolation is enabled
   */
  isWorkspaceIsolationEnabled(): boolean {
    return !!process.env.WORKSPACES_DIR;
  }
}