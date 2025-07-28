import * as fs from 'fs/promises';
import * as path from 'path';
import { SimpleDatabase } from './simple-database';

interface PrototypeMetadata {
  id: string;
  title: string;
  description?: string;
}

async function collectPrototypeFiles(prototypePath: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  
  const scanDirectory = async (dir: string, basePath: string = ''): Promise<void> => {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = basePath ? path.join(basePath, entry.name) : entry.name;
        
        // Skip system files and specific directories
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'checkpoints') {
          continue;
        }
        
        if (entry.isDirectory()) {
          await scanDirectory(fullPath, relativePath);
        } else if (entry.isFile()) {
          // Collect text files
          const ext = path.extname(entry.name).toLowerCase();
          const textExtensions = ['.tsx', '.ts', '.js', '.jsx', '.css', '.md', '.json', '.html', '.txt'];
          
          if (textExtensions.includes(ext)) {
            try {
              const content = await fs.readFile(fullPath, 'utf-8');
              files[relativePath] = content;
            } catch (error) {
              console.warn(`Could not read file ${relativePath}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.warn(`Could not scan directory ${dir}:`, error);
    }
  };
  
  await scanDirectory(prototypePath);
  return files;
}

async function extractMetadata(prototypePath: string, prototypeId: string): Promise<PrototypeMetadata> {
  const metadata: PrototypeMetadata = {
    id: prototypeId,
    title: prototypeId.split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ')
  };
  
  // Try to read concept.md for description
  try {
    const conceptPath = path.join(prototypePath, 'concept.md');
    const conceptContent = await fs.readFile(conceptPath, 'utf-8');
    
    // Extract first paragraph as description
    const lines = conceptContent.split('\n');
    let descriptionLines: string[] = [];
    let inDescription = false;
    
    for (const line of lines) {
      const trimmed = line.trim();
      
      // Skip headers and empty lines until we find content
      if (trimmed.startsWith('#') || trimmed === '') {
        if (inDescription && trimmed === '') break; // End of first paragraph
        continue;
      }
      
      inDescription = true;
      descriptionLines.push(trimmed);
      
      // Stop at first paragraph break
      if (trimmed.endsWith('.') && descriptionLines.length > 0) {
        break;
      }
    }
    
    if (descriptionLines.length > 0) {
      metadata.description = descriptionLines.join(' ').substring(0, 200);
    }
  } catch (error) {
    console.warn(`Could not read concept.md for ${prototypeId}:`, error);
  }
  
  // Try to read metadata.ts for additional info
  try {
    const metadataPath = path.join(prototypePath, 'metadata.ts');
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    
    // Extract title from export (simple pattern matching)
    const titleMatch = metadataContent.match(/title:\s*['"`]([^'"`]+)['"`]/);
    if (titleMatch) {
      metadata.title = titleMatch[1];
    }
    
    const descMatch = metadataContent.match(/description:\s*['"`]([^'"`]+)['"`]/);
    if (descMatch) {
      metadata.description = descMatch[1];
    }
  } catch (error) {
    // metadata.ts is optional
  }
  
  return metadata;
}

async function migratePrototypes() {
  console.log('🔄 Starting prototype migration...');
  
  const prototypesDir = path.join(__dirname, '../ui/prototypes');
  const db = new SimpleDatabase();
  
  try {
    // Get all prototype directories
    const entries = await fs.readdir(prototypesDir, { withFileTypes: true });
    const prototypeDirs = entries.filter(entry => entry.isDirectory()).map(entry => entry.name);
    
    console.log(`📁 Found ${prototypeDirs.length} prototype directories:`);
    prototypeDirs.forEach(dir => console.log(`   - ${dir}`));
    
    for (const prototypeId of prototypeDirs) {
      console.log(`\n🔄 Processing prototype: ${prototypeId}`);
      
      const prototypePath = path.join(prototypesDir, prototypeId);
      
      // Extract metadata
      const metadata = await extractMetadata(prototypePath, prototypeId);
      console.log(`   📋 Title: ${metadata.title}`);
      if (metadata.description) {
        console.log(`   📝 Description: ${metadata.description.substring(0, 100)}...`);
      }
      
      // Collect all files
      const allFiles = await collectPrototypeFiles(prototypePath);
      const fileCount = Object.keys(allFiles).length;
      console.log(`   📄 Collected ${fileCount} files`);
      
      // Get main component code (current.tsx)
      let mainCode = '';
      if (allFiles['current.tsx']) {
        mainCode = allFiles['current.tsx'];
      } else {
        // Fallback to first .tsx file
        const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
        if (tsxFile) {
          mainCode = allFiles[tsxFile];
          console.log(`   ⚠️  No current.tsx found, using ${tsxFile} as main component`);
        } else {
          console.log(`   ❌ No .tsx files found in ${prototypeId}, skipping...`);
          continue;
        }
      }
      
      // Save to database
      try {
        await db.savePrototype(
          metadata.id,
          metadata.title,
          mainCode,
          metadata.description,
          allFiles
        );
        console.log(`   ✅ Successfully migrated ${prototypeId}`);
      } catch (error) {
        console.error(`   ❌ Failed to save ${prototypeId}:`, error);
      }
    }
    
    console.log('\n🎉 Migration completed!');
    
    // Verify migration
    const allPrototypes = await db.getAllPrototypes();
    console.log(`\n📊 Database now contains ${allPrototypes.length} prototypes:`);
    allPrototypes.forEach(proto => {
      console.log(`   - ${proto.id}: ${proto.title}`);
    });
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    db.close();
  }
}

// Run migration if called directly
if (require.main === module) {
  migratePrototypes().then(() => {
    console.log('Migration script completed.');
    process.exit(0);
  }).catch(error => {
    console.error('Migration script failed:', error);
    process.exit(1);
  });
}

export { migratePrototypes };