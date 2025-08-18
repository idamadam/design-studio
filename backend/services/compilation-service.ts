import { WebSocket } from 'ws';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import type { ClaudeStreamingService } from './claude-streaming-service';
import type { WorkspaceService } from './workspace-service';
import {
  buildCompilationErrorFixPrompt,
  buildErrorFixingSystemPrompt
} from '../prompts/claude-prompts';

export class CompilationService {
  private tempRoot = '/tmp/design-studio';

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  /**
   * Convert technical errors to user-friendly messages
   */
  getHumanReadableError(error: any, phase: 'javascript' | 'css' = 'javascript'): string {
    const errorMsg = error.message || error.toString();
    
    // JavaScript/TypeScript errors
    if (phase === 'javascript') {
      if (errorMsg.includes('Cannot find module') || errorMsg.includes("Cannot resolve")) {
        return 'A component dependency is missing';
      }
      if (errorMsg.includes('Unexpected token') || errorMsg.includes('Unexpected identifier')) {
        return 'The component structure needs adjustment';
      }
      if (errorMsg.includes('is not defined') || errorMsg.includes('is not declared')) {
        return 'A required element is missing';
      }
      if (errorMsg.includes('Missing semicolon') || errorMsg.includes('Declaration or statement expected')) {
        return 'The code syntax needs a small fix';
      }
      if (errorMsg.includes('Cannot read') || errorMsg.includes('Cannot access')) {
        return 'The component is trying to use something that isn\'t available';
      }
      return 'The component code needs adjustment';
    }
    
    // CSS/Tailwind errors
    if (phase === 'css') {
      if (errorMsg.includes('Unknown at rule') || errorMsg.includes('Unknown property')) {
        return 'The styling syntax needs correction';
      }
      if (errorMsg.includes('Invalid value') || errorMsg.includes('Expected')) {
        return 'A style value needs adjustment';
      }
      return 'The component styling needs adjustment';
    }
    
    return 'Your prototype needs a quick adjustment';
  }

  /**
   * Extract detailed error information from various error types
   */
  extractErrorDetails(error: any): { file?: string; line?: number; column?: number; text?: string } {
    const details: any = {};
    
    // esbuild error format
    if (error.errors && Array.isArray(error.errors) && error.errors.length > 0) {
      const firstError = error.errors[0];
      if (firstError.location) {
        details.file = firstError.location.file;
        details.line = firstError.location.line;
        details.column = firstError.location.column;
        details.text = firstError.text;
      }
      details.message = firstError.text || error.message;
    }
    // Standard error with stack
    else if (error.stack) {
      const stackLines = error.stack.split('\n');
      const match = stackLines[1]?.match(/at.*\((.+):(\d+):(\d+)\)/);
      if (match) {
        details.file = match[1];
        details.line = parseInt(match[2]);
        details.column = parseInt(match[3]);
      }
    }
    
    return details;
  }

  /**
   * Compile prototype with automatic error recovery - gives Claude one chance to fix compilation errors
   */
  async compileWithAutoRecovery(
    files: Record<string, string>,
    ws: WebSocket,
    recoveryContext?: {
      originalPrompt: string;
      systemPrompt: string;
      tempDir: string;
      abortController: AbortController;
      claudeService: ClaudeStreamingService;
      workspaceService: WorkspaceService;
      rawMessages: any[];
      operationId?: string;
    }
  ): Promise<{js: string, css: string}> {
    let retryCount = 0;
    const maxRetries = 1;
    let currentFiles = files;

    while (retryCount <= maxRetries) {
      try {
        this.log(`📦 [CompileRetry] Compilation attempt ${retryCount + 1}/${maxRetries + 1}`);
        return await this.preCompilePrototype(currentFiles, ws);
      } catch (compilationError) {
        this.log('❌ [CompileRetry] Compilation failed:', compilationError);
        
        if (retryCount < maxRetries && recoveryContext) {
          this.log('🔧 [CompileRetry] Starting Claude retry to fix compilation error...');
          
          try {
            currentFiles = await this.attemptErrorRecovery(
              compilationError,
              currentFiles,
              {
                ...recoveryContext,
                ws
              }
            );
            
            ws.send(JSON.stringify({ 
              type: 'compilation_retry', 
              message: `Fix applied, verifying compilation...` 
            }));
            
          } catch (claudeFixError) {
            this.log('❌ [CompileRetry] Claude fix attempt failed:', claudeFixError);
            ws.send(JSON.stringify({ 
              type: 'output', 
              message: `❌ Auto-fix attempt failed: ${claudeFixError instanceof Error ? claudeFixError.message : 'Unknown error'}` 
            }));
          }
          
          retryCount++;
        } else {
          // Max retries exceeded or no recovery context
          this.log('❌ [CompileRetry] Max retries exceeded or no recovery context, compilation failed permanently');
          throw compilationError;
        }
      }
    }
    
    throw new Error('Unexpected end of compileWithAutoRecovery');
  }

