#!/usr/bin/env node

/**
 * Validation Script: Verify migrated prototype structure
 * 
 * This script validates that migrated prototypes have the correct structure
 * and that all files are accessible and properly formatted.
 */

import * as fs from 'fs-extra';
import * as path from 'path';

interface ValidationResult {
  prototypeId: string;
  isValid: boolean;
  issues: string[];
  hasCurrentFile: boolean;
  hasCheckpoints: boolean;
  checkpointCount: number;
  componentsPreserved: boolean;
  notesPreserved: boolean;
}

class MigrationValidator {
  private uiPath: string;
  private results: ValidationResult[] = [];

  constructor() {
    this.uiPath = path.resolve(__dirname, '../../ui');
  }

  async validate(): Promise<void> {
    console.log('🔍 Validating migrated prototype structure...');
    console.log(`📂 UI Path: ${this.uiPath}`);

    const prototypes = await this.findMigratedPrototypes();
    console.log(`\n📋 Found ${prototypes.length} migrated prototypes to validate\n`);

    for (const prototypeId of prototypes) {
      await this.validatePrototype(prototypeId);
    }

    this.generateReport();
  }

  private async findMigratedPrototypes(): Promise<string[]> {
    const prototypesPath = path.join(this.uiPath, 'prototypes');
    const entries = await fs.readdir(prototypesPath, { withFileTypes: true });
    
    const migratedPrototypes: string[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      
      const prototypeId = entry.name;
      const currentPath = path.join(prototypesPath, prototypeId, 'current.tsx');
      
      if (await fs.pathExists(currentPath)) {
        migratedPrototypes.push(prototypeId);
      }
    }

    return migratedPrototypes;
  }

  private async validatePrototype(prototypeId: string): Promise<void> {
    console.log(`📦 Validating: ${prototypeId}`);
    
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const result: ValidationResult = {
      prototypeId,
      isValid: true,
      issues: [],
      hasCurrentFile: false,
      hasCheckpoints: false,
      checkpointCount: 0,
      componentsPreserved: false,
      notesPreserved: false
    };

    try {
      // Check current.tsx exists
      const currentPath = path.join(prototypePath, 'current.tsx');
      result.hasCurrentFile = await fs.pathExists(currentPath);
      if (!result.hasCurrentFile) {
        result.issues.push('Missing current.tsx file');
        result.isValid = false;
      } else {
        console.log('  ✅ current.tsx exists');
        
        // Validate current.tsx is not empty and has valid React content
        const currentContent = await fs.readFile(currentPath, 'utf8');
        if (currentContent.trim().length === 0) {
          result.issues.push('current.tsx is empty');
          result.isValid = false;
        } else if (!currentContent.includes('export default') && !currentContent.includes('export {')) {
          result.issues.push('current.tsx does not appear to have a valid React export');
          result.isValid = false;
        } else {
          console.log('  ✅ current.tsx has valid content');
        }
      }

      // Check checkpoints directory
      const checkpointsPath = path.join(prototypePath, 'checkpoints');
      result.hasCheckpoints = await fs.pathExists(checkpointsPath);
      if (!result.hasCheckpoints) {
        result.issues.push('Missing checkpoints directory');
        result.isValid = false;
      } else {
        console.log('  ✅ checkpoints directory exists');
        
        // Count checkpoint files
        const checkpointFiles = await fs.readdir(checkpointsPath);
        const tsxFiles = checkpointFiles.filter(file => file.endsWith('.tsx'));
        result.checkpointCount = tsxFiles.length;
        
        if (result.checkpointCount === 0) {
          result.issues.push('No checkpoint files found');
          result.isValid = false;
        } else {
          console.log(`  ✅ Found ${result.checkpointCount} checkpoint files`);
          
          // Validate checkpoint naming pattern
          for (const file of tsxFiles) {
            if (!file.match(/^v\d+-(baseline|iteration|final)\.tsx$/)) {
              result.issues.push(`Invalid checkpoint naming: ${file}`);
              result.isValid = false;
            }
          }
          
          if (result.isValid) {
            console.log('  ✅ Checkpoint naming follows pattern');
          }
        }
      }

      // Check components directory preservation
      const componentsPath = path.join(prototypePath, 'components');
      result.componentsPreserved = await fs.pathExists(componentsPath);
      if (result.componentsPreserved) {
        console.log('  ✅ Components directory preserved');
      } else {
        console.log('  ℹ️  No components directory (may be normal)');
      }

      // Check if notes files were properly migrated
      if (result.hasCheckpoints) {
        const checkpointFiles = await fs.readdir(checkpointsPath);
        const notesFiles = checkpointFiles.filter(file => file.endsWith('.notes.md'));
        result.notesPreserved = notesFiles.length > 0;
        
        if (result.notesPreserved) {
          console.log(`  ✅ Found ${notesFiles.length} notes files in checkpoints`);
        } else {
          console.log('  ℹ️  No notes files found (may be normal)');
        }
      }

      // Check for leftover version files (should not exist after migration)
      const prototypeFiles = await fs.readdir(prototypePath);
      const leftoverVersions = prototypeFiles.filter(file => file.match(/^v\d+\.tsx$/));
      if (leftoverVersions.length > 0) {
        result.issues.push(`Leftover version files: ${leftoverVersions.join(', ')}`);
        result.isValid = false;
      } else {
        console.log('  ✅ No leftover version files');
      }

      // Validate essential files are preserved
      const essentialFiles = ['concept.md'];
      for (const file of essentialFiles) {
        const filePath = path.join(prototypePath, file);
        if (await fs.pathExists(filePath)) {
          console.log(`  ✅ ${file} preserved`);
        } else {
          console.log(`  ⚠️  ${file} not found (may be normal)`);
        }
      }

      if (result.isValid) {
        console.log(`  🎉 ${prototypeId} validation passed\n`);
      } else {
        console.log(`  ❌ ${prototypeId} validation failed\n`);
      }

    } catch (error) {
      result.issues.push(`Validation error: ${error}`);
      result.isValid = false;
      console.log(`  💥 Error validating ${prototypeId}: ${error}\n`);
    }

    this.results.push(result);
  }

