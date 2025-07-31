'use client';

import { ReactNode } from 'react';

interface ResponsiveLayoutProps {
  children: ReactNode;
  sidebar?: ReactNode;
  className?: string;
}

export function ResponsiveLayout({ children, sidebar, className = '' }: ResponsiveLayoutProps) {
  return (
    <div className={`flex h-full w-full ${className}`}>
      {/* Mobile: Show main content full width */}
      <div className="flex-1 flex flex-col md:hidden">
        {children}
      </div>
      
      {/* Desktop: Show sidebar + main content */}
      <div className="hidden md:flex w-full h-full">
        {sidebar && (
          <div className="w-80 border-r border-gray-200 bg-white flex-shrink-0">
            {sidebar}
          </div>
        )}
        <div className="flex-1 flex flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}