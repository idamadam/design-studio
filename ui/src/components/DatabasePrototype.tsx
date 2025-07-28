'use client';

import React, { useState, useEffect } from 'react';
import { apiClient, PrototypeData } from '@/lib/simple-api-client';
import { ViewportSize } from '@/components/ViewportControls';
import { SandpackProvider, SandpackPreview } from '@codesandbox/sandpack-react';

interface DatabasePrototypeProps {
  prototypeId: string;
  viewport?: ViewportSize;
}

export default function DatabasePrototype({ prototypeId, viewport }: DatabasePrototypeProps) {
  const [prototype, setPrototype] = useState<PrototypeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadPrototype() {
      try {
        setLoading(true);
        setError(null);
        const data = await apiClient.getPrototype(prototypeId);
        setPrototype(data);
      } catch (err) {
        console.error('Failed to load prototype:', err);
        setError(err instanceof Error ? err.message : 'Failed to load prototype');
      } finally {
        setLoading(false);
      }
    }

    loadPrototype();
  }, [prototypeId]);

  if (!prototype) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-neutral-900 mb-4">
          Prototype Not Found
        </h2>
        <p className="text-neutral-600">
          No prototype found with this ID
        </p>
      </div>
    );
  }

  // Create files object for Sandpack with shadcn components
  const files: Record<string, { code: string }> = {
    // Utils file
    '/lib/utils.js': {
      code: `import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}`
    },
    // Button component
    '/components/ui/button.js': {
      code: `import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-blue-600 text-white hover:bg-blue-700",
        destructive: "bg-red-600 text-white hover:bg-red-700",
        outline: "border border-gray-300 bg-white hover:bg-gray-50",
        secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200",
        ghost: "hover:bg-gray-100",
        link: "text-blue-600 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3",
        lg: "h-10 px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button";
  return React.createElement(Comp, {
    className: cn(buttonVariants({ variant, size, className })),
    ...props
  });
}`
    },
    // Input component
    '/components/ui/input.js': {
      code: `import * as React from "react";
import { cn } from "../../lib/utils";

export function Input({ className, type, ...props }) {
  return React.createElement("input", {
    type: type,
    className: cn(
      "flex h-9 w-full rounded-md border border-gray-300 bg-white px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50",
      className
    ),
    ...props
  });
}`
    },
    // Label component
    '/components/ui/label.js': {
      code: `import * as React from "react";
import { cn } from "../../lib/utils";

export function Label({ className, ...props }) {
  return React.createElement("label", {
    className: cn("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70", className),
    ...props
  });
}`
    },
    // Card components
    '/components/ui/card.js': {
      code: `import * as React from "react";
import { cn } from "../../lib/utils";

export function Card({ className, ...props }) {
  return React.createElement("div", {
    className: cn("rounded-lg border bg-white text-gray-950 shadow-sm", className),
    ...props
  });
}

export function CardHeader({ className, ...props }) {
  return React.createElement("div", {
    className: cn("flex flex-col space-y-1.5 p-6", className),
    ...props
  });
}

export function CardTitle({ className, ...props }) {
  return React.createElement("h3", {
    className: cn("text-2xl font-semibold leading-none tracking-tight", className),
    ...props
  });
}

export function CardDescription({ className, ...props }) {
  return React.createElement("p", {
    className: cn("text-sm text-gray-500", className),
    ...props
  });
}

export function CardContent({ className, ...props }) {
  return React.createElement("div", {
    className: cn("p-6 pt-0", className),
    ...props
  });
}`
    },
    // Proper Select components using Radix
    '/components/ui/select.js': {
      code: `import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "../../lib/utils";

export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  React.createElement(SelectPrimitive.Trigger, {
    ref,
    className: cn(
      "flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className
    ),
    ...props
  }, children, React.createElement(SelectPrimitive.Icon, { asChild: true }, React.createElement(ChevronDown, { className: "h-4 w-4 opacity-50" })))
));

export const SelectContent = React.forwardRef(({ className, children, position = "popper", ...props }, ref) => (
  React.createElement(SelectPrimitive.Portal, null,
    React.createElement(SelectPrimitive.Content, {
      ref,
      className: cn(
        "relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border border-gray-200 bg-white text-gray-950 shadow-md",
        position === "popper" &&
          "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        className
      ),
      position,
      ...props
    },
      React.createElement(SelectPrimitive.Viewport, {
        className: cn("p-1", position === "popper" && "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]")
      }, children)
    )
  )
));

export const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
  React.createElement(SelectPrimitive.Item, {
    ref,
    className: cn(
      "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-gray-100 focus:text-gray-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    ),
    ...props
  },
    React.createElement("span", { className: "absolute left-2 flex h-3.5 w-3.5 items-center justify-center" },
      React.createElement(SelectPrimitive.ItemIndicator, null,
        React.createElement(Check, { className: "h-4 w-4" })
      )
    ),
    React.createElement(SelectPrimitive.ItemText, null, children)
  )
));`
    },
    // Badge component
    '/components/ui/badge.js': {
      code: `import * as React from "react";
import { cn } from "../../lib/utils";

export function Badge({ className, variant = "default", ...props }) {
  const variantClasses = {
    default: "border-transparent bg-gray-900 text-gray-50 hover:bg-gray-900/80",
    secondary: "border-transparent bg-gray-100 text-gray-900 hover:bg-gray-100/80",
    destructive: "border-transparent bg-red-500 text-gray-50 hover:bg-red-500/80",
    outline: "text-gray-950"
  };
  
  return React.createElement("div", {
    className: cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-gray-950 focus:ring-offset-2", variantClasses[variant], className),
    ...props
  });
}`
    },
    // Textarea component
    '/components/ui/textarea.js': {
      code: `import * as React from "react";
import { cn } from "../../lib/utils";

export const Textarea = React.forwardRef(({ className, ...props }, ref) => (
  React.createElement("textarea", {
    className: cn(
      "flex min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className
    ),
    ref,
    ...props
  })
));`
    }
  };

  // More conservative transformation
  const transformedCode = prototype.component_code
    .replace(/"use client";\s*\n/g, '') // Remove "use client" directive
    .replace(/import { ([^}]+) } from "@\/components\/ui\/([^"]+)";/g, 
      (_, imports, component) => `import { ${imports} } from "/components/ui/${component}";`) // Fix import paths
    .replace(/interface\s+\w+Props\s*{[^}]*}\n\n/g, '') // Only remove Props interfaces
    .replace(/interface\s+\w+Data\s*{[^}]*}\n\n/g, '') // Only remove Data interfaces
    .replace(/:\s*React\.FormEvent/g, '') // Remove specific React types
    .replace(/:\s*string\b/g, '') // Remove string types
    .replace(/:\s*boolean\b/g, '') // Remove boolean types
    .replace(/:\s*number\b/g, '') // Remove number types

  console.log('DatabasePrototype rendering for:', prototypeId);
  console.log('Files being passed to Sandpack:', Object.keys(files));
  console.log('Transformed code length:', transformedCode.length);

  // If prototype has multiple files (from files_json), use them
  if (prototype.files) {
    Object.entries(prototype.files).forEach(([filePath, content]) => {
      files[filePath] = { code: content as string };
    });
  }
  
  // Use TypeScript files directly - just fix the imports
  const minimalTransform = prototype.component_code
    .replace(/"use client";\s*\n/g, '') // Remove "use client" directive
    .replace(/import { ([^}]+) } from "@\/components\/ui\/([^"]+)";/g, 
      (_, imports, component) => `import { ${imports} } from "/components/ui/${component}";`); // Fix import paths

  // Always override App.tsx with our code (using .tsx for TypeScript)
  files['/App.tsx'] = {
    code: minimalTransform,
  };

  const dependencies = {
    'lucide-react': 'latest',
    'react': 'latest',
    'react-dom': 'latest',
    '@radix-ui/react-slot': 'latest',
    '@radix-ui/react-select': 'latest',
    '@radix-ui/react-dialog': 'latest',
    '@radix-ui/react-checkbox': 'latest',
    '@radix-ui/react-switch': 'latest',
    '@radix-ui/react-tabs': 'latest',
    '@radix-ui/react-dropdown-menu': 'latest',
    '@radix-ui/react-popover': 'latest',
    '@radix-ui/react-scroll-area': 'latest',
    'class-variance-authority': 'latest',
    'clsx': 'latest',
    'tailwind-merge': 'latest'
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-neutral-900 mb-4">
          Failed to Load Prototype
        </h2>
        <p className="text-neutral-600 mb-6">
          Could not load prototype "{prototypeId}"
        </p>
        <p className="text-sm text-red-600 bg-red-50 p-4 rounded">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[600px]">
      <SandpackProvider
        template="react-ts"
        files={files}
        customSetup={{
          dependencies: {
            ...dependencies,
            'tailwindcss': 'latest'
          },
        }}
        options={{
          visibleFiles: ['/App.tsx'],
          activeFile: '/App.tsx',
          recompileMode: 'immediate',
          autorun: true,
        }}
        key={`${prototypeId}-${Date.now()}`} // Force complete re-render
      >
        <SandpackPreview
          style={{
            height: '100%',
            minHeight: '600px',
          }}
          showNavigator={false}
          showRefreshButton={true}
        />
      </SandpackProvider>
    </div>
  );
}