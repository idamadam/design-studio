#!/usr/bin/env node

/**
 * Migration Script: Convert versioned prototypes to checkpoint structure
 * 
 * This script migrates from manual versioning (v1.tsx, v2.tsx, v3.tsx) to auto-checkpointing
 * where users work on `current.tsx` and history is preserved automatically.
 * 
 * Features:
 * - Safe migration with full backup
 * - Dry-run mode for preview
 * - Rollback capability
 * - Idempotent operations
 * - Detailed logging and validation
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { execSync } from 'child_process';

interface MigrationOptions {
  dryRun: boolean;
  prototypeId?: string;
  verbose: boolean;
  force: boolean;
}

interface VersionFile {
  version: string;
  path: string;
  exists: boolean;
  versionNumber: number;
}

interface MigrationResult {
  prototypeId: string;
  success: boolean;
  error?: string;
  filesProcessed: number;
  currentVersion?: string;
  checkpointsCreated: number;
}

interface BackupManifest {
  timestamp: string;
  prototypesBackedUp: string[];
  backupPath: string;
  migrationCompleted: boolean;
}

class PrototypeMigrator {
  private uiPath: string;
  private backupPath: string;
  private options: MigrationOptions;
  private results: MigrationResult[] = [];
  private backupManifest: BackupManifest | null = null;

  constructor(options: MigrationOptions) {
    this.options = options;
    this.uiPath = path.resolve(__dirname, '../../ui');
    this.backupPath = path.join(this.uiPath, '.migration-backup');
  }

  /**
   * Main migration entry point
   */
  async migrate(): Promise<void> {
    console.log('🚀 Starting prototype migration to checkpoint structure...');
    console.log(`📂 UI Path: ${this.uiPath}`);
    console.log(`🔄 Mode: ${this.options.dryRun ? 'DRY RUN' : 'LIVE MIGRATION'}`);
    
    if (this.options.prototypeId) {
      console.log(`🎯 Target: ${this.options.prototypeId}`);
    }

    try {
      // Pre-migration validation
      await this.validateEnvironment();
      
      // Create backup (unless dry run)
      if (!this.options.dryRun) {
        await this.createBackup();
      }

      // Find prototypes to migrate
      const prototypes = await this.findPrototypes();
      console.log(`\n📋 Found ${prototypes.length} prototypes to process`);

      // Process each prototype
      for (const prototypeId of prototypes) {
        await this.migratePrototype(prototypeId);
      }

      // Final validation and reporting
      await this.generateReport();

      if (!this.options.dryRun && this.backupManifest) {
        this.backupManifest.migrationCompleted = true;
        await this.saveBackupManifest();
      }

      console.log('\n✅ Migration completed successfully!');

    } catch (error) {
      console.error('\n❌ Migration failed:', error);
      if (!this.options.dryRun && this.backupManifest) {
        console.log('\n🔄 You can rollback using: npm run migrate:rollback');
      }
      throw error;
    }
  }

  /**
   * Rollback migration using backup
   */
  async rollback(): Promise<void> {
    console.log('🔄 Starting migration rollback...');
    
    if (!fs.existsSync(this.backupPath)) {
      throw new Error('No backup found. Cannot rollback.');
    }

    const manifestPath = path.join(this.backupPath, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error('Backup manifest not found. Cannot rollback safely.');
    }

    const manifest: BackupManifest = await fs.readJson(manifestPath);
    this.backupManifest = manifest;
    console.log(`📅 Found backup from: ${manifest.timestamp}`);
    console.log(`📦 Prototypes to restore: ${manifest.prototypesBackedUp.length}`);

    for (const prototypeId of manifest.prototypesBackedUp) {
      await this.restorePrototype(prototypeId);
    }

    console.log('\n✅ Rollback completed successfully!');
    console.log('⚠️  Backup kept for safety. You can remove it manually if desired.');
  }

  /**
   * Validate environment before migration
   */
  private async validateEnvironment(): Promise<void> {
    console.log('\n🔍 Validating environment...');

    // Check if UI directory exists
    if (!fs.existsSync(this.uiPath)) {
      throw new Error(`UI directory not found: ${this.uiPath}`);
    }

    const prototypesPath = path.join(this.uiPath, 'prototypes');
    if (!fs.existsSync(prototypesPath)) {
      throw new Error(`Prototypes directory not found: ${prototypesPath}`);
    }

    // Check if this is a git repository (for safety)
    try {
      execSync('git rev-parse --git-dir', { cwd: this.uiPath, stdio: 'ignore' });
      console.log('  ✅ Git repository detected');
    } catch {
      console.warn('  ⚠️  Not a git repository - consider committing changes first');
    }

    console.log('  ✅ Environment validation passed');
  }

  /**
   * Create full backup of prototypes before migration
   */
  private async createBackup(): Promise<void> {
    console.log('\n💾 Creating backup...');
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = path.join(this.backupPath, timestamp);
    
    await fs.ensureDir(backupDir);

    const prototypesPath = path.join(this.uiPath, 'prototypes');
    const backupPrototypesPath = path.join(backupDir, 'prototypes');

    // Copy entire prototypes directory
    await fs.copy(prototypesPath, backupPrototypesPath);

    // Create manifest
    const prototypes = await this.findPrototypes();
    this.backupManifest = {
      timestamp,
      prototypesBackedUp: prototypes,
      backupPath: backupDir,
      migrationCompleted: false
    };

    await this.saveBackupManifest();
    console.log(`  ✅ Backup created: ${backupDir}`);
  }

  /**
   * Save backup manifest
   */
  private async saveBackupManifest(): Promise<void> {
    if (!this.backupManifest) return;
    
    const manifestPath = path.join(this.backupPath, 'manifest.json');
    await fs.writeJson(manifestPath, this.backupManifest, { spaces: 2 });
  }

  /**
   * Find all prototypes that need migration
   */
  private async findPrototypes(): Promise<string[]> {
    const prototypesPath = path.join(this.uiPath, 'prototypes');
    const entries = await fs.readdir(prototypesPath, { withFileTypes: true });
    
    const prototypes: string[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      
      const prototypeId = entry.name;
      
      // Filter by specific prototype if requested
      if (this.options.prototypeId && prototypeId !== this.options.prototypeId) {
        continue;
      }

      // Check if this prototype has versioned files
      const hasVersionedFiles = await this.hasVersionedFiles(prototypeId);
      if (hasVersionedFiles) {
        prototypes.push(prototypeId);
      } else if (this.options.verbose) {
        console.log(`  ℹ️  Skipping ${prototypeId}: no versioned files found`);
      }
    }

    return prototypes;
  }

  /**
   * Check if prototype has versioned files (v1.tsx, v2.tsx, etc.)
   */
  private async hasVersionedFiles(prototypeId: string): Promise<boolean> {
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const files = await fs.readdir(prototypePath);
    
    return files.some(file => /^v\d+\.tsx$/.test(file));
  }

  /**
   * Check if prototype is already migrated
   */
  private async isAlreadyMigrated(prototypeId: string): Promise<boolean> {
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const currentPath = path.join(prototypePath, 'current.tsx');
    const checkpointsPath = path.join(prototypePath, 'checkpoints');
    
    return fs.existsSync(currentPath) && fs.existsSync(checkpointsPath);
  }

  /**
   * Migrate a single prototype
   */
  private async migratePrototype(prototypeId: string): Promise<void> {
    console.log(`\n📦 Processing: ${prototypeId}`);
    
    const result: MigrationResult = {
      prototypeId,
      success: false,
      filesProcessed: 0,
      checkpointsCreated: 0
    };

    try {
      // Check if already migrated
      if (!this.options.force && await this.isAlreadyMigrated(prototypeId)) {
        console.log(`  ⏭️  Already migrated, skipping`);
        result.success = true;
        this.results.push(result);
        return;
      }

      // Find all version files
      const versionFiles = await this.findVersionFiles(prototypeId);
      if (versionFiles.length === 0) {
        console.log(`  ⚠️  No version files found`);
        result.error = 'No version files found';
        this.results.push(result);
        return;
      }

      console.log(`  📄 Found ${versionFiles.length} version files`);
      
      // Find the latest version
      const latestVersion = this.findLatestVersion(versionFiles);
      console.log(`  🔝 Latest version: ${latestVersion.version}`);

      if (this.options.dryRun) {
        console.log(`  🔍 DRY RUN: Would copy ${latestVersion.version} → current.tsx`);
        console.log(`  🔍 DRY RUN: Would move ${versionFiles.length - 1} files to checkpoints/`);
        result.success = true;
        result.filesProcessed = versionFiles.length;
        result.currentVersion = latestVersion.version;
        result.checkpointsCreated = versionFiles.length - 1;
      } else {
        await this.performMigration(prototypeId, versionFiles, latestVersion);
        result.success = true;
        result.filesProcessed = versionFiles.length;
        result.currentVersion = latestVersion.version;
        result.checkpointsCreated = versionFiles.length - 1;
      }

    } catch (error) {
      console.error(`  ❌ Error processing ${prototypeId}:`, error);
      result.error = error instanceof Error ? error.message : 'Unknown error';
    }

    this.results.push(result);
  }

  /**
   * Find all version files for a prototype
   */
  private async findVersionFiles(prototypeId: string): Promise<VersionFile[]> {
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const files = await fs.readdir(prototypePath);
    
    const versionFiles: VersionFile[] = [];

    for (const file of files) {
      const match = file.match(/^(v\d+)\.tsx$/);
      if (match) {
        const version = match[1];
        const versionNumber = parseInt(version.substring(1), 10);
        const filePath = path.join(prototypePath, file);
        
        versionFiles.push({
          version,
          path: filePath,
          exists: await fs.pathExists(filePath),
          versionNumber
        });
      }
    }

    // Sort by version number
    return versionFiles.sort((a, b) => a.versionNumber - b.versionNumber);
  }

  /**
   * Find the latest version (highest version number)
   */
  private findLatestVersion(versionFiles: VersionFile[]): VersionFile {
    if (versionFiles.length === 0) {
      throw new Error('No version files provided');
    }

    return versionFiles.reduce((latest, current) => 
      current.versionNumber > latest.versionNumber ? current : latest
    );
  }

  /**
   * Perform the actual migration for a prototype
   */
  private async performMigration(
    prototypeId: string, 
    versionFiles: VersionFile[], 
    latestVersion: VersionFile
  ): Promise<void> {
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const checkpointsPath = path.join(prototypePath, 'checkpoints');
    const currentPath = path.join(prototypePath, 'current.tsx');

    // Ensure checkpoints directory exists
    await fs.ensureDir(checkpointsPath);

    // Copy latest version to current.tsx
    console.log(`  📝 Creating current.tsx from ${latestVersion.version}`);
    await fs.copy(latestVersion.path, currentPath);

    // Move all versions to checkpoints with descriptive names
    for (const versionFile of versionFiles) {
      const checkpointName = this.generateCheckpointName(versionFile.version, versionFiles);
      const checkpointPath = path.join(checkpointsPath, checkpointName);
      
      console.log(`  📁 Moving ${versionFile.version} → checkpoints/${checkpointName}`);
      await fs.copy(versionFile.path, checkpointPath);
      
      // Remove original version file
      await fs.remove(versionFile.path);

      // Handle corresponding .notes.md files
      await this.migrateNotesFile(prototypeId, versionFile.version, checkpointName);
    }

    console.log(`  ✅ Migration completed for ${prototypeId}`);
  }

  /**
   * Generate descriptive checkpoint name
   */
  private generateCheckpointName(version: string, allVersions: VersionFile[]): string {
    const versionNumber = parseInt(version.substring(1), 10);
    const isLatest = versionNumber === Math.max(...allVersions.map(v => v.versionNumber));
    
    if (versionNumber === 1) {
      return `${version}-baseline.tsx`;
    } else if (isLatest) {
      return `${version}-final.tsx`;
    } else {
      return `${version}-iteration.tsx`;
    }
  }

  /**
   * Migrate corresponding notes files
   */
  private async migrateNotesFile(prototypeId: string, version: string, checkpointName: string): Promise<void> {
    const prototypePath = path.join(this.uiPath, 'prototypes', prototypeId);
    const notesFile = `${version}.notes.md`;
    const notesPath = path.join(prototypePath, notesFile);
    
    if (await fs.pathExists(notesPath)) {
      const checkpointsPath = path.join(prototypePath, 'checkpoints');
      const checkpointNotesName = checkpointName.replace('.tsx', '.notes.md');
      const checkpointNotesPath = path.join(checkpointsPath, checkpointNotesName);
      
      console.log(`  📝 Moving ${notesFile} → checkpoints/${checkpointNotesName}`);
      await fs.copy(notesPath, checkpointNotesPath);
      await fs.remove(notesPath);
    }
  }

  /**
   * Restore a prototype from backup
   */
  private async restorePrototype(prototypeId: string): Promise<void> {
    console.log(`  🔄 Restoring ${prototypeId}...`);
    
    if (!this.backupManifest) {
      throw new Error('No backup manifest available');
    }

    const backupPrototypePath = path.join(this.backupManifest.backupPath, 'prototypes', prototypeId);
    const currentPrototypePath = path.join(this.uiPath, 'prototypes', prototypeId);

    if (!await fs.pathExists(backupPrototypePath)) {
      console.warn(`    ⚠️  Backup not found for ${prototypeId}, skipping`);
      return;
    }

    // Remove current prototype and restore from backup
    await fs.remove(currentPrototypePath);
    await fs.copy(backupPrototypePath, currentPrototypePath);
    
    console.log(`    ✅ Restored ${prototypeId}`);
  }

  /**
   * Generate migration report
   */
  private async generateReport(): Promise<void> {
    console.log('\n📊 Migration Report');
    console.log('==================');

    const successful = this.results.filter(r => r.success);
    const failed = this.results.filter(r => !r.success);

    console.log(`✅ Successful: ${successful.length}`);
    console.log(`❌ Failed: ${failed.length}`);
    console.log(`📄 Total files processed: ${successful.reduce((sum, r) => sum + r.filesProcessed, 0)}`);
    console.log(`📁 Total checkpoints created: ${successful.reduce((sum, r) => sum + r.checkpointsCreated, 0)}`);

    if (successful.length > 0) {
      console.log('\n✅ Successfully migrated:');
      for (const result of successful) {
        console.log(`  • ${result.prototypeId} (${result.currentVersion} → current.tsx, ${result.checkpointsCreated} checkpoints)`);
      }
    }

    if (failed.length > 0) {
      console.log('\n❌ Failed migrations:');
      for (const result of failed) {
        console.log(`  • ${result.prototypeId}: ${result.error}`);
      }
    }

    if (!this.options.dryRun && this.backupManifest) {
      console.log(`\n💾 Backup location: ${this.backupManifest.backupPath}`);
      console.log('🔄 To rollback: npm run migrate:rollback');
    }
  }
}

