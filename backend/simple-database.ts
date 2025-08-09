import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';

export class SimpleDatabase {
  private db: Database.Database;

  constructor(dbPath: string = 'prototypes.db') {
    this.db = new Database(dbPath);
    this.init();
  }

  private init() {
    this.createSchema();
  }

  private createSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        current_version_id TEXT,
        version_count INTEGER DEFAULT 0,
        version_ids TEXT DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS prototype_files (
        id TEXT PRIMARY KEY,
        prototype_id TEXT NOT NULL,
        prompt TEXT,
        files_json TEXT NOT NULL,
        compiled_js TEXT,
        compiled_css TEXT,
        compilation_timestamp TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
      );
    `);

    // Add migration for existing databases to add compiled columns
    try {
      this.db.exec(`
        ALTER TABLE prototype_files ADD COLUMN compiled_js TEXT;
        ALTER TABLE prototype_files ADD COLUMN compiled_css TEXT;
        ALTER TABLE prototype_files ADD COLUMN compilation_timestamp TIMESTAMP;
      `);
      console.log('✅ [Database] Added compiled asset columns to existing database');
    } catch (error) {
      // Columns already exist, which is fine
      if (process.env.NODE_ENV !== 'test') {
        console.log('📊 [Database] Compiled asset columns already exist');
      }
    }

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

  async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>, compiled?: {js: string, css: string}): Promise<void> {
    // Convert single code to files format if no files provided
    const finalFiles = files || { 'App.tsx': code };
    const versionId = randomUUID();
    
    // Step 1: Create prototype metadata first (to satisfy foreign key)
    this.db.prepare(`
      INSERT INTO prototypes (id, title, description, current_version_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, title, description || '', versionId);
    
    // Step 2: Create initial version with compiled assets (foreign key now satisfied)
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, compiled_js, compiled_css, compilation_timestamp, created_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(versionId, id, 'Initial version', JSON.stringify(finalFiles), compiled?.js || null, compiled?.css || null);
  }

  async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}): Promise<string> {
    const versionId = randomUUID();
    
    // Insert new version with compiled assets
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, compiled_js, compiled_css, compilation_timestamp, created_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(versionId, prototypeId, prompt, JSON.stringify(files), compiled?.js || null, compiled?.css || null);
    
    // Update current_version_id and updated_at
    this.db.prepare(`
      UPDATE prototypes 
      SET current_version_id = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(versionId, prototypeId);
    
    return versionId;
  }

  async getPrototype(id: string): Promise<any> {
    const stmt = this.db.prepare(`
      SELECT p.*, f.files_json, f.compiled_js, f.compiled_css, f.compilation_timestamp, f.created_at as last_modified, f.prompt as last_prompt
      FROM prototypes p
      JOIN prototype_files f ON p.current_version_id = f.id
      WHERE p.id = ?
    `);
    
    const result = stmt.get(id) as any;
    if (result && result.files_json) {
      result.files = JSON.parse(result.files_json);
    }
    return result;
  }

  async getAllPrototypes(): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT id, title, description, version_count, created_at, updated_at 
      FROM prototypes 
      ORDER BY updated_at DESC
    `);
    return stmt.all();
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

  close(): void {
    this.db.close();
  }
}