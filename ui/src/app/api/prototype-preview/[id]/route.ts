import { NextResponse } from 'next/server';
import { apiClient } from '@/lib/simple-api-client';
import { transform } from '@swc/core';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const prototype = await apiClient.getPrototype(id);
    
    if (!prototype) {
      return new NextResponse('Prototype not found', { status: 404 });
    }

    // Handle multi-file prototypes by parsing files_json
    const additionalFiles = prototype.files_json ? JSON.parse(prototype.files_json) : {};
    
    // Combine all files into a single compilation unit
    let allCode = prototype.component_code;
    
    // Add only code files (no fragile export parsing needed)
    if (Object.keys(additionalFiles).length > 0) {
      for (const [filePath, fileContent] of Object.entries(additionalFiles)) {
        // Only include actual code files, skip documentation
        if (filePath.endsWith('.tsx') || filePath.endsWith('.ts') || filePath.endsWith('.jsx') || filePath.endsWith('.js')) {
          allCode += `\n\n// Component file: ${filePath}\n${fileContent}`;
        }
      }
    }
    
    // Extract the main component name from the export default statement
    const exportMatch = allCode.match(/export\s+default\s+(?:function\s+)?(\w+)/);
    const mainComponentName = exportMatch ? exportMatch[1] : 'App';
    
    // Prepare the code for compilation with SWC
    const codeWithImports = `
import React from 'react';
import ReactDOM from 'react-dom/client';
${allCode}

// Render the main component
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(React.createElement(${mainComponentName}));
`;

    try {
      // Compile with SWC for browser execution
      const result = await transform(codeWithImports, {
        jsc: {
          target: 'es2020',
          parser: {
            syntax: 'typescript',
            tsx: true,
            decorators: false,
            dynamicImport: false, // Disable for browser compatibility
          },
          transform: {
            react: {
              runtime: 'classic', // Use classic JSX transform
              pragma: 'React.createElement',
              pragmaFrag: 'React.Fragment',
            },
          },
          externalHelpers: false,
        },
        module: {
          type: 'commonjs', // Use CommonJS instead of ES6 modules
        },
        minify: false, // Keep readable for debugging
        sourceMaps: false,
      });

      // Wrap CommonJS output for browser execution
      const compiledJS = `
// Wrap compiled code in IIFE for browser execution
(function() {
  // Make require work in browser by mapping to global objects
  function require(module) {
    if (module === 'react') return window.React;
    if (module === 'react-dom/client') return window.ReactDOM;
    if (module === 'react/jsx-runtime') {
      return {
        jsx: window.React.createElement,
        jsxs: window.React.createElement,
        Fragment: window.React.Fragment
      };
    }
    
    // shadcn/ui components
    if (module === '@/components/ui/button') {
      return {
        Button: function Button({ className = '', variant = 'default', size = 'default', children, ...props }) {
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
          const classes = [baseClasses, variants[variant] || variants.default, sizes[size] || sizes.default, className].filter(Boolean).join(' ');
          return React.createElement('button', { className: classes, ...props }, children);
        }
      };
    }
    
    if (module === '@/components/ui/input') {
      return {
        Input: function Input({ className = '', ...props }) {
          const classes = 'flex h-9 w-full rounded-md border border-gray-300 bg-white px-3 py-1 text-sm transition-colors placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ' + className;
          return React.createElement('input', { className: classes, ...props });
        }
      };
    }
    
    if (module === '@/components/ui/label') {
      return {
        Label: function Label({ className = '', children, ...props }) {
          const classes = 'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ' + className;
          return React.createElement('label', { className: classes, ...props }, children);
        }
      };
    }
    
    if (module === '@/components/ui/card') {
      return {
        Card: function Card({ className = '', children, ...props }) {
          return React.createElement('div', { className: 'rounded-lg border bg-white shadow-sm ' + className, ...props }, children);
        },
        CardHeader: function CardHeader({ className = '', children, ...props }) {
          return React.createElement('div', { className: 'flex flex-col space-y-1.5 p-6 ' + className, ...props }, children);
        },
        CardTitle: function CardTitle({ className = '', children, ...props }) {
          return React.createElement('h3', { className: 'font-semibold leading-none tracking-tight ' + className, ...props }, children);
        },
        CardDescription: function CardDescription({ className = '', children, ...props }) {
          return React.createElement('p', { className: 'text-sm text-gray-600 ' + className, ...props }, children);
        },
        CardContent: function CardContent({ className = '', children, ...props }) {
          return React.createElement('div', { className: 'p-6 pt-0 ' + className, ...props }, children);
        },
        CardFooter: function CardFooter({ className = '', children, ...props }) {
          return React.createElement('div', { className: 'flex items-center p-6 pt-0 ' + className, ...props }, children);
        }
      };
    }
    
    if (module === '@/components/ui/select') {
      return {
        Select: function Select({ value, onValueChange, children, ...props }) {
          const [isOpen, setIsOpen] = React.useState(false);
          const [selectedValue, setSelectedValue] = React.useState(value || '');
          
          React.useEffect(() => {
            if (value !== undefined) {
              setSelectedValue(value);
            }
          }, [value]);
          
          const handleValueChange = (newValue) => {
            setSelectedValue(newValue);
            setIsOpen(false);
            if (onValueChange) {
              onValueChange(newValue);
            }
          };
          
          return React.createElement('div', { 
            className: 'relative', 
            ...props 
          }, React.Children.map(children, child => 
            React.cloneElement(child, { 
              isOpen, 
              setIsOpen, 
              selectedValue, 
              onValueChange: handleValueChange 
            })
          ));
        },
        SelectTrigger: function SelectTrigger({ className = '', children, isOpen, setIsOpen, selectedValue, ...props }) {
          const classes = 'flex h-9 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ' + className;
          return React.createElement('button', { 
            className: classes,
            onClick: () => setIsOpen && setIsOpen(!isOpen),
            type: 'button',
            ...props 
          }, 
            React.Children.map(children, child => 
              React.cloneElement(child, { selectedValue })
            ),
            React.createElement('svg', {
              className: 'h-4 w-4 opacity-50 transition-transform ' + (isOpen ? 'rotate-180' : ''),
              fill: 'none',
              stroke: 'currentColor',
              viewBox: '0 0 24 24'
            }, React.createElement('path', {
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              strokeWidth: 2,
              d: 'M19 9l-7 7-7-7'
            }))
          );
        },
        SelectValue: function SelectValue({ placeholder, selectedValue, ...props }) {
          return React.createElement('span', { 
            className: selectedValue ? 'text-gray-900' : 'text-gray-500',
            ...props 
          }, selectedValue || placeholder);
        },
        SelectContent: function SelectContent({ children, isOpen, onValueChange, ...props }) {
          if (!isOpen) return null;
          return React.createElement('div', { 
            className: 'absolute top-full left-0 z-50 min-w-full rounded-md border bg-white shadow-lg mt-1 max-h-60 overflow-auto',
            ...props 
          }, React.Children.map(children, child => 
            React.cloneElement(child, { onValueChange })
          ));
        },
        SelectItem: function SelectItem({ value, children, onValueChange, ...props }) {
          return React.createElement('div', { 
            className: 'px-3 py-2 text-sm hover:bg-gray-100 cursor-pointer transition-colors',
            onClick: () => onValueChange && onValueChange(value),
            'data-value': value,
            ...props 
          }, children);
        }
      };
    }
    
    if (module === '@/components/ui/checkbox') {
      return {
        Checkbox: function Checkbox({ className = '', ...props }) {
          return React.createElement('input', { type: 'checkbox', className: 'h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 ' + className, ...props });
        }
      };
    }
    
    if (module === '@/components/ui/scroll-area') {
      return {
        ScrollArea: function ScrollArea({ className = '', children, ...props }) {
          return React.createElement('div', { 
            className: 'relative overflow-auto ' + className, 
            style: { maxHeight: '400px', ...props.style },
            ...props 
          }, children);
        }
      };
    }
    
    if (module === '@/components/ui/textarea') {
      return {
        Textarea: function Textarea({ className = '', ...props }) {
          const classes = 'flex min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ' + className;
          return React.createElement('textarea', { className: classes, ...props });
        }
      };
    }
    
    if (module === '@/components/ui/progress') {
      return {
        Progress: function Progress({ value = 0, className = '', ...props }) {
          const classes = 'relative h-2 w-full overflow-hidden rounded-full bg-gray-200 ' + className;
          return React.createElement('div', { className: classes, ...props }, 
            React.createElement('div', { 
              className: 'h-full bg-blue-600 transition-all duration-500 ease-out',
              style: { width: Math.min(100, Math.max(0, value)) + '%' }
            })
          );
        }
      };
    }
    
    if (module === '@/components/ui/badge') {
      return {
        Badge: function Badge({ variant = 'default', className = '', children, ...props }) {
          const baseClasses = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2';
          const variants = {
            default: 'bg-gray-900 text-white hover:bg-gray-800',
            secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200',
            destructive: 'bg-red-600 text-white hover:bg-red-700',
            outline: 'text-gray-900 border border-gray-300 bg-white hover:bg-gray-50'
          };
          const classes = [baseClasses, variants[variant] || variants.default, className].filter(Boolean).join(' ');
          return React.createElement('span', { className: classes, ...props }, children);
        }
      };
    }
    
    if (module === '@/lib/utils') {
      return {
        cn: function cn(...inputs) {
          return inputs.filter(Boolean).join(' ');
        }
      };
    }
    
    // Handle lucide-react imports
    if (module === 'lucide-react') {
      // Return an object with all icon components
      const icons = {};
      if (window.LucideIconsData && window.createLucideIcon) {
        // Convert icon names from kebab-case to PascalCase
        Object.keys(window.LucideIconsData).forEach(iconName => {
          const pascalCase = iconName.split('-').map(part => 
            part.charAt(0).toUpperCase() + part.slice(1)
          ).join('');
          icons[pascalCase] = window.createLucideIcon(iconName, window.LucideIconsData[iconName]);
        });
      }
      return icons;
    }
    
    // Handle relative imports for custom components (./components/*)
    if (module.startsWith('./components/')) {
      const componentName = module.replace('./components/', '');
      
      // First check the component registry (populated by runtime discovery)
      if (window.ComponentRegistry && window.ComponentRegistry[componentName]) {
        console.log('Found component in registry:', componentName);
        return { [componentName]: window.ComponentRegistry[componentName] };
      }
      
      // Fallback: check if the component was defined as a global
      if (typeof window[componentName] !== 'undefined') {
        console.log('Found component as global:', componentName);
        return { [componentName]: window[componentName] };
      }
      
      // Try to find exported components in the current execution context
      try {
        if (typeof eval(componentName) !== 'undefined') {
          console.log('Found component via eval:', componentName);
          return { [componentName]: eval(componentName) };
        }
      } catch (e) {
        // Ignore eval errors
      }
      
      // If not found, return an empty component that shows the issue
      console.warn('Custom component not found:', componentName);
      return { 
        [componentName]: function MissingComponent() {
          return React.createElement('div', { 
            style: { 
              padding: '10px', 
              border: '2px dashed #ff6b6b', 
              margin: '5px',
              backgroundColor: '#ffe0e0',
              borderRadius: '4px',
              fontFamily: 'monospace',
              fontSize: '12px',
              color: '#d63447'
            } 
          }, 'Missing component: ' + componentName);
        }
      };
    }
    
    // Handle other common modules
    if (module.startsWith('@/')) {
      console.warn('Module not implemented:', module);
      return {}; // Return empty object instead of throwing
    }
    
    throw new Error('Module not found: ' + module);
  }
  
  var exports = {};
  var module = { exports: exports };
  
  ${result.code}
})();
`;

      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Prototype Preview</title>
  
  <!-- Load React first -->
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  
  <!-- Load generated lucide icons bundle -->
  <script src="/lucide-icons-bundle.js"></script>
  
  <!-- Complete Tailwind CSS replacement -->
  <style>
    /* Reset and base styles */
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      margin: 0; 
      padding: 20px; 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
      line-height: 1.5;
      color: #1f2937;
    }
    #root { min-height: 100vh; }
    
    /* Layout utilities */
    .flex { display: flex; }
    .inline-flex { display: inline-flex; }
    .grid { display: grid; }
    .block { display: block; }
    .hidden { display: none; }
    .items-center { align-items: center; }
    .items-start { align-items: flex-start; }
    .justify-center { justify-content: center; }
    .justify-between { justify-content: space-between; }
    .flex-col { flex-direction: column; }
    .flex-1 { flex: 1 1 0%; }
    .w-full { width: 100%; }
    .w-4 { width: 1rem; }
    .w-5 { width: 1.25rem; }
    .h-full { height: 100%; }
    .h-4 { height: 1rem; }
    .h-5 { height: 1.25rem; }
    .h-8 { height: 2rem; }
    .h-9 { height: 2.25rem; }
    .h-10 { height: 2.5rem; }
    .min-h-\\[100vh\\] { min-height: 100vh; }
    .min-h-\\[400px\\] { min-height: 400px; }
    .min-h-\\[600px\\] { min-height: 600px; }
    .max-w-md { max-width: 28rem; }
    .max-w-2xl { max-width: 42rem; }
    .max-w-xl { max-width: 36rem; }
    
    /* Spacing */
    .gap-1\\.5 { gap: 0.375rem; }
    .gap-2 { gap: 0.5rem; }
    .gap-3 { gap: 0.75rem; }
    .gap-4 { gap: 1rem; }
    .gap-6 { gap: 1.5rem; }
    .space-y-1\\.5 > * + * { margin-top: 0.375rem; }
    .space-y-2 > * + * { margin-top: 0.5rem; }
    .space-y-4 > * + * { margin-top: 1rem; }
    .space-y-6 > * + * { margin-top: 1.5rem; }
    .space-x-2 > * + * { margin-left: 0.5rem; }
    .p-4 { padding: 1rem; }
    .p-6 { padding: 1.5rem; }
    .p-8 { padding: 2rem; }
    .px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
    .px-4 { padding-left: 1rem; padding-right: 1rem; }
    .px-6 { padding-left: 1.5rem; padding-right: 1.5rem; }
    .py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
    .py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
    .py-2\\.5 { padding-top: 0.625rem; padding-bottom: 0.625rem; }
    .pt-0 { padding-top: 0; }
    .mb-2 { margin-bottom: 0.5rem; }
    .mb-4 { margin-bottom: 1rem; }
    .mb-6 { margin-bottom: 1.5rem; }
    .mb-8 { margin-bottom: 2rem; }
    .mx-auto { margin-left: auto; margin-right: auto; }
    
    /* Typography */
    .text-xs { font-size: 0.75rem; }
    .text-sm { font-size: 0.875rem; }
    .text-base { font-size: 1rem; }
    .text-lg { font-size: 1.125rem; }
    .text-xl { font-size: 1.25rem; }
    .text-2xl { font-size: 1.5rem; }
    .text-3xl { font-size: 1.875rem; }
    .text-4xl { font-size: 2.25rem; }
    .text-5xl { font-size: 3rem; }
    .font-light { font-weight: 300; }
    .font-medium { font-weight: 500; }
    .font-semibold { font-weight: 600; }
    .font-bold { font-weight: 700; }
    .leading-none { line-height: 1; }
    .leading-tight { line-height: 1.25; }
    .leading-relaxed { line-height: 1.625; }
    .tracking-tight { letter-spacing: -0.025em; }
    .text-center { text-align: center; }
    
    /* Colors */
    .text-white { color: rgb(255 255 255); }
    .text-gray-400 { color: rgb(156 163 175); }
    .text-gray-500 { color: rgb(107 114 128); }
    .text-gray-600 { color: rgb(75 85 99); }
    .text-gray-700 { color: rgb(55 65 81); }
    .text-gray-900 { color: rgb(17 24 39); }
    .text-slate-600 { color: rgb(71 85 105); }
    .text-slate-700 { color: rgb(51 65 85); }
    .text-slate-800 { color: rgb(30 41 59); }
    .text-slate-900 { color: rgb(15 23 42); }
    .text-blue-600 { color: rgb(37 99 235); }
    .text-blue-900 { color: rgb(30 58 138); }
    .text-violet-900 { color: rgb(76 29 149); }
    .text-red-600 { color: rgb(220 38 38); }
    
    /* Backgrounds */
    .bg-white { background-color: rgb(255 255 255); }
    .bg-gray-50 { background-color: rgb(249 250 251); }
    .bg-gray-100 { background-color: rgb(243 244 246); }
    .bg-gray-200 { background-color: rgb(229 231 235); }
    .bg-blue-50 { background-color: rgb(239 246 255); }
    .bg-blue-600 { background-color: rgb(37 99 235); }
    .bg-blue-700 { background-color: rgb(29 78 216); }
    .bg-red-50 { background-color: rgb(254 242 242); }
    .bg-red-600 { background-color: rgb(220 38 38); }
    .bg-red-700 { background-color: rgb(185 28 28); }
    .bg-slate-50 { background-color: rgb(248 250 252); }
    .bg-violet-100\\/20 { background-color: rgb(196 181 253 / 0.2); }
    .bg-gradient-to-r { background-image: linear-gradient(to right, var(--tw-gradient-stops)); }
    .bg-gradient-to-br { background-image: linear-gradient(to bottom right, var(--tw-gradient-stops)); }
    .from-slate-50 { --tw-gradient-from: rgb(248 250 252); --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to, rgb(248 250 252 / 0)); }
    .from-blue-600 { --tw-gradient-from: rgb(37 99 235); --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to, rgb(37 99 235 / 0)); }
    .to-blue-50\\/30 { --tw-gradient-to: rgb(239 246 255 / 0.3); }
    .to-violet-600 { --tw-gradient-to: rgb(124 58 237); }
    
    /* Borders */
    .border { border-width: 1px; }
    .border-gray-200 { border-color: rgb(229 231 235); }
    .border-gray-300 { border-color: rgb(209 213 219); }
    .border-blue-200 { border-color: rgb(191 219 254); }
    .border-slate-200 { border-color: rgb(226 232 240); }
    .rounded { border-radius: 0.25rem; }
    .rounded-md { border-radius: 0.375rem; }
    .rounded-lg { border-radius: 0.5rem; }
    .rounded-xl { border-radius: 0.75rem; }
    .rounded-full { border-radius: 9999px; }
    
    /* Shadows */
    .shadow-sm { box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05); }
    .shadow-md { box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1); }
    .shadow-lg { box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1); }
    .shadow-xl { box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1); }
    
    /* Transitions */
    .transition-all { transition-property: all; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
    .transition-colors { transition-property: color, background-color, border-color, text-decoration-color, fill, stroke; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
    .transition-opacity { transition-property: opacity; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
    .duration-300 { transition-duration: 300ms; }
    .duration-700 { transition-duration: 700ms; }
    .ease-out { transition-timing-function: cubic-bezier(0, 0, 0.2, 1); }
    
    /* Hover states */
    .hover\\:bg-blue-700:hover { background-color: rgb(29 78 216); }
    .hover\\:bg-gray-50:hover { background-color: rgb(249 250 251); }
    .hover\\:bg-gray-100:hover { background-color: rgb(243 244 246); }
    .hover\\:bg-gray-200:hover { background-color: rgb(229 231 235); }
    .hover\\:shadow-md:hover { box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1); }
    .hover\\:shadow-xl:hover { box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1); }
    
    /* Focus states */
    .focus\\:outline-none:focus { outline: 2px solid transparent; outline-offset: 2px; }
    .focus\\:ring-1:focus { --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color); --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color); box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000); }
    .focus\\:ring-blue-500:focus { --tw-ring-color: rgb(59 130 246); }
    .focus-visible\\:outline-none:focus-visible { outline: 2px solid transparent; outline-offset: 2px; }
    .focus-visible\\:ring-1:focus-visible { --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color); --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color); box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000); }
    
    /* Animation */
    .animate-spin { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    
    /* Disabled states */
    .disabled\\:pointer-events-none:disabled { pointer-events: none; }
    .disabled\\:cursor-not-allowed:disabled { cursor: not-allowed; }
    .disabled\\:opacity-50:disabled { opacity: 0.5; }
    
    /* Placeholder */
    .placeholder\\:text-gray-500::placeholder { color: rgb(107 114 128); }
    .placeholder\\:text-slate-500::placeholder { color: rgb(100 116 139); }
    
    /* Whitespace */
    .whitespace-nowrap { white-space: nowrap; }
    
    /* Overflow */
    .overflow-hidden { overflow: hidden; }
    
    /* Position */
    .relative { position: relative; }
    .absolute { position: absolute; }
    .inset-0 { top: 0; right: 0; bottom: 0; left: 0; }
    
    /* Z-index */
    .z-10 { z-index: 10; }
    
    /* Pointer events */
    .pointer-events-none { pointer-events: none; }
    
    /* Backdrop */
    .backdrop-blur-sm { backdrop-filter: blur(4px); }
    
    /* Grid */
    .grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
    
    /* Aspect ratio for md and larger screens */
    @media (min-width: 768px) {
      .md\\:text-4xl { font-size: 2.25rem; }
      .md\\:text-5xl { font-size: 3rem; }
    }
  </style>
  
</head>
<body>
  <div id="root">
    <div style="display: flex; align-items: center; justify-content: center; min-height: 400px;">
      <div>Loading...</div>
    </div>
  </div>
  
  <script>
    // Track script loading state
    let scriptsLoaded = {
      react: false,
      reactDOM: false,
      lucideIcons: false
    };
    
    // Check if all scripts are loaded and execute
    function checkAndExecute() {
      if (scriptsLoaded.react && scriptsLoaded.reactDOM && scriptsLoaded.lucideIcons) {
        executePrototype();
      }
    }
    
    // Set up script loading event handlers
    function setupScriptHandlers() {
      // Find all our dependency scripts
      const scripts = document.querySelectorAll('script[src]');
      
      scripts.forEach(script => {
        const src = script.getAttribute('src');
        
        if (src.includes('react.production.min.js')) {
          script.onload = () => {
            console.log('React loaded');
            scriptsLoaded.react = true;
            checkAndExecute();
          };
        } else if (src.includes('react-dom.production.min.js')) {
          script.onload = () => {
            console.log('ReactDOM loaded');
            scriptsLoaded.reactDOM = true;
            checkAndExecute();
          };
        } else if (src.includes('lucide-icons-bundle')) {
          script.onload = () => {
            console.log('Lucide icons loaded');
            scriptsLoaded.lucideIcons = true;
            checkAndExecute();
          };
        }
      });
      
      // Fallback: if scripts are already loaded (cached), check immediately
      setTimeout(() => {
        if (window.React && !scriptsLoaded.react) {
          scriptsLoaded.react = true;
        }
        if (window.ReactDOM && !scriptsLoaded.reactDOM) {
          scriptsLoaded.reactDOM = true;
        }
        if (window.LucideIconsData && !scriptsLoaded.lucideIcons) {
          scriptsLoaded.lucideIcons = true;
        }
        checkAndExecute();
      }, 100);
    }
    
    function executePrototype() {
      try {
        // Final safety check
        if (!window.React || !window.ReactDOM || !window.LucideIconsData) {
          console.error('Dependencies not properly loaded:', {
            React: !!window.React,
            ReactDOM: !!window.ReactDOM,
            LucideIcons: !!window.LucideIconsData
          });
          document.getElementById('root').innerHTML = '<div style="padding: 20px; color: red; font-family: monospace;"><h3>Loading Error</h3><pre>Dependencies not properly loaded</pre></div>';
          return;
        }
        
        // Icons are now available through the require function
        console.log('Lucide icons available:', Object.keys(window.LucideIconsData).length);
        
        console.log('All dependencies loaded, executing prototype...');
        
        // Initialize component registry for runtime discovery
        window.ComponentRegistry = {};
        
        // Execute compiled prototype code
        ${compiledJS}
        
        // Runtime component discovery - find React components automatically
        setTimeout(() => {
          console.log('Starting runtime component discovery...');
          const discoveredComponents = [];
          
          // Scan global scope for potential React components
          Object.getOwnPropertyNames(window).forEach(key => {
            try {
              const value = window[key];
              // Check if it's a function that starts with uppercase (React component convention)
              if (typeof value === 'function' && 
                  key.length > 0 && 
                  key[0] === key[0].toUpperCase() &&
                  key !== 'Object' && key !== 'Array' && key !== 'Function' && // Exclude built-ins
                  key !== 'React' && key !== 'ReactDOM' && key !== 'LucideReact' && // Exclude libraries
                  !key.startsWith('HTML') && !key.startsWith('SVG')) { // Exclude DOM constructors
                
                // Try to create a React element to verify it's a component
                try {
                  React.createElement(value);
                  window.ComponentRegistry[key] = value;
                  discoveredComponents.push(key);
                  console.log('Discovered component:', key);
                } catch (e) {
                  // Not a valid React component, skip
                }
              }
            } catch (e) {
              // Skip inaccessible properties
            }
          });
          
          console.log('Runtime component discovery complete. Found:', discoveredComponents);
        }, 50); // Small delay to ensure all code has executed
        
      } catch (error) {
        console.error('Error executing prototype:', error);
        document.getElementById('root').innerHTML = '<div style="padding: 20px; color: red; font-family: monospace;"><h3>Execution Error</h3><pre>' + error.message + '</pre></div>';
      }
    }
    
    // Initialize script loading handlers
    setupScriptHandlers();
  </script>
</body>
</html>`;

      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html',
          'Cross-Origin-Resource-Policy': 'cross-origin',
          'Cross-Origin-Embedder-Policy': 'unsafe-none',
          'X-Frame-Options': 'SAMEORIGIN',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      });

    } catch (transformError) {
      throw transformError;
    }

  } catch (error) {
    console.error('Error generating prototype preview:', error);
    
    const errorHtml = `
<!DOCTYPE html>
<html>
<head><title>Compilation Error</title></head>
<body style="padding: 20px; font-family: monospace;">
  <h2>Compilation Error</h2>
  <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; overflow: auto;">
${error instanceof Error ? error.message : 'Unknown error'}
  </pre>
</body>
</html>`;

    return new NextResponse(errorHtml, { 
      status: 500,
      headers: { 'Content-Type': 'text/html' }
    });
  }
}