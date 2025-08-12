import { WebSocket } from 'ws';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import type { SDKMessage } from '@anthropic-ai/claude-code';

export class SimpleClaudeRunner {
  private tempRoot = '/tmp/design-studio';
  
  // Per-operation message tracking to prevent duplicates
  private operationMessageState = new Map<string, {
    seenMessages: Set<string>;
    hasAutoFix: boolean;
    hasBuildError: boolean;
    hasCompilationWorking: boolean;
  }>();

  private log(...args: any[]) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(...args);
    }
  }

  private calculateCost(model: string, inputTokens: number, outputTokens: number): number {
    const pricing = {
      'claude-4-sonnet': {
        input: 0.003 / 1000,   // $3 per 1M tokens
        output: 0.015 / 1000   // $15 per 1M tokens
      },
      'claude-3-5-sonnet-20241022': {
        input: 0.003 / 1000,   // $3 per 1M tokens
        output: 0.015 / 1000   // $15 per 1M tokens
      },
      'claude-3-5-haiku-20241022': {
        input: 0.0008 / 1000,  // $0.80 per 1M tokens  
        output: 0.004 / 1000   // $4 per 1M tokens
      }
    };
    
    const rates = pricing[model as keyof typeof pricing] || pricing['claude-4-sonnet'];
    return (inputTokens * rates.input) + (outputTokens * rates.output);
  }

  private async logRunData(data: {
    runId: string;
    prototypeId: string | null;
    versionId: string | null;
    parentVersionId?: string | null;
    prompt: string;
    requestType: 'create' | 'modify';
    systemPrompt: string;
    rawMessages: SDKMessage[];
    finalResponse: string;
    generatedCode: string;
    success: boolean;
    inputTokens: number;
    outputTokens: number;
    totalCost: number;
    userId?: string | null;
    sessionId?: string | null;
    provider?: string;
    model?: string;
    duration: number;
    compilationDuration?: number;
    errorMessage?: string;
    errorType?: string;
    generatedFilesCount?: number;
    generatedFilesPaths?: string[];
    compiledJsSize?: number;
    compiledCssSize?: number;
  }): Promise<void> {
    try {
      const { SimpleDatabase } = await import('./simple-database');
      const db = new SimpleDatabase(); // Will use DB_PATH env var if set
      await db.saveRunData(data);
      db.close();
      
      this.log('📊 [RunTracking] Logged run data:', {
        runId: data.runId,
        success: data.success,
        cost: data.totalCost,
        tokens: `${data.inputTokens}/${data.outputTokens}`
      });
    } catch (error) {
      console.error('❌ [RunTracking] Failed to log run data:', error);
    }
  }

  private async getClaudeQuery() {
    // Use Function constructor to prevent TypeScript from transforming the import
    const importClaudeCode = new Function('return import("@anthropic-ai/claude-code")');
    const { query } = await importClaudeCode();
    return query;
  }

  /**
   * Initialize message tracking for a new operation
   */
  private initializeOperationMessageState(operationId: string): void {
    this.operationMessageState.set(operationId, {
      seenMessages: new Set<string>(),
      hasAutoFix: false,
      hasBuildError: false,
      hasCompilationWorking: false
    });
  }

  /**
   * Clean up message tracking for completed operation
   */
  private cleanupOperationMessageState(operationId: string): void {
    this.operationMessageState.delete(operationId);
  }

  /**
   * Intelligent message filtering with per-operation tracking
   * Prevents duplicate messages and reduces technical noise
   */
  private shouldStreamMessage(message: any, operationId: string): boolean {
    // Always stream important message types
    if (message.type === 'system' || message.type === 'result' || message.type === 'progress' || message.type === 'assistant') {
      return true;
    }

    const operationState = this.operationMessageState.get(operationId);
    if (!operationState) {
      // If no state found, create it and allow message
      this.initializeOperationMessageState(operationId);
      return this.shouldStreamMessage(message, operationId);
    }

    // Stream user-facing output messages with smart deduplication
    if (message.type === 'output') {
      const content = message.message || message.content || '';
      
      // Normalize content for duplicate detection
      const normalizedContent = content.toLowerCase().trim();
      
      // Check for exact duplicates first
      if (operationState.seenMessages.has(normalizedContent)) {
        return false;
      }
      
      // Filter repetitive patterns
      if (normalizedContent.includes('attempting to fix') && normalizedContent.includes('compilation')) {
        if (operationState.hasAutoFix) {
          return false;
        }
        operationState.hasAutoFix = true;
      }
      
      // Filter duplicate build failures (including similar messages)
      if (normalizedContent.includes('build failed') || normalizedContent.includes('could not resolve')) {
        if (operationState.hasBuildError) {
          return false;
        }
        operationState.hasBuildError = true;
      }
      
      // Filter duplicate compilation working messages
      if (normalizedContent.includes('compilation') && 
          (normalizedContent.includes('working') || normalizedContent.includes('fixing'))) {
        if (operationState.hasCompilationWorking) {
          return false;
        }
        operationState.hasCompilationWorking = true;
      }
      
      // Add to seen messages
      operationState.seenMessages.add(normalizedContent);
      return true;
    }

    // Allow tool usage but filter overly verbose ones
    if (message.type === 'tool_use' || message.type === 'tool_result') {
      // Allow important tool results, filter overly technical ones
      return true;
    }

    // Stream text and other message types
    if (message.type === 'text' || message.type === 'user') {
      return true;
    }

    // Default: allow unknown message types (safer than blocking)
    return true;
  }

  /**
   * Execute Claude SDK with consistent streaming, logging, and error handling
   * Abstracts the common pattern used across all Claude invocations
   */
  private async executeClaudeWithStreaming(
    prompt: string,
    options: {
      cwd: string,
      permissionMode: string,
      allowedTools: string[],
      model: string
    },
    ws: WebSocket,
    context: {
      abortController: AbortController,
      timeout?: NodeJS.Timeout,
      rawMessages: any[],
      logPrefix: string,
      operationId: string
    }
  ): Promise<{
    success: boolean,
    inputTokens: number,
    outputTokens: number,
    model: string,
    sessionId: string | null,
    finalResponse: string,
    errorMessage?: string,
    errorType?: string
  }> {
    let success = false;
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    let sessionId: string | null = null;
    let finalResponse = '';
    let errorMessage = '';
    let errorType = '';

    try {
      const query = await this.getClaudeQuery();
      for await (const message of query({
        prompt,
        abortController: context.abortController,
        options
      })) {
        if (context.timeout) {
          clearTimeout(context.timeout);
        }
        
        this.log(`📤 Claude SDK message (${context.logPrefix}):`, message.type);
        
        // Capture all messages for run tracking
        context.rawMessages.push(message);
        
        // Extract session and model info from system message
        if (message.type === 'system' && message.subtype === 'init') {
          model = message.model;
          sessionId = message.session_id;
        }
        
        // Extract final usage and cost from result message
        if (message.type === 'result') {
          sessionId = message.session_id;
          if (message.subtype === 'success') {
            inputTokens = message.usage.input_tokens;
            outputTokens = message.usage.output_tokens;
            finalResponse = message.result;
            success = true;
          } else {
            // Handle error result
            success = false;
            errorMessage = `SDK Error: ${message.subtype || 'unknown'}`;
            errorType = message.subtype?.startsWith('error_') ? message.subtype.replace('error_', '') : 'unknown';
            inputTokens = message.usage?.input_tokens || 0;
            outputTokens = message.usage?.output_tokens || 0;
          }
        }
        
        // Smart message filtering - only send user-relevant messages
        const shouldStreamMessage = this.shouldStreamMessage(message, context.operationId);
        if (shouldStreamMessage) {
          const wsData = JSON.stringify(message);
          this.log(`🔌 [${context.logPrefix}] Sending to client:`, wsData.substring(0, 100) + (wsData.length > 100 ? '...' : ''));
          ws.send(wsData);
        } else {
          this.log(`🔌 [${context.logPrefix}] Filtered message:`, message.type, message.subtype || '');
        }
        
        // Break after result (success or failure)
        if (message.type === 'result') {
          break;
        }
      }
    } catch (error) {
      if (context.timeout) {
        clearTimeout(context.timeout);
      }
      
      success = false;
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else {
          errorMessage = error.message;
          errorType = 'api_error';
        }
      } else {
        errorMessage = 'Unknown error';
        errorType = 'unknown';
      }
      
      this.log(`❌ Claude SDK error (${context.logPrefix}):`, error);
    }

    return {
      success,
      inputTokens,
      outputTokens,
      model,
      sessionId,
      finalResponse,
      errorMessage,
      errorType
    };
  }

  private async collectAllFiles(tempDir: string): Promise<Record<string, string>> {
    const files: Record<string, string> = {};
    
    const scanDirectory = async (dir: string, basePath: string = ''): Promise<void> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = basePath ? path.join(basePath, entry.name) : entry.name;
        
        // Skip system files and directories
        if (entry.name.startsWith('.') || entry.name === 'node_modules') {
          continue;
        }
        
        if (entry.isDirectory()) {
          await scanDirectory(fullPath, relativePath);
        } else if (entry.isFile()) {
          // Only collect text files (tsx, ts, js, jsx, css, md, etc.)
          const ext = path.extname(entry.name).toLowerCase();
          const textExtensions = ['.tsx', '.ts', '.js', '.jsx', '.css', '.md', '.json', '.html', '.txt'];
          
          if (textExtensions.includes(ext)) {
            try {
              files[relativePath] = await fs.readFile(fullPath, 'utf-8');
            } catch (error) {
              // Skip files that can't be read
              console.warn(`Could not read file ${relativePath}:`, error);
            }
          }
        }
      }
    };
    
    await scanDirectory(tempDir);
    return files;
  }

  /**
   * Convert technical errors to user-friendly messages
   */
  private getHumanReadableError(error: any, phase: 'javascript' | 'css' = 'javascript'): string {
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
  private extractErrorDetails(error: any): { file?: string; line?: number; column?: number; text?: string } {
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
   * Pre-compile prototype files to JavaScript bundle and CSS
   * This runs immediately after Claude finishes and before saving to database
   */
  private async preCompilePrototype(files: Record<string, string>, ws?: WebSocket): Promise<{js: string, css: string}> {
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
   * Pre-compile with automatic error recovery - gives Claude one chance to fix compilation errors
   */
  private async preCompileWithRetry(
    allFiles: Record<string, string>, 
    tempDir: string, 
    originalPrompt: string,
    ws: WebSocket, 
    originalSystemPrompt: string,
    abortController: AbortController,
    rawMessages: any[],
    operationId?: string
  ): Promise<{js: string, css: string}> {
    let retryCount = 0;
    const maxRetries = 1;

    while (retryCount <= maxRetries) {
      try {
        this.log(`📦 [PreCompileRetry] Compilation attempt ${retryCount + 1}/${maxRetries + 1}`);
        return await this.preCompilePrototype(allFiles, ws);
      } catch (compilationError) {
        this.log('❌ [PreCompileRetry] Compilation failed:', compilationError);
        
        if (retryCount < maxRetries) {
          this.log('🔧 [PreCompileRetry] Starting Claude retry to fix compilation error...');
          
          // Build error-fixing prompt
          const errorMessage = compilationError instanceof Error ? compilationError.message : 'Unknown compilation error';
          const errorPhase = errorMessage.toLowerCase().includes('css') ? 'CSS' : 'JavaScript';
          
          const fixPrompt = `COMPILATION ERROR DETECTED - PLEASE FIX:

Error: ${errorMessage}
Phase: ${errorPhase} compilation

The prototype you just created has a compilation error that prevents it from running. Please fix this specific compilation issue and regenerate the component.

Focus on:
- Fixing syntax errors
- Correcting import statements
- Ensuring all required dependencies are properly used
- Making sure TypeScript types are correct

Keep the original design and functionality intact - only fix the compilation issue.

Original request was: ${originalPrompt}`;

          // Use the same system prompt structure but with error fixing focus
          const errorFixingSystemPrompt = originalSystemPrompt.replace(
            `Create a React prototype for: "${originalPrompt}"`,
            `Fix the compilation error in this React prototype: "${originalPrompt}"`
          ) + `\n\nIMPORTANT: You are fixing a compilation error. The files are already in the workspace. Edit them to fix the specific error above.`;

          try {
            // Start new Claude process to fix the error
            ws.send(JSON.stringify({ 
              type: 'compilation_fixing', 
              message: `Applying automatic ${errorPhase.toLowerCase()} fix...` 
            }));
            
            // Execute Claude SDK with consistent streaming
            const result = await this.executeClaudeWithStreaming(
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
                operationId: `${operationId || 'unknown'}-fix-${retryCount}`
              }
            );
            
            // Log the fix attempt result
            this.log(`🔧 [PreCompileRetry] Claude fix attempt result: ${result.success ? 'success' : 'failed'}`);
            
            // Collect updated files after Claude's fix
            allFiles = await this.collectAllFiles(tempDir);
            ws.send(JSON.stringify({ 
              type: 'compilation_retry', 
              message: `Fix applied, verifying compilation...` 
            }));
            
          } catch (claudeFixError) {
            this.log('❌ [PreCompileRetry] Claude fix attempt failed:', claudeFixError);
            ws.send(JSON.stringify({ type: 'output', message: `❌ Auto-fix attempt failed: ${claudeFixError instanceof Error ? claudeFixError.message : 'Unknown error'}` }));
          }
          
          retryCount++;
        } else {
          // Max retries exceeded
          this.log('❌ [PreCompileRetry] Max retries exceeded, compilation failed permanently');
          throw compilationError;
        }
      }
    }
    
    throw new Error('Unexpected end of preCompileWithRetry');
  }

  /**
   * Bundle all prototype files into a single JavaScript module using esbuild
   */
  private async bundleJavaScript(files: Record<string, string>, ws?: WebSocket): Promise<string> {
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
  private async compileTailwindCSS(files: Record<string, string>, ws?: WebSocket): Promise<string> {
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

  // NOTE: SSE methods removed - prototype creation/modification now handled via WebSocket
  // See runCreateWS() and runModifyWS() methods below

  private async savePrototype(id: string, title: string, code: string, description?: string, files?: Record<string, string>, compiled?: {js: string, css: string}): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.savePrototype(id, title, code, description, files, compiled);
  }

  private async getPrototype(id: string): Promise<any> {
    // This will be implemented when we create the SimpleDatabase class
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.getPrototype(id);
  }

  private async addPrototypeVersion(prototypeId: string, prompt: string, files: Record<string, string>, compiled?: {js: string, css: string}): Promise<string> {
    const { SimpleDatabase } = await import('./simple-database');
    const db = new SimpleDatabase(); // Will use DB_PATH env var if set
    return await db.addPrototypeVersion(prototypeId, prompt, files, compiled);
  }

  // WebSocket versions for NetSkope bypass
  async runCreateWS(idea: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<string> {
    this.log('🔌 [WS] WebSocket create started');

    const id = randomUUID();
    const runId = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    const startTime = Date.now();
    const rawMessages: SDKMessage[] = [];
    let finalResponse = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    const provider = 'anthropic';
    let success = false;
    let errorMessage = '';
    let errorType = '';
    let compilationStartTime: number | null = null;

    // Initialize message tracking for this operation
    this.initializeOperationMessageState(runId);

    const systemPrompt = `Create a React prototype for: "${idea}"

ROLE: You are an expert UX designer from a world-class product company (think Linear, Figma, Stripe, or Airbnb) who also happens to be an exceptional prototype developer. You have deep expertise in:
- User experience design and product thinking
- Understanding user needs and designing elegant solutions
- Creating intuitive, delightful interfaces that users love
- Modern design systems and interaction patterns
- Writing clean, interactive prototype code that brings designs to life

APPROACH: Think like a designer first, then implement like an expert developer. Consider the user journey, information architecture, and interaction design before diving into code. Your prototypes should demonstrate thoughtful UX decisions and showcase best-in-class interaction patterns.

PRAGMATIC FOCUS: While maintaining design excellence, be strategic about scope. Focus on getting the core user needs right rather than adding every possible feature. Build something that works well and feels great to use, but don't over-engineer. Prioritize the 20% of features that deliver 80% of the value.

When using tools like TodoWrite, structure your todos like a designer would - focusing on user experience outcomes, design phases, and iterative improvements rather than just technical tasks.

CONTEXT: You are creating a rich, interactive React prototype that will be displayed in a WebContainer. Focus on building a comprehensive, engaging user experience that demonstrates excellent design thinking.

AVAILABLE RESOURCES:
- All shadcn/ui components (Button, Card, Input, Select, Badge, Textarea, Dialog, Popover, Tabs, etc.)
- Tailwind CSS for styling
- TypeScript support
- Pre-installed packages: framer-motion, react-hook-form, zod, date-fns, recharts, etc.

COMPONENT USAGE GUIDELINES:
- For toast notifications: Use "sonner" (import { toast } from "sonner"), NOT the deprecated "toaster" component
- For form validation: Use react-hook-form with zod
- For animations: Use framer-motion
- For date handling: Use date-fns
- For icons: Use only VALID lucide-react icons (Home, User, Settings, Search, Plus, X, ChevronDown, ChevronRight, Check, Star, Heart, Edit, Trash, Download, Upload, Mail, Phone, Calendar, Clock, etc.)
- NEVER use non-existent icons like "Surprise" - always use standard lucide icon names

ARCHITECTURE REQUIREMENTS:
- Create the main component in App.tsx
- Build reusable subcomponents for complex functionality
- Use TypeScript with proper typing throughout
- Implement state management with React hooks
- Add form validation where appropriate (react-hook-form + zod)

FILE ORGANIZATION:
- Main component: App.tsx (required)
- Additional components: components/ComponentName.tsx
- Utility functions: utils/utilityName.ts  
- Custom hooks: hooks/useHookName.ts
- Types/interfaces: types/interfaces.ts
- Constants: constants/index.ts

IMPORT PATTERNS:
- From App.tsx: import Component from "./components/ComponentName"
- Between components: import utils from "../utils/utilityName"
- Use relative imports, not absolute @/ paths

EXAMPLES:
✅ Correct: Create "components/UserCard.tsx" for a user card component
✅ Correct: Create "utils/formatDate.ts" for date utilities  
❌ Wrong: Create "src/components/UserCard.tsx" (src/ is auto-added)
❌ Wrong: Create "UserCard.tsx" in root (should be in components/)

DESIGN & INTERACTION REQUIREMENTS:
- Use modern design patterns (Linear/Figma/Airbnb aesthetic)
- Professional, clean SaaS interface with proper backgrounds and contrast
- Smooth animations and transitions (framer-motion)
- Interactive elements with proper hover/focus states
- Responsive design that works across screen sizes
- Rich data visualization where relevant (recharts)

STYLING REQUIREMENTS:
- Always use proper background colors: bg-background for main areas, bg-card for components
- Ensure components have solid backgrounds, not transparent (use bg-white, bg-card, etc.)
- Use shadcn/ui component variants properly (e.g., Button variant="default" not transparent)
- Apply proper text colors: text-foreground, text-muted-foreground
- Wrap main content in containers with bg-background or bg-white
- Use proper spacing with Tailwind classes (p-4, p-6, etc.)
- Ensure cards and modals have solid backgrounds with proper shadows

CONTENT & FUNCTIONALITY:
- Include realistic, comprehensive mock data
- Build working forms with validation
- Add interactive features like filtering, sorting, search
- Create multiple views/modes where applicable
- Implement loading states and user feedback
- Add contextual actions and micro-interactions

IMPORTANT CONSTRAINTS:
- Only edit/create files - do not run servers or bash commands
- Use only available packages, do not install new ones
- Focus on component code only, not development infrastructure

Create a comprehensive, feature-rich prototype that demonstrates the full potential of "${idea}" with multiple subcomponents and rich interactions.`;

    try {
      this.log('🚀 Starting Claude SDK for create (WebSocket):', {
        idea,
        tempDir,
        runId,
        prompt: `Create React component for: "${idea}"`
      });

      const abortController = new AbortController();
      
      // Set up timeout
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (create WS) - aborting');
        errorMessage = 'Process timeout after 30 seconds';
        errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: errorMessage }));
      }, 30000);

      try {
        // Execute Claude SDK with streaming
        const result = await this.executeClaudeWithStreaming(
          systemPrompt,
          {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          },
          ws,
          {
            abortController,
            timeout,
            rawMessages,
            logPrefix: 'CreateWS',
            operationId: runId
          }
        );

        // Update variables from streaming result
        success = result.success;
        inputTokens = result.inputTokens;
        outputTokens = result.outputTokens;
        model = result.model;
        sessionId = result.sessionId;
        finalResponse = result.finalResponse;
        if (!success) {
          errorMessage = result.errorMessage || 'Unknown error';
          errorType = result.errorType || 'unknown';
        }

        this.log('✅ Claude SDK completed (create WS)');
        
        if (success) {
          // Collect all generated files
          const allFiles = await this.collectAllFiles(tempDir);
          
          // Get main component code (App.tsx is required)
          let mainCode = '';
          if (allFiles['App.tsx']) {
            mainCode = allFiles['App.tsx'];
          } else {
            const tsxFile = Object.keys(allFiles).find(f => f.endsWith('.tsx'));
            mainCode = tsxFile ? allFiles[tsxFile] : '';
          }
          
          // Pre-compile JavaScript and CSS with error recovery
          this.log('🔄 [WS] Starting pre-compilation with error recovery...');
          compilationStartTime = Date.now();
          const compiled = await this.preCompileWithRetry(allFiles, tempDir, idea, ws, systemPrompt, abortController, rawMessages, runId);
          const compilationDuration = Date.now() - compilationStartTime;
          
          // Save to database with all files and compiled assets
          const versionId = await this.savePrototype(id, idea, mainCode, undefined, allFiles, compiled);
          
          ws.send(JSON.stringify({ type: 'complete', id }));
          
          // Log successful run to database
          await this.logRunData({
            runId,
            prototypeId: id,
            versionId: versionId,
            prompt: idea,
            requestType: 'create',
            systemPrompt,
            rawMessages,
            finalResponse,
            generatedCode: mainCode,
            success: true,
            inputTokens,
            outputTokens,
            totalCost: this.calculateCost(model, inputTokens, outputTokens),
            userId,
            sessionId,
            provider,
            model,
            duration: Date.now() - startTime,
            compilationDuration,
            generatedFilesCount: Object.keys(allFiles).length,
            generatedFilesPaths: Object.keys(allFiles),
            compiledJsSize: compiled.js.length,
            compiledCssSize: compiled.css.length
          });
        } else {
          // For failed Claude SDK execution, we should still throw to maintain expected behavior
          if (errorType === 'timeout' || errorType === 'api_error') {
            // Log failed run to database before throwing
            await this.logRunData({
              runId,
              prototypeId: null,
              versionId: null,
              prompt: idea,
              requestType: 'create',
              systemPrompt,
              rawMessages,
              finalResponse: '',
              generatedCode: '',
              success: false,
              inputTokens,
              outputTokens,
              totalCost: this.calculateCost(model, inputTokens, outputTokens),
              userId,
              sessionId,
              provider,
              model,
              duration: Date.now() - startTime,
              errorMessage,
              errorType
            });
            throw new Error(errorMessage);
          }
          
          // Log failed run to database
          await this.logRunData({
            runId,
            prototypeId: null,
            versionId: null,
            prompt: idea,
            requestType: 'create',
            systemPrompt,
            rawMessages,
            finalResponse: '',
            generatedCode: '',
            success: false,
            inputTokens,
            outputTokens,
            totalCost: this.calculateCost(model, inputTokens, outputTokens),
            userId,
            sessionId,
            provider,
            model,
            duration: Date.now() - startTime,
            errorMessage,
            errorType
          });
        }
        
        // Cleanup
        await fs.rm(tempDir, { recursive: true, force: true });
        this.cleanupOperationMessageState(runId);
        this.cleanupOperationMessageState(runId);
        
        return id;
      } catch (error: any) {
        clearTimeout(timeout);
        
        // Determine error type based on error characteristics
        let errorMessage: string = error.message;
        let errorType: string;
        
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (create WS)');
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else if (error.message?.includes('Build failed') || error.message?.includes('Pre-compilation failed')) {
          this.log('❌ [PreCompile] Pre-compilation failed:', error);
          errorType = 'compilation';
        } else {
          this.log('❌ Claude SDK error (create WS):', error);
          errorType = 'api_error';
        }

        // Single logging point for all errors
        await this.logRunData({
          runId,
          prototypeId: null,
          versionId: null,
          prompt: idea,
          requestType: 'create',
          systemPrompt,
          rawMessages,
          finalResponse: '',
          generatedCode: '',
          success: false,
          inputTokens,
          outputTokens,
          totalCost: this.calculateCost(model, inputTokens, outputTokens),
          userId,
          sessionId,
          provider,
          model,
          duration: Date.now() - startTime,
          errorMessage,
          errorType
        });

        ws.send(JSON.stringify({ type: 'error', message: error.message }));
        await fs.rm(tempDir, { recursive: true, force: true });
        this.cleanupOperationMessageState(runId);
        this.cleanupOperationMessageState(runId);
        throw error;
      }
    } catch (error: any) {
      // Final catch for outer try block
      this.log('❌ Unexpected error in runCreateWS:', error);
      ws.send(JSON.stringify({ type: 'error', message: error.message || 'Unexpected error' }));
      await fs.rm(tempDir, { recursive: true, force: true });
      this.cleanupOperationMessageState(runId);
      throw error;
    }
  }

  /**
   * Retry prototype creation/modification with error context for intelligent fixes
   */
  async runRetryWithError(prototypeId: string, errorContext: any, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<void> {
    this.log('🔌 [WS] WebSocket retry with error context started');
    
    // Build a smart prompt that includes the error details
    let errorPrompt = `The user's prototype encountered an issue that needs to be fixed.\n\n`;
    
    // Add user-friendly message
    if (errorContext.userMessage) {
      errorPrompt += `Issue: ${errorContext.userMessage}\n\n`;
    }
    
    // Add technical details for Claude to understand the problem
    if (errorContext.technicalDetails) {
      errorPrompt += `Technical Details:\n`;
      errorPrompt += `- Error: ${errorContext.technicalDetails.message}\n`;
      
      if (errorContext.technicalDetails.file) {
        errorPrompt += `- File: ${errorContext.technicalDetails.file}\n`;
      }
      if (errorContext.technicalDetails.line) {
        errorPrompt += `- Line: ${errorContext.technicalDetails.line}\n`;
      }
      if (errorContext.technicalDetails.column) {
        errorPrompt += `- Column: ${errorContext.technicalDetails.column}\n`;
      }
      if (errorContext.technicalDetails.text) {
        errorPrompt += `- Error text: ${errorContext.technicalDetails.text}\n`;
      }
      errorPrompt += `\n`;
    }
    
    // Add specific instructions for fixing
    errorPrompt += `Please fix this specific issue and regenerate the component. Scan for any other issues that may cause runtime errors as well. `;
    errorPrompt += `Focus on resolving the errors without changing the user's intended design or functionality. `;
    errorPrompt += `Make minimal changes necessary to fix the error.`;
    
    // Use the existing modify method with the error-aware prompt
    await this.runModifyWS(prototypeId, errorPrompt, ws, userId, sessionId);
  }

  async runModifyWS(prototypeId: string, prompt: string, ws: WebSocket, userId?: string | null, sessionId?: string | null): Promise<void> {
    this.log('🔌 [WS] WebSocket modify started');

    const id = randomUUID();
    const runId = randomUUID();
    const tempDir = path.join(this.tempRoot, id);
    await fs.mkdir(tempDir, { recursive: true });

    const startTime = Date.now();
    const rawMessages: SDKMessage[] = [];
    let finalResponse = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let model = '';
    const provider = 'anthropic';
    let success = false;
    let errorMessage = '';
    let errorType = '';
    let versionId: string | null = null;
    let parentVersionId: string | null = null;
    let compilationStartTime: number | null = null;

    // Initialize message tracking for this operation
    this.initializeOperationMessageState(runId);

    const systemPrompt = `MODIFICATION REQUEST: ${prompt}

ROLE: You are an expert UX designer from a world-class product company (think Linear, Figma, Stripe, or Airbnb) who also happens to be an exceptional prototype developer. You have deep expertise in:
- User experience design and product thinking
- Understanding user needs and designing elegant solutions
- Creating intuitive, delightful interfaces that users love
- Modern design systems and interaction patterns
- Writing clean, interactive prototype code that brings designs to life

APPROACH: Think like a designer first, then implement like an expert developer. Consider the user journey, information architecture, and interaction design before making changes. Your modifications should demonstrate thoughtful UX decisions and showcase best-in-class interaction patterns.

PRAGMATIC FOCUS: While maintaining design excellence, be strategic about scope. Focus on addressing the core request effectively rather than adding every possible enhancement. Make smart improvements that have the biggest impact on user experience without over-complicating the prototype.

When using tools like TodoWrite, structure your todos like a designer would - focusing on user experience outcomes, design phases, and iterative improvements rather than just technical tasks.

CONTEXT: You are enhancing a React prototype to be more rich and interactive. Feel free to add new subcomponents and features that improve the overall user experience.

AVAILABLE RESOURCES:
- All shadcn/ui components (Button, Card, Input, Select, Badge, Textarea, Dialog, Popover, Tabs, etc.)
- Tailwind CSS configured
- TypeScript support
- Existing packages: framer-motion, react-hook-form, zod, date-fns, recharts, etc.

COMPONENT USAGE GUIDELINES:
- For toast notifications: Use "sonner" (import { toast } from "sonner"), NOT the deprecated "toaster" component
- For form validation: Use react-hook-form with zod
- For animations: Use framer-motion
- For date handling: Use date-fns
- For icons: Use only VALID lucide-react icons (Home, User, Settings, Search, Plus, X, ChevronDown, ChevronRight, Check, Star, Heart, Edit, Trash, Download, Upload, Mail, Phone, Calendar, Clock, etc.)
- NEVER use non-existent icons like "Surprise" - always use standard lucide icon names

YOUR TASK:
${prompt}

ENHANCEMENT GUIDELINES:
- Add new subcomponents if they improve the user experience
- Enhance interactivity with animations and state management
- Improve the visual design and user interface
- Add comprehensive functionality beyond the basic request
- Maintain the current design aesthetic while elevating it
- Use TypeScript properly throughout
- Consider adding forms, data visualization, or interactive features
- Only edit files - do not run commands or start servers

STYLING REQUIREMENTS:
- Always use proper background colors: bg-background for main areas, bg-card for components
- Ensure components have solid backgrounds, not transparent (use bg-white, bg-card, etc.)
- Use shadcn/ui component variants properly (e.g., Button variant="default" not transparent)
- Apply proper text colors: text-foreground, text-muted-foreground
- Wrap main content in containers with bg-background or bg-white
- Use proper spacing with Tailwind classes (p-4, p-6, etc.)
- Ensure cards and modals have solid backgrounds with proper shadows

FILE ORGANIZATION:
When creating new files, follow this structure:
- components/NewComponentName.tsx
- utils/newUtility.ts
- hooks/useNewHook.ts
- types/newTypes.ts
- constants/newConstants.ts

IMPORT PATTERNS:
- Always use relative imports from the component's location
- From App.tsx: import Component from "./components/ComponentName"
- Between components: import utils from "../utils/utilityName"

The main component is App.tsx, but feel free to create supporting components to build a rich, engaging experience.`;

    try {
      // Get existing prototype from database
      const prototype = await this.getPrototype(prototypeId);
      if (!prototype) {
        ws.send(JSON.stringify({ type: 'error', message: 'Prototype not found' }));
        return;
      }

      // Get parent version ID for tracking modifications
      parentVersionId = prototype.current_version_id || null;

      // Restore full workspace context
      if (prototype.files) {
        for (const [filePath, content] of Object.entries(prototype.files)) {
          const fullPath = path.join(tempDir, filePath);
          const dirPath = path.dirname(fullPath);
          
          await fs.mkdir(dirPath, { recursive: true });
          await fs.writeFile(fullPath, content as string);
        }
      } else {
        const { SimpleDatabase } = await import('./simple-database');
        const db = new SimpleDatabase(); // Will use DB_PATH env var if set
        const mainComponent = db.getMainComponent(prototype.files || {});
        
        const currentPath = path.join(tempDir, 'App.tsx');
        await fs.writeFile(currentPath, mainComponent || '// No component code found');
      }

      this.log('🔄 Starting Claude SDK for modify (WebSocket):', {
        prototypeId,
        prompt,
        tempDir
      });

      const abortController = new AbortController();
      
      const timeout = setTimeout(() => {
        this.log('⏰ Claude SDK timeout (modify WS) - aborting');
        errorMessage = 'Process timeout after 30 seconds';
        errorType = 'timeout';
        abortController.abort();
        ws.send(JSON.stringify({ type: 'error', message: errorMessage }));
      }, 30000);

      try {
        // Execute Claude SDK with streaming
        const result = await this.executeClaudeWithStreaming(
          systemPrompt,
          {
            cwd: tempDir,
            permissionMode: 'acceptEdits',
            allowedTools: ['Edit', 'Write', 'Read'],
            model: "sonnet"
          },
          ws,
          {
            abortController,
            timeout,
            rawMessages,
            logPrefix: 'ModifyWS',
            operationId: runId
          }
        );

        // Update variables from streaming result
        success = result.success;
        inputTokens = result.inputTokens;
        outputTokens = result.outputTokens;
        model = result.model;
        sessionId = result.sessionId;
        finalResponse = result.finalResponse;
        if (!success) {
          errorMessage = result.errorMessage || 'Unknown error';
          errorType = result.errorType || 'unknown';
        }

        this.log('✅ Claude SDK completed (modify WS)');
        
        if (success) {
          const allFiles = await this.collectAllFiles(tempDir);
          
          // Pre-compile JavaScript and CSS with error recovery
          this.log('🔄 [WS] Starting pre-compilation with error recovery for modified prototype...');
          compilationStartTime = Date.now();
          const compiled = await this.preCompileWithRetry(allFiles, tempDir, prompt, ws, systemPrompt, abortController, rawMessages, runId);
          const compilationDuration = Date.now() - compilationStartTime;
          
          versionId = await this.addPrototypeVersion(prototypeId, prompt, allFiles, compiled);
          
          ws.send(JSON.stringify({ type: 'complete', id: prototypeId }));
          
          // Log successful run to database
          await this.logRunData({
            runId,
            prototypeId,
            versionId,
            parentVersionId,
            prompt,
            requestType: 'modify',
            systemPrompt,
            rawMessages,
            finalResponse,
            generatedCode: allFiles['App.tsx'] || '',
            success: true,
            inputTokens,
            outputTokens,
            totalCost: this.calculateCost(model, inputTokens, outputTokens),
            userId,
            sessionId,
            provider,
            model,
            duration: Date.now() - startTime,
            compilationDuration,
            generatedFilesCount: Object.keys(allFiles).length,
            generatedFilesPaths: Object.keys(allFiles),
            compiledJsSize: compiled.js.length,
            compiledCssSize: compiled.css.length
          });
        } else {
          // Log failed run to database
          await this.logRunData({
            runId,
            prototypeId,
            versionId: null,
            parentVersionId,
            prompt,
            requestType: 'modify',
            systemPrompt,
            rawMessages,
            finalResponse: '',
            generatedCode: '',
            success: false,
            inputTokens,
            outputTokens,
            totalCost: this.calculateCost(model, inputTokens, outputTokens),
            userId,
            sessionId,
            provider,
            model,
            duration: Date.now() - startTime,
            errorMessage,
            errorType
          });
        }
        
        await fs.rm(tempDir, { recursive: true, force: true });
        this.cleanupOperationMessageState(runId);
        this.cleanupOperationMessageState(runId);
        return;
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          this.log('❌ Claude SDK aborted (modify WS)');
          errorMessage = 'Process aborted by timeout';
          errorType = 'timeout';
        } else {
          this.log('❌ Claude SDK error (modify WS):', error);
          errorMessage = error.message;
          errorType = 'api_error';
          ws.send(JSON.stringify({ type: 'error', message: error.message }));
        }

        // Log failed run to database
        await this.logRunData({
          runId,
          prototypeId,
          versionId: null,
          parentVersionId,
          prompt,
          requestType: 'modify',
          systemPrompt,
          rawMessages,
          finalResponse: '',
          generatedCode: '',
          success: false,
          inputTokens,
          outputTokens,
          totalCost: this.calculateCost(model, inputTokens, outputTokens),
          userId,
          sessionId,
          provider,
          model,
          duration: Date.now() - startTime,
          errorMessage,
          errorType
        });

        await fs.rm(tempDir, { recursive: true, force: true });
        this.cleanupOperationMessageState(runId);
      }
    } catch (error: any) {
      // Final catch for any other errors
      await this.logRunData({
        runId,
        prototypeId,
        versionId: null,
        parentVersionId,
        prompt,
        requestType: 'modify',
        systemPrompt,
        rawMessages,
        finalResponse: '',
        generatedCode: '',
        success: false,
        inputTokens,
        outputTokens,
        totalCost: this.calculateCost(model, inputTokens, outputTokens),
        userId,
        sessionId,
        provider,
        model,
        duration: Date.now() - startTime,
        errorMessage: error.message,
        errorType: 'unexpected_error'
      });

      ws.send(JSON.stringify({ type: 'error', message: error.message }));
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}