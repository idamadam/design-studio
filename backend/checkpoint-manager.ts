import fs from 'fs-extra';
import path from 'path';

/**
 * Simple checkpoint interface for tracking prototype file snapshots
 */
export interface Checkpoint {
  filename: string;       // e.g., "2025-01-27-14-30-00.tsx"
  createdAt: Date;
  jobId?: string;        // Optional job ID if created by job
  size: number;          // File size in bytes
}

/**
 * CheckpointManager handles automatic versioning for prototypes.
 * 
 * Instead of manual versioning (v1.tsx, v2.tsx), users work on current.tsx
 * and the system automatically creates timestamped checkpoints.
 */
export class CheckpointManager {
  private prototypesBasePath: string;

  constructor(prototypesBasePath: string = path.join(__dirname, '../ui/prototypes')) {
    this.prototypesBasePath = prototypesBasePath;
  }

  /**
   * Creates a checkpoint of the current prototype file
   * @param prototypeId - The prototype identifier (folder name)
   * @param jobId - Optional job ID if created by a job
   * @returns The checkpoint filename
   */
  async createCheckpoint(prototypeId: string, jobId?: string): Promise<string> {
    try {
      const prototypePath = path.join(this.prototypesBasePath, prototypeId);
      const checkpointsPath = path.join(prototypePath, 'checkpoints');
      
      // Ensure checkpoints directory exists
      await fs.ensureDir(checkpointsPath);

      // Find source file - prefer current.tsx, fallback to highest version
      const sourceFile = await this.findSourceFile(prototypePath);
      if (!sourceFile) {
        throw new Error(`No source file found for prototype ${prototypeId}`);
      }

      // Generate timestamp-based filename
      const timestamp = this.generateTimestamp();
      const checkpointFilename = `${timestamp}.tsx`;
      const checkpointPath = path.join(checkpointsPath, checkpointFilename);

      // Copy the file to checkpoint
      await fs.copy(sourceFile, checkpointPath);

      // Log success
      console.log(`Checkpoint created: ${checkpointFilename} for prototype ${prototypeId}${jobId ? ` (job: ${jobId})` : ''}`);

      return checkpointFilename;
    } catch (error) {
      // Log error but don't throw to avoid blocking job execution
      console.error(`Failed to create checkpoint for ${prototypeId}:`, error);
      throw error;
    }
  }

  /**
   * Lists all checkpoints for a prototype
   * @param prototypeId - The prototype identifier
   * @returns Array of checkpoint information
   */
  async listCheckpoints(prototypeId: string): Promise<Checkpoint[]> {
    try {
      const checkpointsPath = path.join(this.prototypesBasePath, prototypeId, 'checkpoints');
      
      // Check if checkpoints directory exists
      if (!await fs.pathExists(checkpointsPath)) {
        return [];
      }

      // Read all .tsx files in checkpoints directory
      const files = await fs.readdir(checkpointsPath);
      const tsxFiles = files.filter(f => f.endsWith('.tsx'));

      // Get file stats and build checkpoint objects
      const checkpoints: Checkpoint[] = await Promise.all(
        tsxFiles.map(async (filename) => {
          const filePath = path.join(checkpointsPath, filename);
          const stats = await fs.stat(filePath);
          
          // Parse timestamp from filename
          const createdAt = this.parseTimestampFromFilename(filename);
          
          return {
            filename,
            createdAt,
            size: stats.size,
            // jobId would need to be stored separately (e.g., in metadata file)
            // For v1, we'll leave it undefined
          };
        })
      );

      // Sort by creation date (newest first)
      return checkpoints.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (error) {
      console.error(`Failed to list checkpoints for ${prototypeId}:`, error);
      return [];
    }
  }

  /**
   * Restores a prototype from a checkpoint
   * @param prototypeId - The prototype identifier
   * @param checkpointFilename - The checkpoint filename to restore
   */
  async restoreCheckpoint(prototypeId: string, checkpointFilename: string): Promise<void> {
    try {
      const prototypePath = path.join(this.prototypesBasePath, prototypeId);
      const checkpointPath = path.join(prototypePath, 'checkpoints', checkpointFilename);
      const currentPath = path.join(prototypePath, 'current.tsx');

      // Verify checkpoint exists
      if (!await fs.pathExists(checkpointPath)) {
        throw new Error(`Checkpoint ${checkpointFilename} not found for prototype ${prototypeId}`);
      }

      // Create a checkpoint of current state before restoring
      if (await fs.pathExists(currentPath)) {
        await this.createCheckpoint(prototypeId);
      }

      // Restore the checkpoint to current.tsx
      await fs.copy(checkpointPath, currentPath, { overwrite: true });

      console.log(`Restored checkpoint ${checkpointFilename} for prototype ${prototypeId}`);
    } catch (error) {
      console.error(`Failed to restore checkpoint for ${prototypeId}:`, error);
      throw error;
    }
  }

  /**
   * Finds the source file to checkpoint (current.tsx or highest version)
   * @param prototypePath - Path to the prototype directory
   * @returns Path to the source file
   */
  private async findSourceFile(prototypePath: string): Promise<string | null> {
    const currentPath = path.join(prototypePath, 'current.tsx');
    
    // Check if current.tsx exists
    if (await fs.pathExists(currentPath)) {
      return currentPath;
    }

    // Otherwise, find highest version file
    const files = await fs.readdir(prototypePath);
    const versionFiles = files
      .filter(f => /^v\d+\.tsx$/.test(f))
      .sort((a, b) => {
        const versionA = parseInt(a.match(/v(\d+)/)?.[1] || '0');
        const versionB = parseInt(b.match(/v(\d+)/)?.[1] || '0');
        return versionB - versionA;
      });

    if (versionFiles.length > 0) {
      return path.join(prototypePath, versionFiles[0]);
    }

    return null;
  }

  /**
   * Generates a timestamp string in YYYY-MM-DD-HH-mm-ss format
   * @returns Formatted timestamp string
   */
  private generateTimestamp(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day}-${hours}-${minutes}-${seconds}`;
  }

  /**
   * Parses a timestamp from a checkpoint filename
   * @param filename - The checkpoint filename
   * @returns Date object
   */
  private parseTimestampFromFilename(filename: string): Date {
    // Extract timestamp from filename (e.g., "2025-01-27-14-30-00.tsx")
    const match = filename.match(/(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})-(\d{2})/);
    
    if (!match) {
      // Fallback to current date if parsing fails
      return new Date();
    }

    const [, year, month, day, hours, minutes, seconds] = match;
    return new Date(
      parseInt(year),
      parseInt(month) - 1, // Month is 0-indexed
      parseInt(day),
      parseInt(hours),
      parseInt(minutes),
      parseInt(seconds)
    );
  }
}

// Export singleton instance for convenience
export const checkpointManager = new CheckpointManager();