  private generateReport(): void {
    console.log('📊 Validation Report');
    console.log('===================');

    const valid = this.results.filter(r => r.isValid);
    const invalid = this.results.filter(r => !r.isValid);

    console.log(`✅ Valid prototypes: ${valid.length}`);
    console.log(`❌ Invalid prototypes: ${invalid.length}`);
    console.log(`📄 Total checkpoints: ${this.results.reduce((sum, r) => sum + r.checkpointCount, 0)}`);
    console.log(`🔧 Components preserved: ${this.results.filter(r => r.componentsPreserved).length}`);
    console.log(`📝 Notes preserved: ${this.results.filter(r => r.notesPreserved).length}`);

    if (valid.length > 0) {
      console.log('\n✅ Valid prototypes:');
      for (const result of valid) {
        console.log(`  • ${result.prototypeId} (${result.checkpointCount} checkpoints)`);
      }
    }

    if (invalid.length > 0) {
      console.log('\n❌ Invalid prototypes:');
      for (const result of invalid) {
        console.log(`  • ${result.prototypeId}:`);
        for (const issue of result.issues) {
          console.log(`    - ${issue}`);
        }
      }
    }

    console.log('\n📋 Summary:');
    console.log(`  • All prototypes have current.tsx: ${this.results.every(r => r.hasCurrentFile)}`);
    console.log(`  • All prototypes have checkpoints: ${this.results.every(r => r.hasCheckpoints)}`);
    console.log(`  • No validation errors: ${this.results.every(r => r.isValid)}`);

    if (this.results.every(r => r.isValid)) {
      console.log('\n🎉 All migrated prototypes are valid!');
    } else {
      console.log('\n⚠️  Some prototypes have validation issues.');
    }
  }
}

// Run validation if executed directly
if (require.main === module) {
  const validator = new MigrationValidator();
  validator.validate()
    .then(() => {
      console.log('\n✅ Validation completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Validation failed:', error);
      process.exit(1);
    });
}

export default MigrationValidator;