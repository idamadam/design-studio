import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

/**
 * Converts TypeScript React components to JavaScript for browser execution
 */
function transformTSXToJS(tsxCode: string): string {
  let result = tsxCode;
  
  // Remove "use client" directive
  result = result.replace(/"use client";\s*\n/g, '');
  result = result.replace(/'use client';\s*\n/g, '');
  
  // Remove ALL import statements - React is already global
  result = result.replace(/import\s+.*?from\s+['"][^'"]*['"];?\s*\n?/g, '');
  
  // Remove type-only imports that might be left
  result = result.replace(/import\s+{\s*type\s+[^}]+\s*}\s+from\s+[^;]+;?\s*\n?/g, '');
  result = result.replace(/,\s*type\s+\w+/g, '');
  
  // Remove standalone interfaces and types
  result = result.replace(/^interface\s+\w+\s*{[^}]*}\s*$/gm, '');
  result = result.replace(/^type\s+\w+\s*=\s*[^;\n]+;\s*$/gm, '');
  
  // Remove all type annotations - comprehensive approach
  result = result.replace(/:\s*string\b/g, '');
  result = result.replace(/:\s*number\b/g, '');
  result = result.replace(/:\s*boolean\b/g, '');
  result = result.replace(/:\s*React\.\w+/g, '');
  
  // Remove complex type annotations like }<typeof SomePrimitive.Root>
  result = result.replace(/}\s*<\s*typeof\s+[^>]+>\s*>/g, '}>');
  result = result.replace(/}\s*<\s*typeof\s+[^>]+>/g, '}');
  result = result.replace(/>\s*<\s*typeof\s+[^>]+>/g, '>');
  
  // Handle specific React forwardRef syntax with typeof
  result = result.replace(/forwardRef\s*<[^>]*,\s*typeof\s+[^>]*>/g, 'forwardRef');
  
  // Remove generic type parameters in function declarations
  result = result.replace(/function\s+(\w+)\s*<[^>]*>\s*\(/g, 'function $1(');
  result = result.replace(/const\s+(\w+)\s*=\s*<[^>]*>\s*\(/g, 'const $1 = (');
  
  // Remove React component type annotations
  result = result.replace(/React\.ComponentProps<[^>]*>/g, 'any');
  result = result.replace(/React\.ElementRef<[^>]*>/g, 'any');
  result = result.replace(/React\.ComponentRef<[^>]*>/g, 'any');
  
  // Convert React.forwardRef types
  result = result.replace(/React\.forwardRef<[^>]*>/g, 'React.forwardRef');
  
  // Remove complex parameter type annotations
  result = result.replace(/\(\s*{\s*([^}]+)\s*}\s*:\s*[^)]+\)/g, '({ $1 })');
  
  // Remove return type annotations
  result = result.replace(/\)\s*:\s*[^{]+{/g, ') {');
  
  // Remove any remaining semicolons on their own lines
  result = result.replace(/^\s*;\s*$/gm, '');
  
  // Final cleanup - remove any remaining TypeScript syntax that might cause issues
  // Remove angle brackets with complex types that might have been missed
  result = result.replace(/<\s*typeof\s+[^>]*>/g, '');
  result = result.replace(/<\s*keyof\s+[^>]*>/g, '');
  result = result.replace(/<\s*React\.[^>]*>/g, '');
  
  // Remove any remaining type assertions
  result = result.replace(/as\s+\w+(\.\w+)*/g, '');
  result = result.replace(/as\s+typeof\s+\w+(\.\w+)*/g, '');
  
  // Clean up multiple empty lines
  result = result.replace(/\n\s*\n\s*\n/g, '\n\n');
  
  // Remove any stray semicolons or commas that might be left
  result = result.replace(/\s*;\s*\n/g, '\n');
  
  return result;
}

export async function GET() {
  try {
    const componentsDir = path.join(process.cwd(), 'src/components/ui');
    const files: Record<string, { code: string }> = {};
    
    // Add utils - make sure it's only declared once
    files['/lib/utils.js'] = {
      code: `// Utility function for combining classes
if (typeof cn === 'undefined') {
  window.cn = function cn(...inputs) {
    const clsx = (...inputs) => inputs.filter(Boolean).join(' ');
    return inputs.filter(Boolean).join(' ');
  };
}`
    };
    
    // Check if components directory exists
    if (!fs.existsSync(componentsDir)) {
      console.log('Components directory not found, using basic components');
      
      // Return basic components if directory doesn't exist
      files['/components/ui/button.js'] = {
        code: `export function Button({ className = '', variant = 'default', size = 'default', children, ...props }) {
  const baseClasses = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50';
  
  const variants = {
    default: 'bg-blue-600 text-white shadow-sm hover:bg-blue-700',
    destructive: 'bg-red-600 text-white shadow-sm hover:bg-red-700',
    outline: 'border border-gray-300 bg-white shadow-sm hover:bg-gray-50',
    secondary: 'bg-gray-100 text-gray-900 shadow-sm hover:bg-gray-200',
    ghost: 'hover:bg-gray-100',
    link: 'text-blue-600 underline-offset-4 hover:underline'
  };
  
  const sizes = {
    default: 'h-9 px-4 py-2',
    sm: 'h-8 px-3 py-1', 
    lg: 'h-10 px-6 py-2',
    icon: 'h-9 w-9'
  };
  
  const classes = [baseClasses, variants[variant], sizes[size], className].filter(Boolean).join(' ');
  
  return React.createElement('button', { className: classes, ...props }, children);
}`
      };
      
      return NextResponse.json({
        files,
        dependencies: { react: 'latest', 'react-dom': 'latest' },
        componentsCount: 1
      }, {
        headers: {
          'Cross-Origin-Resource-Policy': 'cross-origin',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        }
      });
    }
    
    // Read all component files
    const componentFiles = fs.readdirSync(componentsDir)
      .filter(file => file.endsWith('.tsx') && !file.startsWith('.'));
    
    for (const file of componentFiles) {
      try {
        const filePath = path.join(componentsDir, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        const componentName = file.replace('.tsx', '');
        
        const jsContent = transformTSXToJS(content);
        
        files[`/components/ui/${componentName}.js`] = {
          code: jsContent
        };
        
      } catch (error) {
        console.error(`Failed to process ${file}:`, error);
      }
    }
    
    return NextResponse.json({
      files,
      dependencies: {
        'react': 'latest',
        'react-dom': 'latest',
        'clsx': 'latest',
        'lucide-react': 'latest'
      },
      componentsCount: componentFiles.length
    }, {
      headers: {
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      }
    });
    
  } catch (error) {
    console.error('Failed to generate shadcn bundle:', error);
    return NextResponse.json(
      { error: 'Failed to generate component bundle' },
      { 
        status: 500,
        headers: {
          'Cross-Origin-Resource-Policy': 'cross-origin',
          'Access-Control-Allow-Origin': '*',
        }
      }
    );
  }
}