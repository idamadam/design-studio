"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, GitBranch, Check } from "lucide-react";
import { Iteration } from "../../../../../../lib/prototypes";

interface VersionSelectorProps {
  conceptId: string;
  currentVersion: string;
  iterations: Iteration[];
  currentIndex: number;
}

export default function VersionSelector({ 
  conceptId, 
  currentVersion, 
  iterations, 
  currentIndex 
}: VersionSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 min-w-[120px] justify-between"
      >
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4" />
          <span className="font-medium">{currentVersion}</span>
          {currentIndex === 0 && (
            <Badge variant="secondary" className="text-xs px-1.5 py-0.5">
              Latest
            </Badge>
          )}
        </div>
        <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </Button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-10" 
            onClick={() => setIsOpen(false)}
          />
          
          {/* Dropdown */}
          <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-lg shadow-lg border border-neutral-200 z-20 max-h-80 overflow-y-auto">
            <div className="p-2">
              <div className="text-xs text-neutral-500 px-3 py-2 font-medium">
                All Versions ({iterations.length})
              </div>
              
              {iterations.map((iteration, index) => (
                <Link
                  key={iteration.version}
                  href={`/prototype/${conceptId}/${iteration.version}`}
                  onClick={() => setIsOpen(false)}
                  className={`block rounded-md transition-colors ${
                    iteration.version === currentVersion 
                      ? 'bg-blue-50 text-blue-700' 
                      : 'hover:bg-neutral-50 text-neutral-700'
                  }`}
                >
                  <div className="px-3 py-2.5">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{iteration.version}</span>
                        {index === 0 && (
                          <Badge variant="secondary" className="text-xs px-1.5 py-0.5">
                            Latest
                          </Badge>
                        )}
                        {iteration.version === currentVersion && (
                          <Check className="h-4 w-4 text-blue-600" />
                        )}
                      </div>
                      <span className="text-xs text-neutral-500">
                        {new Date(iteration.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-neutral-900 mb-1">
                      {iteration.title}
                    </div>
                    <div className="text-xs text-neutral-500 line-clamp-2">
                      {iteration.description}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}