#!/usr/bin/env ts-node

/**
 * Compile Historical Version Script
 * Re-compiles historical versions that are missing compiled assets
 */

import { SimpleDatabase } from './simple-database';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

class HistoricalCompiler {
  private tempRoot = '/tmp/design-studio-compile';
  private db: SimpleDatabase;

  constructor() {
    this.db = new SimpleDatabase(); // Will use DB_PATH env var if set
  }

  async compileVersion(versionId: string): Promise<void> {
    console.log(`📦 [Compile] Starting compilation for version ${versionId}`);
    
    try {
      // Get version data
      const versionData = await this.db.getPrototypeFiles(versionId);
      if (!versionData) {
        throw new Error(`Version ${versionId} not found`);
      }
      
      if (versionData.compiled_js) {
        console.log(`✅ [Compile] Version ${versionId} already has compiled assets, skipping`);
        return;
      }
      
      console.log(`🔄 [Compile] Compiling version ${versionId} - ${versionData.prompt}`);
      
      // Parse files
      const files = JSON.parse(versionData.files_json);
      console.log(`📁 [Compile] Found ${Object.keys(files).length} files:`, Object.keys(files));
      
      // Pre-compile JavaScript and CSS
      const compiled = await this.preCompilePrototype(files);
      
      // Update database with compiled assets
      await this.updateVersionWithCompiledAssets(versionId, compiled);
      
      console.log(`✅ [Compile] Successfully compiled version ${versionId}`);
      
    } catch (error) {
      console.error(`❌ [Compile] Failed to compile version ${versionId}:`, error);
      throw error;
    }
  }

