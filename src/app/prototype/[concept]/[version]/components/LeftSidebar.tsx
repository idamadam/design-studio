'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ReactNode } from 'react';

interface LeftSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  isFullscreen: boolean;
}

export default function LeftSidebar({ isOpen, onToggle, children, isFullscreen }: LeftSidebarProps) {
  if (isFullscreen) return null;

  return (
    <>
      {/* Sidebar */}
      <div 
        className={`
          fixed left-0 top-14 bottom-0 bg-white border-r border-neutral-200 
          transition-all duration-300 ease-in-out z-20
          ${isOpen ? 'w-64' : 'w-0'}
        `}
        style={{ 
          transform: isOpen ? 'translateX(0)' : 'translateX(-100%)'
        }}
      >
        <div className="h-full overflow-hidden flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-neutral-100 bg-neutral-50 flex items-center justify-between">
            <h3 className="font-medium text-neutral-900">States</h3>
            <button
              onClick={onToggle}
              className="p-1 hover:bg-neutral-200 rounded transition-colors"
              aria-label="Close sidebar"
            >
              <ChevronLeft className="h-4 w-4 text-neutral-600" />
            </button>
          </div>
          
          {/* Content */}
          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </div>
      </div>

      {/* Toggle Button (when collapsed) */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="
            fixed left-4 top-20 z-30 p-2 bg-white border border-neutral-200 
            rounded-md shadow-sm hover:shadow-md transition-all duration-200
            hover:bg-neutral-50
          "
          aria-label="Open states sidebar"
        >
          <ChevronRight className="h-4 w-4 text-neutral-600" />
        </button>
      )}
    </>
  );
}