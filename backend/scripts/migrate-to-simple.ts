import Database from 'better-sqlite3';
import * as fs from 'fs/promises';
import * as path from 'path';

async function migrate() {
  console.log('Starting migration to simplified database...');
  
  // Open existing database
  const oldDb = new Database('jobs.db');
  const newDb = new Database('prototypes.db');

  // Create new schema
  newDb.exec(`
    CREATE TABLE IF NOT EXISTS prototypes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      component_code TEXT NOT NULL,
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

  // Get existing prototypes
  const prototypes = oldDb.prepare('SELECT * FROM prototypes').all() as any[];
  
  console.log(`Found ${prototypes.length} prototypes to migrate`);

  for (const proto of prototypes) {
    try {
      // Try to read current.tsx file
      const currentPath = path.join(__dirname, '../../ui/prototypes', proto.id, 'current.tsx');
      
      let code = '';
      let description = proto.description || '';
      
      try {
        code = await fs.readFile(currentPath, 'utf-8');
      } catch (error: any) {
        console.warn(`Could not read current.tsx for ${proto.id}, trying concept.md...`);
        
        // Try to read concept.md instead
        const conceptPath = path.join(__dirname, '../../ui/prototypes', proto.id, 'concept.md');
        try {
          const conceptContent = await fs.readFile(conceptPath, 'utf-8');
          description = conceptContent;
          
          // Create a basic component template if no current.tsx exists
          code = `export default function ${proto.id.replace(/[^a-zA-Z0-9]/g, '')}Component() {
  return (
    <div className="p-8">
      <h1>Prototype: ${proto.title}</h1>
      <p>This prototype needs to be recreated.</p>
      <pre className="mt-4 text-sm">{${JSON.stringify(description)}}</pre>
    </div>
  );
}`;
        } catch (conceptError: any) {
          console.warn(`Could not read concept.md for ${proto.id}, creating placeholder...`);
          code = `export default function PlaceholderComponent() {
  return (
    <div className="p-8">
      <h1>Prototype: ${proto.title}</h1>
      <p>This prototype needs to be recreated.</p>
    </div>
  );
}`;
        }
      }
      
      const stmt = newDb.prepare(`
        INSERT OR REPLACE INTO prototypes (id, title, description, component_code, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      
      stmt.run(
        proto.id,
        proto.title || proto.id,
        description,
        code,
        proto.createdAt || Date.now(),
        proto.updatedAt || Date.now()
      );
      
      console.log(`✓ Migrated prototype: ${proto.title || proto.id}`);
    } catch (error: any) {
      console.error(`✗ Failed to migrate ${proto.id}:`, error.message);
    }
  }

  // Check migration results
  const migratedCount = newDb.prepare('SELECT COUNT(*) as count FROM prototypes').get() as any;
  console.log(`\nMigration complete! ${migratedCount.count} prototypes migrated.`);

  oldDb.close();
  newDb.close();
}

async function createBackup() {
  try {
    await fs.copyFile('jobs.db', 'jobs.db.backup');
    console.log('✓ Created backup: jobs.db.backup');
  } catch (error: any) {
    console.error('Failed to create backup:', error.message);
    throw error;
  }
}

async function main() {
  try {
    // Create backup first
    await createBackup();
    
    // Run migration
    await migrate();
    
    console.log('\n✅ Migration completed successfully!');
    console.log('\nTo verify migration, run:');
    console.log('sqlite3 prototypes.db "SELECT COUNT(*) FROM prototypes;"');
  } catch (error: any) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

export { migrate, main };