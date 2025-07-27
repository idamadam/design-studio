#!/usr/bin/env ts-node

/**
 * Demonstration script for the CheckpointManager
 * 
 * This script shows how to use the CheckpointManager class to:
 * 1. Create checkpoints
 * 2. List checkpoints
 * 3. Restore from checkpoints
 */

import { CheckpointManager } from './checkpoint-manager';
import fs from 'fs-extra';
import path from 'path';

async function demo() {
  console.log('🔄 CheckpointManager Demo');
  console.log('========================\n');

  // Create a temporary test environment
  const tempDir = path.join(__dirname, '../temp-checkpoint-demo');
  const prototypesPath = path.join(tempDir, 'prototypes');
  const testPrototypeId = 'demo-prototype';
  const prototypePath = path.join(prototypesPath, testPrototypeId);

  try {
    // Setup test environment
    await fs.ensureDir(prototypePath);
    
    // Create a sample current.tsx file
    const currentContent = `
import React from 'react';

export default function DemoComponent() {
  return (
    <div className="p-4">
      <h1>Demo Prototype</h1>
      <p>This is the current version</p>
    </div>
  );
}
`;
    await fs.writeFile(path.join(prototypePath, 'current.tsx'), currentContent);
    
    // Initialize CheckpointManager
    const manager = new CheckpointManager(prototypesPath);
    
    console.log('📁 Created demo prototype at:', prototypePath);
    console.log('📝 Created current.tsx with sample content\n');

    // Demo 1: Create a checkpoint
    console.log('1️⃣  Creating checkpoint...');
    const checkpointFilename = await manager.createCheckpoint(testPrototypeId, 'demo-job-123');
    console.log(`✅ Created checkpoint: ${checkpointFilename}\n`);

    // Demo 2: Update the current file
    const updatedContent = `
import React from 'react';

export default function DemoComponent() {
  return (
    <div className="p-6 bg-blue-50">
      <h1 className="text-2xl font-bold">Updated Demo Prototype</h1>
      <p>This is the updated version with new styling</p>
      <button className="mt-4 px-4 py-2 bg-blue-500 text-white rounded">
        Click me!
      </button>
    </div>
  );
}
`;
    await fs.writeFile(path.join(prototypePath, 'current.tsx'), updatedContent);
    console.log('2️⃣  Updated current.tsx with new content');

    // Demo 3: Create another checkpoint
    const secondCheckpointFilename = await manager.createCheckpoint(testPrototypeId);
    console.log(`✅ Created second checkpoint: ${secondCheckpointFilename}\n`);

    // Demo 4: List all checkpoints
    console.log('3️⃣  Listing all checkpoints...');
    const checkpoints = await manager.listCheckpoints(testPrototypeId);
    console.log(`📋 Found ${checkpoints.length} checkpoints:`);
    checkpoints.forEach((checkpoint, index) => {
      console.log(`   ${index + 1}. ${checkpoint.filename} (${checkpoint.size} bytes) - ${checkpoint.createdAt.toISOString()}`);
    });
    console.log();

    // Demo 5: Restore from first checkpoint
    console.log('4️⃣  Restoring from first checkpoint...');
    await manager.restoreCheckpoint(testPrototypeId, checkpointFilename);
    console.log('✅ Restored from checkpoint');
    
    // Verify the content was restored
    const restoredContent = await fs.readFile(path.join(prototypePath, 'current.tsx'), 'utf8');
    console.log('📄 Current content preview:');
    console.log(restoredContent.slice(0, 200) + '...\n');

    // Demo 6: List checkpoints again (should show backup)
    console.log('5️⃣  Listing checkpoints after restore...');
    const finalCheckpoints = await manager.listCheckpoints(testPrototypeId);
    console.log(`📋 Found ${finalCheckpoints.length} checkpoints (backup created during restore):`);
    finalCheckpoints.forEach((checkpoint, index) => {
      console.log(`   ${index + 1}. ${checkpoint.filename} (${checkpoint.size} bytes)`);
    });

    console.log('\n✨ Demo completed successfully!');
    console.log(`🗂️  Checkpoint files location: ${path.join(prototypePath, 'checkpoints')}`);
    
  } catch (error) {
    console.error('❌ Demo failed:', error);
  } finally {
    // Cleanup (optional - comment out to inspect files)
    try {
      await fs.remove(tempDir);
      console.log('🧹 Cleaned up temporary files');
    } catch (cleanupError) {
      console.warn('⚠️  Could not clean up temporary files:', cleanupError);
    }
  }
}

// Run the demo if this script is executed directly
if (require.main === module) {
  demo().catch(console.error);
}

export { demo };