  private async preCompilePrototype(files: Record<string, string>): Promise<{js: string, css: string}> {
    console.log('📦 [PreCompile] Starting pre-compilation for prototype files...');
    
    try {
      // Step 1: Bundle JavaScript with esbuild
      const bundledJS = await this.bundleJavaScript(files);
      
      // Step 2: Compile CSS with Tailwind
      const compiledCSS = await this.compileTailwindCSS(files);
      
      console.log('✅ [PreCompile] Pre-compilation completed successfully');
      return { js: bundledJS, css: compiledCSS };
      
    } catch (error) {
      console.error('❌ [PreCompile] Pre-compilation failed:', error);
      throw new Error(`Pre-compilation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async bundleJavaScript(files: Record<string, string>): Promise<string> {
    console.log('🔧 [Bundle] Bundling JavaScript files...');
    
    // Create temporary directory for bundling
    const tempBundleDir = path.join(this.tempRoot, 'bundle-' + randomUUID());
    await fs.mkdir(tempBundleDir, { recursive: true });
    
    try {
      // Write all prototype files to temp directory
      for (const [fileName, sourceCode] of Object.entries(files)) {
        const fullPath = path.join(tempBundleDir, fileName);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, sourceCode);
      }
      
      // Find entry point (App.tsx or first .tsx file)
      const entryPoint = files['App.tsx'] ? 'App.tsx' : 
                        files['src/App.tsx'] ? 'src/App.tsx' :
                        Object.keys(files).find(f => f.endsWith('.tsx')) || Object.keys(files)[0];
      
      if (!entryPoint) {
        throw new Error('No entry point found in prototype files');
      }
      
      console.log(`🎯 [Bundle] Using entry point: ${entryPoint}`);
      
      // Bundle with esbuild (same config as SimpleClaudeRunner)
      const result = await build({
        entryPoints: [path.join(tempBundleDir, entryPoint)],
        bundle: true,
        format: 'esm',
        target: 'es2020',
        jsx: 'automatic',
        jsxImportSource: 'react',
        
        // Path resolution for components
        alias: {
          '@/components/ui': path.join(process.cwd(), '../ui/src/components/ui'),
          '@/lib': path.join(process.cwd(), '../ui/src/lib'),
          'react': 'react',
          'react-dom': 'react-dom',
        },
        
        // Keep all external dependencies external (same as SimpleClaudeRunner)
        external: [
          'react', 
          'react-dom',
          'react/jsx-runtime',
          'framer-motion',
          'lucide-react',
          'sonner',
          '@radix-ui/react-slot',
          '@radix-ui/react-avatar',
          '@radix-ui/react-checkbox',
          '@radix-ui/react-dialog',
          '@radix-ui/react-dropdown-menu',
          '@radix-ui/react-popover',
          '@radix-ui/react-tabs',
          '@radix-ui/react-select',
          '@radix-ui/react-label',
          '@radix-ui/react-switch',
          '@radix-ui/react-tooltip',
          '@radix-ui/react-accordion',
          '@radix-ui/react-alert-dialog',
          '@radix-ui/react-aspect-ratio',
          '@radix-ui/react-collapsible',
          '@radix-ui/react-menubar',
          '@radix-ui/react-navigation-menu',
          '@radix-ui/react-progress',
          '@radix-ui/react-radio-group',
          '@radix-ui/react-scroll-area',
          '@radix-ui/react-separator',
          '@radix-ui/react-slider',
          '@radix-ui/react-toggle',
          '@radix-ui/react-toggle-group',
          'class-variance-authority',
          'clsx',
          'tailwind-merge',
          'date-fns',
          'react-day-picker',
          'react-hook-form',
          'zod',
          '@hookform/resolvers',
          '@hookform/resolvers/zod',
          '@tanstack/react-query',
          'axios',
          'recharts',
          'react-hot-toast',
          'cmdk',
          'vaul',
          '@faker-js/faker'
        ],
        
        write: false,
        metafile: true,
      });
      
      if (!result.outputFiles || result.outputFiles.length === 0) {
        throw new Error('esbuild produced no output files');
      }
      
      const bundledCode = result.outputFiles[0].text;
      console.log(`✅ [Bundle] Bundling completed: ${bundledCode.length} chars`);
      
      return bundledCode;
      
    } finally {
      // Cleanup temp directory
      await fs.rm(tempBundleDir, { recursive: true, force: true });
    }
  }

  private async compileTailwindCSS(files: Record<string, string>): Promise<string> {
    console.log('🎨 [CSS] Compiling Tailwind CSS...');
    
    try {
      // Combine all source code for Tailwind content scanning
      const allSourceCode = Object.values(files).join('\n');
      
      // Also include shadcn components for complete scanning
      const shadcnComponentsDir = path.join(process.cwd(), '../ui/src/components/ui');
      const shadcnComponents: string[] = [];
      
      try {
        const componentFiles = await fs.readdir(shadcnComponentsDir);
        for (const file of componentFiles) {
          if (file.endsWith('.tsx')) {
            const componentPath = path.join(shadcnComponentsDir, file);
            const componentCode = await fs.readFile(componentPath, 'utf-8');
            shadcnComponents.push(componentCode);
          }
        }
      } catch (error) {
        console.warn('⚠️  [CSS] Could not read shadcn components:', error);
      }
      
      const completeSourceCode = [allSourceCode, ...shadcnComponents].join('\n');
      
      // Create dynamic Tailwind config
      const tailwindConfig = {
        content: [
          { raw: completeSourceCode, extension: 'tsx' }
        ],
        theme: {
          extend: {},
        },
        plugins: [],
      };
      
      // Process CSS with PostCSS + Tailwind
      const css = '@tailwind base;\n@tailwind components;\n@tailwind utilities;';
      
      const result = await postcss([
        tailwindcss(tailwindConfig),
        autoprefixer,
      ]).process(css, { from: undefined });
      
      console.log(`✅ [CSS] CSS compilation completed: ${result.css.length} chars`);
      return result.css;
      
    } catch (error) {
      console.error('❌ [CSS] CSS compilation failed:', error);
      throw error;
    }
  }

  private async updateVersionWithCompiledAssets(versionId: string, compiled: {js: string, css: string}): Promise<void> {
    console.log(`💾 [Database] Updating version ${versionId} with compiled assets`);
    
    await this.db.updateVersionCompiledAssets(versionId, compiled);
    
    console.log(`✅ [Database] Version ${versionId} updated with compiled assets`);
  }

  async findMissingVersions(): Promise<Array<{id: string, prototype_id: string}>> {
    console.log('🔍 [Search] Looking for versions missing compiled assets...');
    
    const missingVersions = this.db.getMissingCompiledVersions();
    
    console.log(`📋 [Search] Found ${missingVersions.length} versions missing compiled assets`);
    return missingVersions;
  }

  async compileAllMissing(): Promise<void> {
    const missingVersions = await this.findMissingVersions();
    
    if (missingVersions.length === 0) {
      console.log('✅ All versions already have compiled assets!');
      return;
    }
    
    console.log(`🚀 Starting compilation of ${missingVersions.length} versions...`);
    
    for (const version of missingVersions) {
      try {
        console.log(`\n--- Compiling ${version.id} (${version.prototype_id}) ---`);
        await this.compileVersion(version.id);
      } catch (error) {
        console.error(`❌ Failed to compile version ${version.id}:`, error instanceof Error ? error.message : 'Unknown error');
        // Continue with other versions
      }
    }
    
    console.log('\n🎉 Compilation complete!');
  }

  close(): void {
    this.db.close();
  }
}

// Main execution
async function main() {
  const compiler = new HistoricalCompiler();
  
  const args = process.argv.slice(2);
  
  try {
    if (args.length === 0) {
      // Compile all missing versions
      await compiler.compileAllMissing();
    } else {
      // Compile specific version
      const versionId = args[0];
      await compiler.compileVersion(versionId);
    }
  } finally {
    compiler.close();
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
}