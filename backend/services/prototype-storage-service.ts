import type { RunData } from '../types';

/**
 * PrototypeStorageService centralizes all database operations for prototypes,
 * versions, and run tracking data.
 */
export class PrototypeStorageService {
  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  /**
   * Save a new prototype to the database
   */
  async savePrototype(
    id: string, 
    title: string, 
    code: string, 
    description?: string, 
    files?: Record<string, string>, 
    compiled?: {js: string, css: string}, 
    finalResponse?: string, 
    prompt?: string,
    userId?: string,
    designSystem?: string
  ): Promise<string> {
    const { SimpleDatabase } = await import('../simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    
    try {
      const versionId = await db.savePrototype(id, title, code, description, files, compiled, finalResponse, prompt, userId, designSystem);
      this.log('💾 [Storage] Saved new prototype:', { id, title, versionId, userId });
      return versionId;
    } finally {
      db.close();
    }
  }

  /**
   * Get prototype by ID from database
   */
  async getPrototype(id: string): Promise<any> {
    const { SimpleDatabase } = await import('../simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    
    try {
      const prototype = await db.getPrototype(id);
      this.log('📖 [Storage] Retrieved prototype:', { id, found: !!prototype });
      return prototype;
    } finally {
      db.close();
    }
  }

  /**
   * Add a new version to an existing prototype
   */
  async addPrototypeVersion(
    prototypeId: string, 
    prompt: string, 
    files: Record<string, string>, 
    compiled?: {js: string, css: string}, 
    finalResponse?: string,
    designSystem?: string
  ): Promise<string> {
    const { SimpleDatabase } = await import('../simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    
    try {
      const versionId = await db.addPrototypeVersion(prototypeId, prompt, files, compiled, finalResponse, designSystem);
      this.log('📝 [Storage] Added prototype version:', { prototypeId, versionId });
      return versionId;
    } finally {
      db.close();
    }
  }

  /**
   * Save run tracking data to database
   */
  async logRunData(data: RunData): Promise<void> {
    try {
      const { SimpleDatabase } = await import('../simple-database');
      const db = new SimpleDatabase(); // Will use DB_PATH env var if set
      
      try {
        await db.saveRunData(data);
        
        const logData: any = {
          runId: data.runId,
          success: data.success,
          cost: data.totalCost,
          tokens: `${data.inputTokens}/${data.outputTokens}`
        };
        
        // Add context tokens if available (only for modify operations)
        if (data.requestType === 'modify' && (data as any).contextTokens) {
          logData.contextTokens = (data as any).contextTokens;
        }
        
        this.log('📊 [Storage] Logged run data:', logData);
      } finally {
        db.close();
      }
    } catch (error) {
      console.error('❌ [Storage] Failed to log run data:', error);
    }
  }

  /**
   * Get main component from files or database
   */
  getMainComponent(files: Record<string, string>): string {
    const { SimpleDatabase } = require('../simple-database');
    const db = new SimpleDatabase();
    return db.getMainComponent(files);
  }
}