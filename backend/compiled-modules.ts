import { Request, Response } from 'express';
import { SimpleDatabase } from './simple-database';

/**
 * Return pre-compiled assets for a prototype
 * Assets are pre-compiled when Claude finishes creating/modifying prototypes
 * This endpoint now just returns the stored compiled assets for instant loading
 */
/**
 * Return pre-compiled assets for a specific version
 */
export async function compileModulesForVersion(req: Request, res: Response): Promise<void> {
  try {
    const versionId = req.params.id as string;
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set

    console.log(`[CompileAPI] Retrieving pre-compiled assets for version ${versionId}`);

    // Get version data with compiled assets
    const version = await db.getPrototypeFiles(versionId);
    
    if (!version) {
      console.log(`[CompileAPI] Version ${versionId} not found in database`);
      res.status(404).json({ error: 'Version not found' });
      return;
    }
    
    // Check if we have pre-compiled assets
    if (!version.compiled_js) {
      console.warn(`[CompileAPI] No pre-compiled assets found for version ${versionId}. This version may have been created before pre-compilation was implemented.`);
      res.status(500).json({ 
        error: 'Pre-compiled assets not available',
        details: 'This version needs to be re-generated to include compiled assets'
      });
      return;
    }
    
    console.log(`[CompileAPI] ✅ Returning pre-compiled assets for version ${versionId}:`, {
      hasCompiledJS: !!version.compiled_js,
      hasCompiledCSS: !!version.compiled_css,
      compiledAt: version.compilation_timestamp,
      jsSize: version.compiled_js ? version.compiled_js.length : 0,
      cssSize: version.compiled_css ? version.compiled_css.length : 0
    });
    
    // Return pre-compiled assets (instant response!)
    res.json({
      versionId,
      modules: {
        'App.js': version.compiled_js  // Single bundled JavaScript file
      },
      css: version.compiled_css,
      compiledAt: version.compilation_timestamp,
      preCompiled: true, // Flag to indicate these are pre-compiled assets
      count: 1 // Always 1 since we return a single bundled file
    });
    
  } catch (error: any) {
    console.error('[CompileAPI] Error:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve compiled assets',
      details: error.message 
    });
  }
}

export async function compileModules(req: Request, res: Response): Promise<void> {
  try {
    const prototypeId = req.params.id as string;
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set

    console.log(`[CompileAPI] Retrieving pre-compiled assets for ${prototypeId}`);

    // Get prototype data with compiled assets
    const prototype = await db.getPrototype(prototypeId);
    
    if (!prototype) {
      console.log(`[CompileAPI] Prototype ${prototypeId} not found in database`);
      res.status(404).json({ error: 'Prototype not found' });
      return;
    }
    
    // Check if we have pre-compiled assets
    if (!prototype.compiled_js) {
      console.warn(`[CompileAPI] No pre-compiled assets found for ${prototypeId}. This prototype may have been created before pre-compilation was implemented.`);
      res.status(500).json({ 
        error: 'Pre-compiled assets not available',
        details: 'This prototype needs to be re-generated to include compiled assets'
      });
      return;
    }
    
    console.log(`[CompileAPI] ✅ Returning pre-compiled assets for ${prototypeId}:`, {
      hasCompiledJS: !!prototype.compiled_js,
      hasCompiledCSS: !!prototype.compiled_css,
      compiledAt: prototype.compilation_timestamp,
      jsSize: prototype.compiled_js ? prototype.compiled_js.length : 0,
      cssSize: prototype.compiled_css ? prototype.compiled_css.length : 0
    });
    
    // Return pre-compiled assets (instant response!)
    res.json({
      prototypeId,
      modules: {
        'App.js': prototype.compiled_js  // Single bundled JavaScript file
      },
      css: prototype.compiled_css,
      compiledAt: prototype.compilation_timestamp,
      preCompiled: true, // Flag to indicate these are pre-compiled assets
      count: 1 // Always 1 since we return a single bundled file
    });
    
  } catch (error: any) {
    console.error('[CompileAPI] Error:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve compiled assets',
      details: error.message 
    });
  }
}