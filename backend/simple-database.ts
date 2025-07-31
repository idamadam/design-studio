import Database from 'better-sqlite3';

export class SimpleDatabase {
  private db: Database.Database;

  constructor(dbPath: string = 'prototypes.db') {
    this.db = new Database(dbPath);
    this.init();
  }

  private init() {
    // Create simplified schema with only 2 tables
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS prototypes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        component_code TEXT NOT NULL,
        files_json TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS prototype_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        prototype_id TEXT NOT NULL,
        command TEXT,
        component_code TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (prototype_id) REFERENCES prototypes(id)
      );
    `);
  }

  async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO prototypes (id, title, description, component_code, files_json, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    
    const filesJson = files ? JSON.stringify(files) : null;
    stmt.run(id, title, description || '', code, filesJson);
  }

  async getPrototype(id: string): Promise<any> {
    const stmt = this.db.prepare('SELECT * FROM prototypes WHERE id = ?');
    const result = stmt.get(id) as any;
    if (result && result.files_json) {
      result.files = JSON.parse(result.files_json);
    }
    return result;
  }

  async getAllPrototypes(): Promise<any[]> {
    const stmt = this.db.prepare('SELECT id, title, description, created_at, updated_at FROM prototypes ORDER BY updated_at DESC');
    return stmt.all();
  }

  async updatePrototype(id: string, code: string, files?: Record<string, string>): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE prototypes 
      SET component_code = ?, files_json = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `);
    
    const filesJson = files ? JSON.stringify(files) : null;
    stmt.run(code, filesJson, id);
  }

  async savePrototypeHistory(prototypeId: string, command: string, code: string): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO prototype_history (prototype_id, command, component_code)
      VALUES (?, ?, ?)
    `);
    
    stmt.run(prototypeId, command, code);
  }

  async getPrototypeHistory(prototypeId: string): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM prototype_history 
      WHERE prototype_id = ? 
      ORDER BY created_at DESC
    `);
    
    return stmt.all(prototypeId);
  }

  close(): void {
    this.db.close();
  }
}