  /**
   * Attempt to fix compilation error using Claude
   */
  private async attemptErrorRecovery(
    compilationError: any,
    _files: Record<string, string>,
    context: {
      originalPrompt: string;
      systemPrompt: string;
      tempDir: string;
      abortController: AbortController;
      claudeService: ClaudeStreamingService;
      workspaceService: WorkspaceService;
      rawMessages: any[];
      operationId?: string;
      ws: WebSocket;
    }
  ): Promise<Record<string, string>> {
    const { originalPrompt, systemPrompt, tempDir, abortController, claudeService, workspaceService, rawMessages, operationId, ws } = context;
    
    // Build error-fixing prompt
    const errorMessage = compilationError instanceof Error ? compilationError.message : 'Unknown compilation error';
    const errorPhase = errorMessage.toLowerCase().includes('css') ? 'CSS' : 'JavaScript';
    
    const fixPrompt = buildCompilationErrorFixPrompt(errorMessage, errorPhase, originalPrompt);

    // Use the same system prompt structure but with error fixing focus
    const errorFixingSystemPrompt = buildErrorFixingSystemPrompt(systemPrompt, originalPrompt);

    // Start new Claude process to fix the error
    ws.send(JSON.stringify({ 
      type: 'compilation_fixing', 
      message: `Applying automatic ${errorPhase.toLowerCase()} fix...` 
    }));
    
    // Execute Claude SDK with consistent streaming
    const result = await claudeService.executeClaudeWithStreaming(
      errorFixingSystemPrompt + '\n\n' + fixPrompt,
      {
        cwd: tempDir,
        permissionMode: 'acceptEdits',
        allowedTools: ['Edit', 'Write', 'Read'],
        model: "sonnet"
      },
      ws,
      {
        abortController,
        rawMessages,
        logPrefix: 'CompilationFix',
        operationId: `${operationId || 'unknown'}-fix-${Date.now()}`
      }
    );
    
    // Log the fix attempt result
    this.log(`🔧 [CompileRetry] Claude fix attempt result: ${result.success ? 'success' : 'failed'}`);
    
    // Collect updated files after Claude's fix
    return await workspaceService.collectAllFiles(tempDir);
  }

