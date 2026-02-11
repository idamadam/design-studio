import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { RunData } from './types';
import type { ImageReference } from './services/image-handler';

export class SimpleDatabase {
  private db: Database.Database;

  constructor(dbPath?: string) {
    // Priority: explicit path > DB_PATH env var > DATABASE_PATH env var > default
    const finalPath = dbPath || 
                      process.env.DB_PATH || 
                      process.env.DATABASE_PATH || 
                      'prototypes.db';
    
    // Ensure the directory exists for the database file
    const dbDir = path.dirname(finalPath);
    if (dbDir !== '.' && !fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
      if (process.env.NODE_ENV !== 'test') {
        console.log(`📁 Created database directory: ${dbDir}`);
      }
    }
    
    // Log which database path is being used for debugging
    if (process.env.NODE_ENV !== 'test') {
      console.log(`📂 Using database path: ${finalPath}`);
    }
    
    this.db = new Database(finalPath);
    this.init();
  }

  private init() {
    this.createSchema();
    this.runMigrations();
  }

  private createSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        user_id TEXT,
        current_version_id TEXT,
        version_count INTEGER DEFAULT 0,
        version_ids TEXT DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (current_version_id) REFERENCES prototype_files(id)
      );

      CREATE TABLE IF NOT EXISTS prototype_files (
        id TEXT PRIMARY KEY,
        prototype_id TEXT NOT NULL,
        prompt TEXT,
        files_json TEXT NOT NULL,
        compiled_js TEXT,
        compiled_css TEXT,
        compilation_timestamp TIMESTAMP,
        final_response TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS llm_runs (
        run_id TEXT PRIMARY KEY,
        
        -- Relationships (nullable for failed runs)
        prototype_id TEXT,
        version_id TEXT,
        parent_version_id TEXT,  -- For modifications: what version we started from
        
        -- Request data
        prompt TEXT NOT NULL,
        request_type TEXT NOT NULL,  -- 'create' or 'modify'
        system_prompt TEXT,  -- Full system prompt for version tracking
        
        -- Full model outputs (critical for evals)
        raw_messages TEXT,  -- Complete JSON array of all streamed messages
        final_response TEXT,  -- Complete final message from model
        generated_code TEXT,  -- Extracted generated code
        
        -- Core metrics
        success BOOLEAN,
        total_cost REAL,
        input_tokens INTEGER,
        output_tokens INTEGER,
        
        -- Metadata
        user_id TEXT,  -- Hashed/generated user ID, no PII
        session_id TEXT,  -- From Claude Code SDK
        provider TEXT,  -- From SDK response
        model TEXT,  -- From SDK response, no default
        duration_ms INTEGER,
        compilation_duration_ms INTEGER,
        
        -- Error tracking
        error_message TEXT,
        error_type TEXT,  -- 'timeout', 'compilation', 'api_error', etc.
        
        -- File artifacts
        generated_files_count INTEGER,
        generated_files_paths TEXT,  -- JSON array
        compiled_js_size INTEGER,
        compiled_css_size INTEGER,
        
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES prototype_files(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_version_id) REFERENCES prototype_files(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS prototype_images (
        id TEXT PRIMARY KEY,
        prototype_id TEXT,
        version_id TEXT,
        filename TEXT,
        path TEXT,
        mime_type TEXT,
        size INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES prototype_files(id) ON DELETE CASCADE
      );
    `);


    // Add indices for llm_runs performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_llm_runs_user ON llm_runs(user_id);
      CREATE INDEX IF NOT EXISTS idx_llm_runs_prototype ON llm_runs(prototype_id);
      CREATE INDEX IF NOT EXISTS idx_llm_runs_success ON llm_runs(success);
      CREATE INDEX IF NOT EXISTS idx_llm_runs_created ON llm_runs(created_at);
      CREATE INDEX IF NOT EXISTS idx_llm_runs_prototype_version ON llm_runs(prototype_id, version_id, created_at DESC);
      
      -- Indices for prototype_images performance
      CREATE INDEX IF NOT EXISTS idx_images_prototype ON prototype_images(prototype_id);
      CREATE INDEX IF NOT EXISTS idx_images_version ON prototype_images(version_id);
      CREATE INDEX IF NOT EXISTS idx_images_prototype_version ON prototype_images(prototype_id, version_id);
    `);

    // Continue with triggers
    this.db.exec(`
      -- Triggers to maintain version_count and version_ids automatically
      CREATE TRIGGER IF NOT EXISTS update_version_count_insert
      AFTER INSERT ON prototype_files
      BEGIN
        UPDATE prototypes 
        SET 
          version_count = (SELECT COUNT(*) FROM prototype_files WHERE prototype_id = NEW.prototype_id),
          version_ids = (SELECT json_group_array(id) FROM prototype_files WHERE prototype_id = NEW.prototype_id ORDER BY created_at ASC)
        WHERE id = NEW.prototype_id;
      END;

      CREATE TRIGGER IF NOT EXISTS update_version_count_delete
      AFTER DELETE ON prototype_files
      BEGIN
        UPDATE prototypes 
        SET 
          version_count = (SELECT COUNT(*) FROM prototype_files WHERE prototype_id = OLD.prototype_id),
          version_ids = (SELECT json_group_array(id) FROM prototype_files WHERE prototype_id = OLD.prototype_id ORDER BY created_at ASC)
        WHERE id = OLD.prototype_id;
      END;
    `);
  }

  private runMigrations(): void {
    // Migration: Add final_response column to prototype_files if it doesn't exist
    try {
      this.db.exec(`ALTER TABLE prototype_files ADD COLUMN final_response TEXT;`);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Added final_response column to prototype_files table');
      }
    } catch (error) {
      // Column already exists, ignore error
      if (!(error as Error).message.includes('duplicate column name')) {
        console.error('Migration error:', error);
      }
    }

    // Migration: Populate final_response from llm_runs for existing prototypes
    try {
      this.db.exec(`
        UPDATE prototype_files 
        SET final_response = (
          SELECT final_response FROM llm_runs 
          WHERE llm_runs.version_id = prototype_files.id 
          AND success = 1
          ORDER BY created_at DESC LIMIT 1
        )
        WHERE prototype_files.final_response IS NULL
        AND EXISTS (
          SELECT 1 FROM llm_runs 
          WHERE llm_runs.version_id = prototype_files.id
          AND success = 1
        );
      `);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Populated final_response from llm_runs data');
      }
    } catch (error) {
      console.error('Migration error (populate final_response):', error);
    }

    // Migration: Add user_id column to prototypes if it doesn't exist
    try {
      this.db.exec(`ALTER TABLE prototypes ADD COLUMN user_id TEXT;`);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Added user_id column to prototypes table');
      }
    } catch (error) {
      // Column already exists, ignore error
      if (!(error as Error).message.includes('duplicate column name')) {
        console.error('Migration error (add user_id):', error);
      }
    }

    // Migration: Populate user_id for existing prototypes using admin user ID
    try {
      const adminUserIds = process.env.ADMIN_USER_IDS?.split(',') || [];
      const defaultUserId = adminUserIds[0]; // Use first admin as default owner

      if (defaultUserId) {
        const result = this.db.prepare(`
          UPDATE prototypes 
          SET user_id = ? 
          WHERE user_id IS NULL
        `).run(defaultUserId);
        
        if (process.env.NODE_ENV !== 'test' && (result as any).changes > 0) {
          console.log(`📄 Assigned ${(result as any).changes} existing prototypes to admin user: ${defaultUserId}`);
        }
      } else {
        console.warn('⚠️  No ADMIN_USER_IDS configured - existing prototypes will remain unassigned');
      }
    } catch (error) {
      console.error('Migration error (populate user_id):', error);
    }

    // Migration: Add index on user_id column after column is added
    try {
      this.db.exec(`CREATE INDEX IF NOT EXISTS idx_prototypes_user ON prototypes(user_id);`);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Added index on prototypes.user_id column');
      }
    } catch (error) {
      console.error('Migration error (add user_id index):', error);
    }

    // Migration: Add design_system column to prototypes if it doesn't exist
    try {
      this.db.exec(`ALTER TABLE prototypes ADD COLUMN design_system TEXT DEFAULT 'default';`);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Added design_system column to prototypes table');
      }
    } catch (error) {
      // Column already exists, ignore error
      if (!(error as Error).message.includes('duplicate column name')) {
        console.error('Migration error (add design_system):', error);
      }
    }

    // Migration: Add design_system column to prototype_files if it doesn't exist
    try {
      this.db.exec(`ALTER TABLE prototype_files ADD COLUMN design_system TEXT DEFAULT 'default';`);
      if (process.env.NODE_ENV !== 'test') {
        console.log('📄 Added design_system column to prototype_files table');
      }
    } catch (error) {
      // Column already exists, ignore error
      if (!(error as Error).message.includes('duplicate column name')) {
        console.error('Migration error (add design_system to files):', error);
      }
    }
  }

  async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>, compiled?: {js: string, css: string}, finalResponse?: string, prompt?: string, userId?: string, designSystem?: string): Promise<string> {
    // Convert single code to files format if no files provided
    const finalFiles = files || { 'App.tsx': code };
    const versionId = randomUUID();
    
    // Step 1: Create prototype metadata without current_version_id (to avoid FK constraint)
    this.db.prepare(`
      INSERT INTO prototypes (id, title, description, user_id, design_system, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, title, description || '', userId, designSystem || 'default');
    
    // Step 2: Create initial version with compiled assets
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, compiled_js, compiled_css, final_response, compilation_timestamp, design_system, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP)
    `).run(versionId, id, prompt || 'Initial version', JSON.stringify(finalFiles), compiled?.js || null, compiled?.css || null, finalResponse || null, designSystem || 'default');
    
    // Step 3: Update current_version_id now that the version exists
    this.db.prepare(`
      UPDATE prototypes SET current_version_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(versionId, id);
    
    return versionId;
  }

  async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}, finalResponse?: string, designSystem?: string): Promise<string> {
    const versionId = randomUUID();
    
    // Insert new version with compiled assets
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, compiled_js, compiled_css, final_response, compilation_timestamp, design_system, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP)
    `).run(versionId, prototypeId, prompt, JSON.stringify(files), compiled?.js || null, compiled?.css || null, finalResponse || null, designSystem || 'default');
    
    // Update current_version_id and updated_at
    this.db.prepare(`
      UPDATE prototypes 
      SET current_version_id = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(versionId, prototypeId);
    
    return versionId;
  }

  async getPrototype(id: string, userId?: string): Promise<any> {
    let stmt: any;
    let result: any;
    
    if (userId) {
      stmt = this.db.prepare(`
        SELECT p.*, f.files_json, f.compiled_js, f.compiled_css, f.compilation_timestamp, f.created_at as last_modified, f.prompt as last_prompt
        FROM prototypes p
        JOIN prototype_files f ON p.current_version_id = f.id
        WHERE p.id = ? AND p.user_id = ?
      `);
      result = stmt.get(id, userId) as any;
    } else {
      // Fallback for backward compatibility - no user filtering
      stmt = this.db.prepare(`
        SELECT p.*, f.files_json, f.compiled_js, f.compiled_css, f.compilation_timestamp, f.created_at as last_modified, f.prompt as last_prompt
        FROM prototypes p
        JOIN prototype_files f ON p.current_version_id = f.id
        WHERE p.id = ?
      `);
      result = stmt.get(id) as any;
    }
    
    if (result && result.files_json) {
      result.files = JSON.parse(result.files_json);
    }
    return result;
  }

  async getAllPrototypes(userId?: string): Promise<any[]> {
    if (userId) {
      const stmt = this.db.prepare(`
        SELECT id, title, description, version_count, created_at, updated_at 
        FROM prototypes 
        WHERE user_id = ?
        ORDER BY updated_at DESC
      `);
      return stmt.all(userId);
    } else {
      // Fallback for backward compatibility - return all prototypes
      const stmt = this.db.prepare(`
        SELECT id, title, description, version_count, created_at, updated_at 
        FROM prototypes 
        ORDER BY updated_at DESC
      `);
      return stmt.all();
    }
  }


  async getPrototypeFiles(versionId: string): Promise<any> {
    const stmt = this.db.prepare('SELECT * FROM prototype_files WHERE id = ?');
    const result = stmt.get(versionId) as any;
    if (result && result.files_json) {
      result.files = JSON.parse(result.files_json);
    }
    return result;
  }

  async getPrototypeHistory(prototypeId: string): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM prototype_files 
      WHERE prototype_id = ? 
      ORDER BY created_at DESC
    `);
    
    return stmt.all(prototypeId);
  }

  async getPrototypeHistoryMetadata(prototypeId: string): Promise<any> {
    // Get basic prototype info for total count
    const prototypeStmt = this.db.prepare(`
      SELECT version_count, current_version_id FROM prototypes WHERE id = ?
    `);
    const prototype = prototypeStmt.get(prototypeId) as any;
    
    if (!prototype) {
      throw new Error('Prototype not found');
    }

    // Get version history with sequential numbering
    const versionsStmt = this.db.prepare(`
      SELECT 
        id,
        prompt,
        created_at,
        ROW_NUMBER() OVER (ORDER BY created_at ASC) as version_number
      FROM prototype_files 
      WHERE prototype_id = ? 
      ORDER BY created_at DESC
    `);
    
    const versions = versionsStmt.all(prototypeId) as any[];
    
    // Add is_current flag and format response
    const formattedVersions = versions.map(version => ({
      id: version.id,
      version_number: version.version_number,
      prompt: version.prompt || 'Initial version',
      created_at: version.created_at,
      is_current: version.id === prototype.current_version_id
    }));

    return {
      versions: formattedVersions,
      total_count: prototype.version_count,
      showing_recent: Math.min(formattedVersions.length, 10) // Show up to 10 recent versions
    };
  }

  // Helper method to extract main component from files
  getMainComponent(files: Record<string, string>): string {
    return files['App.tsx'] || files['src/App.tsx'] || '';
  }

  async updateVersionCompiledAssets(versionId: string, compiled: {js: string, css: string}): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE prototype_files 
      SET compiled_js = ?, compiled_css = ?, compilation_timestamp = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    
    stmt.run(compiled.js, compiled.css, versionId);
  }

  getMissingCompiledVersions(): any[] {
    const stmt = this.db.prepare(`
      SELECT id, prototype_id, prompt, created_at 
      FROM prototype_files 
      WHERE compiled_js IS NULL OR compiled_css IS NULL 
      ORDER BY created_at
    `);
    
    return stmt.all();
  }

  async saveRunData(runData: RunData): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO llm_runs (
        run_id, prototype_id, version_id, parent_version_id,
        prompt, request_type, system_prompt, raw_messages, final_response, generated_code,
        success, input_tokens, output_tokens, total_cost,
        user_id, session_id, provider, model, duration_ms, compilation_duration_ms,
        error_message, error_type, generated_files_count, generated_files_paths,
        compiled_js_size, compiled_css_size, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
      )
    `);
    
    stmt.run(
      runData.runId,
      runData.prototypeId,
      runData.versionId,
      runData.parentVersionId || null,
      runData.prompt,
      runData.requestType,
      runData.systemPrompt,
      JSON.stringify(runData.rawMessages),
      runData.finalResponse,
      runData.generatedCode,
      runData.success ? 1 : 0,
      runData.inputTokens,
      runData.outputTokens,
      runData.totalCost,
      runData.userId || null,
      runData.sessionId || null,
      runData.provider || null,
      runData.model || null,
      runData.duration,
      runData.compilationDuration || null,
      runData.errorMessage || null,
      runData.errorType || null,
      runData.generatedFilesCount || null,
      runData.generatedFilesPaths ? JSON.stringify(runData.generatedFilesPaths) : null,
      runData.compiledJsSize || null,
      runData.compiledCssSize || null
    );
  }

  async getRunAnalytics(days: number = 7): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT 
        DATE(created_at) as day,
        COUNT(*) as total_runs,
        COUNT(DISTINCT prototype_id) as unique_prototypes,
        ROUND(AVG(CASE WHEN success THEN 1.0 ELSE 0.0 END) * 100, 1) as success_rate,
        ROUND(SUM(total_cost), 2) as daily_cost,
        ROUND(AVG(total_cost), 3) as cost_per_run
      FROM llm_runs
      WHERE created_at > datetime('now', '-' || ? || ' days')
      GROUP BY DATE(created_at)
      ORDER BY day DESC
    `);
    return stmt.all(days);
  }

  async getFailureAnalysis(): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT 
        error_type,
        COUNT(*) as failure_count,
        SUM(total_cost) as wasted_cost,
        substr(error_message, 1, 100) as sample_error
      FROM llm_runs
      WHERE success = FALSE
      GROUP BY error_type
      ORDER BY failure_count DESC
    `);
    return stmt.all();
  }

  async getUserCosts(days: number = 30): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT 
        user_id,
        COUNT(*) as total_runs,
        ROUND(SUM(total_cost), 2) as total_cost,
        ROUND(AVG(total_cost), 3) as avg_cost_per_run,
        MAX(created_at) as last_activity
      FROM llm_runs
      WHERE created_at > datetime('now', '-' || ? || ' days')
      GROUP BY user_id
      ORDER BY total_cost DESC
    `);
    return stmt.all(days);
  }

  async getUserDailyCost(userId: string): Promise<number> {
    const stmt = this.db.prepare(`
      SELECT COALESCE(SUM(total_cost), 0) as daily_cost
      FROM llm_runs
      WHERE user_id = ? 
      AND DATE(created_at) = DATE('now')
      AND success = 1
    `);
    const result = stmt.get(userId) as any;
    return result?.daily_cost || 0;
  }

  async getUserMonthlyCost(userId: string): Promise<number> {
    const stmt = this.db.prepare(`
      SELECT COALESCE(SUM(total_cost), 0) as monthly_cost
      FROM llm_runs
      WHERE user_id = ? 
      AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')
      AND success = 1
    `);
    const result = stmt.get(userId) as any;
    return result?.monthly_cost || 0;
  }

  // Context management methods for ADR-011
  async getVersionCount(prototypeId: string): Promise<number> {
    const result = await this.db.prepare(`
      SELECT COUNT(DISTINCT version_id) as count 
      FROM llm_runs 
      WHERE prototype_id = ? AND success = 1 AND version_id IS NOT NULL
    `).get(prototypeId) as any;
    
    return result?.count || 0;
  }
  
  async getFirstRun(prototypeId: string): Promise<{
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  } | null> {
    const result = await this.db.prepare(`
      SELECT 
        lr.prompt, 
        lr.success, 
        lr.final_response,
        ROW_NUMBER() OVER (ORDER BY pf.created_at ASC) as version_number
      FROM llm_runs lr
      JOIN prototype_files pf ON lr.version_id = pf.id
      WHERE lr.prototype_id = ? AND lr.success = 1 AND lr.version_id IS NOT NULL
      ORDER BY pf.created_at ASC
      LIMIT 1
    `).get(prototypeId) as any;
    
    return result || null;
  }
  
  async getRecentRunsForContext(prototypeId: string, limit: number): Promise<Array<{
    version_number: number;
    prompt: string;
    success: boolean;
    final_response: string;
  }>> {
    const results = this.db.prepare(`
      WITH versioned_runs AS (
        SELECT 
          lr.prompt, 
          lr.success, 
          lr.final_response,
          pf.created_at,
          ROW_NUMBER() OVER (ORDER BY pf.created_at ASC) as version_number
        FROM llm_runs lr
        JOIN prototype_files pf ON lr.version_id = pf.id
        WHERE lr.prototype_id = ? AND lr.success = 1 AND lr.version_id IS NOT NULL
      )
      SELECT version_number, prompt, success, final_response 
      FROM versioned_runs
      ORDER BY created_at DESC
      LIMIT ?
    `).all(prototypeId, limit) as any[];
    
    return results || [];
  }

  // Get conversation history for Phase 3 implementation
  async getConversationHistory(prototypeId: string): Promise<{
    versions: Array<{
      id: string;
      version_number: number;
      prompt: string;
      final_response: string | null;
      created_at: string;
      success: boolean;
      is_current: boolean;
      cost?: number;
    }>;
    has_fallback_versions: boolean;
  }> {
    // Get current version ID for is_current flag
    const prototypeResult = await this.db.prepare(`
      SELECT current_version_id FROM prototypes WHERE id = ?
    `).get(prototypeId) as any;
    
    const currentVersionId = prototypeResult?.current_version_id;
    
    // Get all versions from prototype_files with sequential numbering and cost data
    const versions = this.db.prepare(`
      SELECT 
        pf.id,
        pf.prompt,
        pf.final_response,
        pf.created_at,
        ROW_NUMBER() OVER (ORDER BY pf.created_at ASC) as version_number,
        CASE WHEN lr.success IS NULL THEN 1 ELSE lr.success END as success,
        lr.total_cost
      FROM prototype_files pf
      LEFT JOIN llm_runs lr ON lr.version_id = pf.id AND lr.success = 1
      WHERE pf.prototype_id = ?
      ORDER BY pf.created_at ASC
    `).all(prototypeId) as any[];

    // Check if any versions lack final_response (fallback needed)
    const hasFallbackVersions = versions.some(v => !v.final_response);

    // Format the response
    const formattedVersions = versions.map(version => ({
      id: version.id,
      version_number: version.version_number,
      prompt: version.prompt || 'Initial version',
      final_response: version.final_response,
      created_at: version.created_at,
      success: Boolean(version.success),
      is_current: version.id === currentVersionId,
      cost: version.total_cost ? parseFloat(version.total_cost.toFixed(4)) : undefined
    }));

    return {
      versions: formattedVersions,
      has_fallback_versions: hasFallbackVersions
    };
  }

  // Get all unique users for admin masquerade dropdown
  async getAllUsers(): Promise<Array<{user_id: string, prototype_count: number, last_activity: string}>> {
    const stmt = this.db.prepare(`
      SELECT 
        user_id,
        COUNT(*) as prototype_count,
        MAX(updated_at) as last_activity
      FROM prototypes 
      WHERE user_id IS NOT NULL
      GROUP BY user_id
      ORDER BY last_activity DESC
    `);
    
    return stmt.all() as Array<{user_id: string, prototype_count: number, last_activity: string}>;
  }

  // Image handling methods
  async saveImageReference(imageData: ImageReference): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO prototype_images (id, prototype_id, version_id, filename, path, mime_type, size)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      imageData.id,
      imageData.prototype_id,
      imageData.version_id,
      imageData.filename,
      imageData.path,
      imageData.mime_type,
      imageData.size
    );
  }

  async getImageReference(imageId: string): Promise<ImageReference | null> {
    const stmt = this.db.prepare(`
      SELECT id, prototype_id, version_id, filename, path, mime_type, size, created_at
      FROM prototype_images 
      WHERE id = ?
    `);
    
    return stmt.get(imageId) as ImageReference | null;
  }

  async getImagesByVersion(versionId: string): Promise<ImageReference[]> {
    const stmt = this.db.prepare(`
      SELECT id, prototype_id, version_id, filename, path, mime_type, size, created_at
      FROM prototype_images 
      WHERE version_id = ?
      ORDER BY created_at ASC
    `);
    
    return stmt.all(versionId) as ImageReference[];
  }

  async getImagesByPrototype(prototypeId: string): Promise<ImageReference[]> {
    const stmt = this.db.prepare(`
      SELECT id, prototype_id, version_id, filename, path, mime_type, size, created_at
      FROM prototype_images 
      WHERE prototype_id = ?
      ORDER BY created_at DESC
    `);
    
    return stmt.all(prototypeId) as ImageReference[];
  }

  async deleteImageReferences(prototypeId: string): Promise<void> {
    const stmt = this.db.prepare(`
      DELETE FROM prototype_images WHERE prototype_id = ?
    `);
    
    stmt.run(prototypeId);
  }

  async deleteImageReferencesByVersion(versionId: string): Promise<void> {
    const stmt = this.db.prepare(`
      DELETE FROM prototype_images WHERE version_id = ?
    `);
    
    stmt.run(versionId);
  }

  close(): void {
    this.db.close();
  }
}

// Singleton database instance
let _instance: SimpleDatabase | null = null;

/**
 * Get the shared database instance. Creates one on first call.
 * Use this instead of `new SimpleDatabase()` in application code.
 */
export function getDatabase(): SimpleDatabase {
  if (!_instance) {
    _instance = new SimpleDatabase();
  }
  return _instance;
}

/**
 * Reset the singleton (for tests). Closes existing connection if open.
 */
export function resetDatabase(): void {
  if (_instance) {
    _instance.close();
    _instance = null;
  }
}