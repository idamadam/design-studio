import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { copyFileSync } from 'fs';

export class SimpleDatabase {
  private db: Database.Database;
  private dbPath: string;

  constructor(dbPath: string = 'prototypes.db') {
    this.dbPath = dbPath;
    this.db = new Database(dbPath);
    this.init();
  }

  private init() {
    // Check SQLite version for generated columns support
    this.validateSQLiteVersion();
    
    // Check if migration is needed
    if (this.needsMigration()) {
      console.log('Legacy schema detected. Starting migration...');
      this.runMigration();
    } else {
      // Create new schema if tables don't exist
      this.createNewSchema();
    }
  }

  private validateSQLiteVersion(): void {
    const versionResult = this.db.prepare('SELECT sqlite_version() as version').get() as { version: string };
    const version = versionResult.version;
    console.log(`SQLite version ${version} ✓`);
  }

  private needsMigration(): boolean {
    try {
      // Check if legacy tables exist
      const tables = this.db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name IN ('prototypes', 'prototype_history')
      `).all() as { name: string }[];
      
      if (tables.length === 0) return false; // No tables exist yet
      
      // Check if current tables have old schema (component_code field)
      const prototypeTableInfo = this.db.prepare(`
        PRAGMA table_info(prototypes)
      `).all() as { name: string }[];
      
      const hasComponentCode = prototypeTableInfo.some(col => col.name === 'component_code');
      return hasComponentCode;
    } catch (error) {
      return false; // Tables don't exist
    }
  }

  private runMigration(): void {
    console.log('Creating database backup...');
    this.backupDatabase();
    
    console.log('Migrating database schema...');
    this.db.transaction(() => {
      // Step 1: Rename legacy tables
      this.db.exec(`
        ALTER TABLE prototypes RENAME TO prototypes_legacy;
        ALTER TABLE prototype_history RENAME TO prototype_history_legacy;
      `);
      
      // Step 2: Create new schema
      this.createNewSchema();
      
      // Step 3: Migrate data
      this.migrateLegacyData();
      
      // Step 4: Validate migration
      this.validateMigration();
      
      // Step 5: Cleanup legacy tables
      this.cleanupLegacyTables();
    })();
    
    console.log('Database migration completed successfully ✓');
  }

  private backupDatabase(): void {
    const backupPath = `${this.dbPath}.backup-${Date.now()}`;
    copyFileSync(this.dbPath, backupPath);
    console.log(`Database backed up to: ${backupPath}`);
  }

  // Public method for creating backups before manual operations
  public createBackup(): string {
    const backupPath = `${this.dbPath}.backup-ds34-${Date.now()}`;
    copyFileSync(this.dbPath, backupPath);
    console.log(`✅ Database backup created: ${backupPath}`);
    return backupPath;
  }

  // Validation methods for file format migration
  public validateFileFormatMigration(): { currentTsxCount: number, appTsxCount: number, totalFiles: number } {
    const currentTsxResult = this.db.prepare(`
      SELECT COUNT(*) as count 
      FROM prototype_files 
      WHERE files_json LIKE '%"current.tsx":%'
    `).get() as { count: number };

    const appTsxResult = this.db.prepare(`
      SELECT COUNT(*) as count 
      FROM prototype_files 
      WHERE files_json LIKE '%"App.tsx":%'
    `).get() as { count: number };

    const totalResult = this.db.prepare(`
      SELECT COUNT(*) as count 
      FROM prototype_files
    `).get() as { count: number };

    return {
      currentTsxCount: currentTsxResult.count,
      appTsxCount: appTsxResult.count,
      totalFiles: totalResult.count
    };
  }

  // Execute the file format migration
  public migrateFileFormat(): { migrated: number, backupPath: string } {
    // Create backup first
    const backupPath = this.createBackup();
    
    // Run migration
    const result = this.db.prepare(`
      UPDATE prototype_files 
      SET files_json = REPLACE(files_json, '"current.tsx":', '"App.tsx":')
      WHERE files_json LIKE '%"current.tsx":%'
    `).run();

    console.log(`✅ Migrated ${result.changes} files from current.tsx to App.tsx`);
    return { migrated: result.changes, backupPath };
  }

  private createNewSchema(): void {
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
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
      );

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

  private migrateLegacyData(): void {
    // Get all legacy prototypes
    const legacyPrototypes = this.db.prepare(`
      SELECT * FROM prototypes_legacy ORDER BY created_at ASC
    `).all() as any[];
    
    console.log(`Migrating ${legacyPrototypes.length} prototypes...`);
    
    for (const legacy of legacyPrototypes) {
      // Transform data based on what exists
      let files: Record<string, string>;
      
      if (legacy.files_json) {
        // Use existing files_json as-is
        try {
          files = JSON.parse(legacy.files_json);
        } catch (error) {
          console.warn(`Failed to parse files_json for ${legacy.id}, using component_code fallback`);
          files = { 'App.tsx': legacy.component_code };
        }
      } else {
        // Convert component_code to files format  
        files = { 'App.tsx': legacy.component_code };
      }
      
      const versionId = randomUUID();
      
      // Step 1: Create prototype metadata first (to satisfy foreign key)
      this.db.prepare(`
        INSERT INTO prototypes (id, title, description, current_version_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(legacy.id, legacy.title, legacy.description || '', versionId, legacy.created_at, legacy.updated_at);
      
      // Step 2: Create initial version (foreign key now satisfied)
      this.db.prepare(`
        INSERT INTO prototype_files (id, prototype_id, prompt, files_json, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(versionId, legacy.id, 'Initial version', JSON.stringify(files), legacy.created_at);
    }
    
    console.log(`Successfully migrated ${legacyPrototypes.length} prototypes`);
  }

  private validateMigration(): void {
    // Count records in old vs new tables
    const legacyCount = this.db.prepare('SELECT COUNT(*) as count FROM prototypes_legacy').get() as { count: number };
    const newCount = this.db.prepare('SELECT COUNT(*) as count FROM prototypes').get() as { count: number };
    
    if (legacyCount.count !== newCount.count) {
      throw new Error(`Migration validation failed: ${legacyCount.count} legacy records vs ${newCount.count} migrated records`);
    }
    
    // Test auto-computed columns work (via triggers)
    const sampleWithVersions = this.db.prepare(`
      SELECT id, version_count, version_ids FROM prototypes LIMIT 1
    `).get() as any;
    
    if (sampleWithVersions && sampleWithVersions.version_count !== 1) {
      throw new Error(`Auto-computed columns validation failed: expected version_count=1, got ${sampleWithVersions.version_count}`);
    }
    
    console.log('Migration validation passed ✓');
  }

  private cleanupLegacyTables(): void {
    this.db.exec(`
      DROP TABLE prototypes_legacy;
      DROP TABLE prototype_history_legacy;
    `);
    console.log('Legacy tables cleaned up ✓');
  }

  async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>): Promise<void> {
    // Convert single code to files format if no files provided
    const finalFiles = files || { 'current.tsx': code };
    const versionId = randomUUID();
    
    // Step 1: Create prototype metadata first (to satisfy foreign key)
    this.db.prepare(`
      INSERT INTO prototypes (id, title, description, current_version_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, title, description || '', versionId);
    
    // Step 2: Create initial version (foreign key now satisfied)
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, created_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(versionId, id, 'Initial version', JSON.stringify(finalFiles));
  }

  async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>): Promise<string> {
    const versionId = randomUUID();
    
    // Insert new version
    this.db.prepare(`
      INSERT INTO prototype_files (id, prototype_id, prompt, files_json, created_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(versionId, prototypeId, prompt, JSON.stringify(files));
    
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
      SELECT p.*, f.files_json, f.created_at as last_modified, f.prompt as last_prompt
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

  // Helper method to extract main component from files
  getMainComponent(files: Record<string, string>): string {
    return files['App.tsx'] || 
           files['src/App.tsx'] || 
           files['current.tsx'] || 
           '';
  }

  // Legacy methods for backward compatibility
  async savePrototypeHistory(prototypeId: string, prompt: string, code: string): Promise<void> {
    await this.addPrototypeVersion(prototypeId, prompt, { 'App.tsx': code });
  }

  close(): void {
    this.db.close();
  }
}