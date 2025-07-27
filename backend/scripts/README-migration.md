# Prototype Migration System

This migration system safely converts existing versioned prototypes from manual versioning (v1.tsx, v2.tsx, v3.tsx) to the new auto-checkpointing structure where users work on `current.tsx` and history is preserved automatically.

## Features

- **Safe Migration**: Full backup before any changes
- **Dry Run Mode**: Preview changes without making them
- **Rollback Capability**: Restore original structure if needed
- **Idempotent Operations**: Can be run multiple times safely
- **Detailed Logging**: Comprehensive progress reporting
- **Selective Migration**: Target specific prototypes
- **Data Preservation**: All files, notes, and components preserved

## Quick Start

```bash
# Preview migration (recommended first step)
npm run migrate:dry-run

# Migrate all prototypes
npm run migrate:prototypes

# Migrate specific prototype
npm run migrate:prototypes -- --prototype ai-human-support

# Rollback if needed
npm run migrate:rollback
```

## Migration Process

### Before Migration
```
prototypes/
├── ai-human-support/
│   ├── v1.tsx          ← Version files
│   ├── v1.notes.md
│   ├── v2.tsx
│   ├── v2.notes.md
│   ├── v3.tsx
│   ├── v3.notes.md
│   ├── components/     ← Preserved
│   └── concept.md      ← Preserved
```

### After Migration
```
prototypes/
├── ai-human-support/
│   ├── current.tsx     ← Latest version (v3 content)
│   ├── checkpoints/    ← Historical versions
│   │   ├── v1-baseline.tsx
│   │   ├── v1-baseline.notes.md
│   │   ├── v2-iteration.tsx
│   │   ├── v2-iteration.notes.md
│   │   ├── v3-final.tsx
│   │   └── v3-final.notes.md
│   ├── components/     ← Preserved unchanged
│   └── concept.md      ← Preserved unchanged
```

## Available Commands

### Migration Commands

```bash
# Basic migration
npm run migrate:prototypes

# Dry run (preview only)
npm run migrate:dry-run

# Migrate specific prototype
npm run migrate:prototypes -- --prototype <prototype-id>

# Force re-migration (if already migrated)
npm run migrate:prototypes -- --force

# Verbose output
npm run migrate:prototypes -- --verbose

# Combined flags
npm run migrate:prototypes -- --dry-run --prototype starter-form --verbose
```

### Rollback Commands

```bash
# Rollback last migration
npm run migrate:rollback
```

### Other Migration Scripts

```bash
# Legacy data migration (database)
npm run migrate:prototype-data
```

## Command Line Options

| Option | Short | Description |
|--------|-------|-------------|
| `--dry-run` | `-d` | Preview changes without making them |
| `--prototype <id>` | `-p` | Migrate specific prototype only |
| `--verbose` | `-v` | Show detailed logging |
| `--force` | `-f` | Force migration even if already migrated |
| `--help` | `-h` | Show help message |

## Safety Features

### Automatic Backup
- Full backup created before any changes
- Timestamped backup directories
- Backup manifest tracks what was backed up
- Backups preserved even after successful migration

### Validation
- Environment validation before migration
- Git repository detection
- File existence verification
- Safe error handling

### Rollback Protection
- Complete rollback to original structure
- Validates backup integrity before rollback
- Preserves backup after rollback for safety

## Migration Logic

### Version Detection
- Finds all `v*.tsx` files (v1.tsx, v2.tsx, etc.)
- Determines highest version number (v5 > v4 > v3 > v2 > v1)
- Copies highest version to `current.tsx`

### Checkpoint Naming
- `v1` → `v1-baseline.tsx` (first version)
- `v2-v4` → `v2-iteration.tsx`, `v3-iteration.tsx`, etc.
- `v5` (final) → `v5-final.tsx` (latest version)

### File Handling
- Preserves all existing files without data loss
- Migrates corresponding `.notes.md` files
- Maintains component directories unchanged
- Preserves metadata and concept files

## Examples

### Example 1: Preview All Changes
```bash
npm run migrate:dry-run
```

Output:
```
🚀 Starting prototype migration to checkpoint structure...
📂 UI Path: /home/user/design-studio/ui
🔄 Mode: DRY RUN

📦 Processing: ai-human-support
  📄 Found 5 version files
  🔝 Latest version: v5
  🔍 DRY RUN: Would copy v5 → current.tsx
  🔍 DRY RUN: Would move 4 files to checkpoints/

✅ Successfully migrated:
  • ai-human-support (v5 → current.tsx, 4 checkpoints)
```

### Example 2: Migrate Specific Prototype
```bash
npm run migrate:prototypes -- --prototype starter-form --verbose
```

### Example 3: Rollback After Migration
```bash
npm run migrate:rollback
```

Output:
```
🔄 Starting migration rollback...
📅 Found backup from: 2025-07-27T12-37-40-523Z
📦 Prototypes to restore: 3
  🔄 Restoring ai-attention-ui...
    ✅ Restored ai-attention-ui
  🔄 Restoring ai-human-support...
    ✅ Restored ai-human-support
  🔄 Restoring starter-form...
    ✅ Restored starter-form

✅ Rollback completed successfully!
```

## File Structure

```
backend/scripts/
├── migrate-prototypes.ts        # Main migration script
├── migrate-prototype-data.ts    # Legacy database migration
└── README-migration.md          # This documentation

ui/
├── .migration-backup/           # Automatic backups
│   ├── 2025-07-27T12-37-40-523Z/
│   │   ├── prototypes/          # Full backup
│   │   └── manifest.json        # Backup metadata
│   └── manifest.json            # Latest backup reference
└── prototypes/                  # Migrated prototypes
```

## Error Handling

### Common Issues

1. **No Git Repository**
   - Warning displayed but migration continues
   - Recommendation to commit changes first

2. **Missing UI Directory**
   - Migration fails with clear error message
   - Check working directory and project structure

3. **No Version Files**
   - Prototype skipped with informational message
   - Only prototypes with v*.tsx files are processed

4. **Backup Failures**
   - Migration stops before making changes
   - Check file system permissions

### Recovery

If migration fails:
1. Check error message for specific issue
2. Use `npm run migrate:rollback` if backup exists
3. Check backup directory: `ui/.migration-backup/`
4. Manual restoration from backup if needed

## Development Notes

### Script Architecture
- TypeScript with comprehensive type safety
- Modular class-based design
- Extensive error handling and logging
- File system operations with fs-extra

### Testing
- Dry run mode for safe testing
- Idempotent operations (safe to run multiple times)
- Comprehensive validation at each step
- Detailed progress reporting

### Maintenance
- Version detection regex: `/^(v\d+)\.tsx$/`
- Checkpoint naming follows consistent pattern
- Backup cleanup not automated (manual removal)
- Compatible with existing workspace structure

## Future Enhancements

Potential improvements for future versions:
- Automatic backup cleanup after X days
- Migration progress bar for large codebases
- Parallel processing for multiple prototypes
- Integration with git workflow
- Custom checkpoint naming patterns
- Selective file migration (tsx only, notes only, etc.)

## Support

For issues or questions:
1. Check this README for common scenarios
2. Use `--dry-run` to preview changes
3. Check backup directory if migration fails
4. Use `--verbose` flag for detailed logging