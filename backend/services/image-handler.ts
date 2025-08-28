import sharp from 'sharp';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export interface ImageReference {
  id: string;
  prototype_id: string;
  version_id: string;
  filename: string;
  path: string;
  mime_type: string;
  size: number;
}

export class ImageHandler {

  
private uploadDir =
  process.env.UPLOAD_DIR ||
  (process.env.NODE_ENV === "production"
    ? "/data/uploads"
    : path.join(process.cwd(), "data/uploads"));
  
  /**
   * Process and save an image from base64 data
   */
  async processImage(
    base64Data: string,
    filename: string,
    prototypeId: string,
    versionId: string
  ): Promise<ImageReference> {
    // 1. Decode base64 (remove data URI prefix if present)
    const buffer = Buffer.from(
      base64Data.replace(/^data:image\/\w+;base64,/, ''), 
      'base64'
    );
    
    // 2. Validate image format using Sharp (also gets metadata)
    let metadata;
    try {
      metadata = await sharp(buffer).metadata();
    } catch (_error) {
      throw new Error('Invalid image file - cannot be processed');
    }
    
    if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) {
      throw new Error(`Unsupported image format: ${metadata.format || 'unknown'}. Only JPEG, PNG, and WebP are supported.`);
    }
    
    // 3. Validate size (5MB limit)
    if (buffer.length > 5 * 1024 * 1024) {
      throw new Error(`Image too large: ${(buffer.length / 1024 / 1024).toFixed(1)}MB. Maximum size is 5MB.`);
    }
    
    // 4. Sanitize with Sharp (resize, strip metadata, re-encode)
    const sanitized = await sharp(buffer)
      .resize(2048, 2048, { 
        fit: 'inside', 
        withoutEnlargement: true 
      })
      .jpeg({ quality: 90 })
      .toBuffer();
    
    // 5. Save to filesystem
    const imageId = randomUUID();
    const dir = path.join(this.uploadDir, prototypeId);
    await fs.mkdir(dir, { recursive: true });
    
    const imagePath = path.join(dir, `${versionId}-${imageId}.jpg`);
    await fs.writeFile(imagePath, sanitized);
    
    // Return relative path (remove process.cwd() prefix)
    const relativePath = path.relative(process.cwd(), imagePath);
    
    return {
      id: imageId,
      prototype_id: prototypeId,
      version_id: versionId,
      filename: filename,
      path: relativePath,
      mime_type: 'image/jpeg', // We always convert to JPEG
      size: sanitized.length
    };
  }
  
  /**
   * Copy an image from storage to Claude workspace
   */
  async copyToWorkspace(imagePath: string, workspaceDir: string, filename: string): Promise<void> {
    const sourcePath = path.join(process.cwd(), imagePath);
    const destPath = path.join(workspaceDir, filename);
    
    try {
      await fs.copyFile(sourcePath, destPath);
    } catch (error) {
      console.error(`Failed to copy image to workspace: ${error}`);
      throw new Error(`Failed to copy image ${filename} to workspace`);
    }
  }
  
  /**
   * Clean up all images for a prototype
   */
  async cleanup(prototypeId: string): Promise<void> {
    const dir = path.join(this.uploadDir, prototypeId);
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Failed to cleanup images for prototype ${prototypeId}:`, error);
      // Don't throw - cleanup failures shouldn't break other operations
    }
  }
  
  /**
   * Get the absolute path for an image
   */
  getAbsolutePath(relativePath: string): string {
    return path.join(process.cwd(), relativePath);
  }
  
  /**
   * Check if an image file exists
   */
  async exists(relativePath: string): Promise<boolean> {
    const absolutePath = this.getAbsolutePath(relativePath);
    try {
      await fs.access(absolutePath);
      return true;
    } catch {
      return false;
    }
  }
  
  /**
   * Ensure the uploads directory exists
   */
  async ensureUploadDir(): Promise<void> {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create uploads directory:', error);
      throw new Error('Failed to initialize image storage');
    }
  }
}