/**
 * CLI interface
 */
function parseArgs(): MigrationOptions {
  const args = process.argv.slice(2);
  const options: MigrationOptions = {
    dryRun: false,
    verbose: false,
    force: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--dry-run':
      case '-d':
        options.dryRun = true;
        break;
      case '--prototype':
      case '-p':
        options.prototypeId = args[++i];
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--force':
      case '-f':
        options.force = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
        break;
      default:
        console.error(`Unknown argument: ${arg}`);
        printHelp();
        process.exit(1);
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
🔄 Prototype Migration Tool

Migrates versioned prototypes (v1.tsx, v2.tsx, etc.) to checkpoint structure.

Usage:
  npm run migrate:prototypes [options]

Options:
  -d, --dry-run           Preview changes without making them
  -p, --prototype <id>    Migrate specific prototype only
  -v, --verbose           Show detailed logging
  -f, --force             Force migration even if already migrated
  -h, --help              Show this help

Examples:
  npm run migrate:prototypes --dry-run
  npm run migrate:prototypes --prototype ai-human-support
  npm run migrate:prototypes --verbose

Rollback:
  npm run migrate:rollback
`);
}

// Main execution
async function main(): Promise<void> {
  try {
    const command = process.argv[2];
    
    if (command === 'rollback') {
      const migrator = new PrototypeMigrator({ dryRun: false, verbose: true, force: false });
      await migrator.rollback();
    } else {
      const options = parseArgs();
      const migrator = new PrototypeMigrator(options);
      await migrator.migrate();
    }
  } catch (error) {
    console.error('\n💥 Migration failed:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export default PrototypeMigrator;