  /**
   * Pre-compile prototype files to JavaScript bundle and CSS
   * This runs immediately after Claude finishes and before saving to database
   */
  async preCompilePrototype(files: Record<string, string>, ws?: WebSocket): Promise<{js: string, css: string}> {
    this.log('📦 [PreCompile] Starting pre-compilation for prototype files...');
    
    try {
      // Step 1: Bundle JavaScript with esbuild
      const bundledJS = await this.bundleJavaScript(files, ws);
      
      // Step 2: Compile CSS with Tailwind
      const compiledCSS = await this.compileTailwindCSS(files, ws);
      
      this.log('✅ [PreCompile] Pre-compilation completed successfully');
      
      // Send success message to user
      if (ws) {
        ws.send(JSON.stringify({
          type: 'compilation_success',
          message: 'Compilation successful'
        }));
      }
      
      return { js: bundledJS, css: compiledCSS };
      
    } catch (error) {
      console.error('❌ [PreCompile] Pre-compilation failed:', error);
      
      // Send user-friendly compilation status through WebSocket
      if (ws) {
        const phase = error instanceof Error && error.message.includes('CSS') ? 'css' : 'javascript';
        const userMessage = this.getHumanReadableError(error, phase);
        const technicalDetails = this.extractErrorDetails(error);
        
        // Send friendly compilation working message instead of raw error
        ws.send(JSON.stringify({
          type: 'compilation_working',
          message: `Resolving ${phase} compilation issue...`,
          userMessage,
          technicalDetails: {
            phase,
            message: error instanceof Error ? error.message : 'Unknown error',
            ...technicalDetails
          }
        }));
      }
      
      throw new Error(`Pre-compilation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Bundle all prototype files into a single JavaScript module using esbuild
   */
  async bundleJavaScript(files: Record<string, string>, ws?: WebSocket): Promise<string> {
    this.log('🔧 [Bundle] Bundling JavaScript files...');
    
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
      
      this.log(`🎯 [Bundle] Using entry point: ${entryPoint}`);
      
      // Bundle with esbuild
      const result = await build({
        entryPoints: [path.join(tempBundleDir, entryPoint)],
        bundle: true,
        format: 'esm',
        target: 'es2020',
        jsx: 'automatic', // Use React 17+ automatic JSX transform (handles imports better)
        jsxImportSource: 'react', // Explicitly set React as the JSX import source
        
        // Path resolution for components AND React consolidation
        alias: {
          '@/components/ui': path.join(process.cwd(), 'components/ui'),
          '@/lib': path.join(process.cwd(), 'lib'),
          // Ensure all React imports resolve to the same external instance
          'react': 'react',
          'react-dom': 'react-dom',
        },
        
        // Keep all external dependencies external (will be loaded from CDN)
        external: [
          'react', 
          'react-dom',
          'react/jsx-runtime', // Needed for automatic JSX transform
          'framer-motion',
          'lucide-react',
          'sonner',
          // Radix UI components (explicit list instead of wildcard)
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
          // Other dependencies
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
      this.log(`✅ [Bundle] Bundling completed: ${bundledCode.length} chars`);
      
      return bundledCode;
      
    } catch (error) {
      // Enhanced error handling for bundling failures
      if (ws) {
        const userMessage = this.getHumanReadableError(error, 'javascript');
        const technicalDetails = this.extractErrorDetails(error);
        
        ws.send(JSON.stringify({
          type: 'compilation_working',
          message: 'Resolving component compilation issue...',
          userMessage,
          technicalDetails: {
            phase: 'javascript',
            message: error instanceof Error ? error.message : 'Unknown error',
            ...technicalDetails
          }
        }));
      }
      throw error;
    } finally {
      // Cleanup temp directory
      await fs.rm(tempBundleDir, { recursive: true, force: true });
    }
  }

  /**
   * Compile Tailwind CSS from all source files
   */
  async compileTailwindCSS(files: Record<string, string>, ws?: WebSocket): Promise<string> {
    this.log('🎨 [CSS] Compiling Tailwind CSS...');
    
    try {
      // Combine all source code for Tailwind content scanning
      const allSourceCode = Object.values(files).join('\n');
      
      // Also include shadcn components for complete scanning
      const shadcnComponentsDir = path.join(process.cwd(), 'components/ui');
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
        console.warn('⚠️ [CSS] Could not read shadcn components:', error);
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
      
      this.log(`✅ [CSS] CSS compilation completed: ${result.css.length} chars`);
      return result.css;
      
    } catch (error) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('❌ [CSS] CSS compilation failed:', error);
      }
      
      // Enhanced error handling for CSS compilation failures
      if (ws) {
        const userMessage = this.getHumanReadableError(error, 'css');
        const technicalDetails = this.extractErrorDetails(error);
        
        ws.send(JSON.stringify({
          type: 'compilation_working',
          message: 'Resolving styling compilation issue...',
          userMessage,
          technicalDetails: {
            phase: 'css',
            message: error instanceof Error ? error.message : 'Unknown error',
            ...technicalDetails
          }
        }));
      }
      
      throw error;
    }
  }
}