import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function GET() {
  try {
    // Get the path to the UI components directory
    const uiComponentsPath = path.resolve(process.cwd(), 'src/components/ui');
    
    // Read all .tsx files from the ui components directory
    const files = await fs.readdir(uiComponentsPath);
    const tsxFiles = files.filter(file => file.endsWith('.tsx'));
    
    const components: Record<string, { file: { contents: string } }> = {};
    
    // Read each component file and add it to the components object
    for (const fileName of tsxFiles) {
      const filePath = path.join(uiComponentsPath, fileName);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      
      // Transform the content for WebContainer use
      const transformedContent = transformComponentForWebContainer(fileContent);
      
      components[fileName] = {
        file: {
          contents: transformedContent
        }
      };
    }
    
    console.log(`[UI Components API] Serving ${tsxFiles.length} components:`, tsxFiles);
    
    return NextResponse.json({
      components,
      count: tsxFiles.length,
      files: tsxFiles
    });
    
  } catch (error) {
    console.error('[UI Components API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to load UI components' },
      { status: 500 }
    );
  }
}

function transformComponentForWebContainer(content: string): string {
  // Transform imports to work in WebContainer environment
  return content
    .replace(/^"use client";?\s*\n/gm, '') // Remove "use client" directives
    .replace(/from\s+["']@\/lib\/utils["']/g, 'from "@/lib/utils"') // Ensure proper import path
    .replace(/from\s+["']@\/components\/ui\/([^"']+)["']/g, 'from "@/components/ui/$1"'); // Fix any internal component imports
}