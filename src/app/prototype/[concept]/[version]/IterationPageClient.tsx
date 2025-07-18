"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import PrototypeLayout from "@/components/PrototypeLayout";
import DesignNotesComponent from "./components/DesignNotes";
import { DesignNotes } from "@/lib/notes";
import DynamicPrototype from "./components/DynamicPrototype";
import PrototypeFrame from "./components/PrototypeFrame";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, GitBranch, Calendar, Eye } from "lucide-react";
import { Prototype, Iteration } from "@/lib/prototypes";
import { useViewportPersistence } from "@/hooks/useViewportPersistence";
import VersionSelector from "./components/VersionSelector";

interface IterationPageClientProps {
  prototype: Prototype;
  iteration: Iteration;
  currentIndex: number;
  allIterations: Iteration[];
  designNotes: DesignNotes | null;
  conceptId: string;
  version: string;
}

export default function IterationPageClient({ 
  prototype, 
  iteration, 
  currentIndex, 
  allIterations, 
  designNotes, 
  conceptId, 
  version 
}: IterationPageClientProps) {
  const { viewport, setViewport, isInitialized } = useViewportPersistence();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleExitFullscreen = () => {
    setIsFullscreen(false);
  };

  // Show loading state until viewport is initialized from localStorage
  if (!isInitialized) {
    return (
      <PrototypeLayout 
        onViewportChange={setViewport} 
        currentViewport="desktop"
        onFullscreenToggle={handleFullscreenToggle}
        isFullscreen={isFullscreen}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
          </div>
        </div>
      </PrototypeLayout>
    );
  }

  return (
    <PrototypeLayout 
      onViewportChange={setViewport} 
      currentViewport={viewport}
      onFullscreenToggle={handleFullscreenToggle}
      isFullscreen={isFullscreen}
    >
      <div className="space-y-6 pr-80">
        {/* Navigation */}
        <nav className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-neutral-600">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
              {prototype.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-neutral-900 font-medium">{version}</span>
          </div>

          {/* Version Selector */}
          <VersionSelector 
            conceptId={conceptId}
            currentVersion={version}
            iterations={allIterations}
            currentIndex={currentIndex}
          />
        </nav>

        {/* Prototype Content */}
        <div className="min-h-[60vh]">
          <Suspense fallback={
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
            </div>
          }>
            <PrototypeFrame 
              viewport={viewport}
              isResponsive={prototype.viewport.responsive}
              defaultSize={prototype.viewport.defaultSize}
              isFullscreen={isFullscreen}
              onFullscreenChange={setIsFullscreen}
              onExitFullscreen={handleExitFullscreen}
            >
              <DynamicPrototype conceptId={conceptId} version={version} />
            </PrototypeFrame>
          </Suspense>
        </div>

        {/* Iteration Info */}
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <GitBranch className="h-4 w-4 text-neutral-600" />
                <h3 className="font-semibold text-neutral-900">
                  {version}: {iteration.title}
                </h3>
                {currentIndex === 0 && (
                  <Badge variant="default" className="text-xs">Latest</Badge>
                )}
              </div>
              <p className="text-sm text-neutral-600">{iteration.description}</p>
              {iteration.notes && (
                <p className="text-xs text-neutral-500 bg-white border border-neutral-200 rounded p-2 mt-2">
                  <strong>Notes:</strong> {iteration.notes}
                </p>
              )}
              <div className="flex items-center text-xs text-neutral-500">
                <Calendar className="h-3 w-3 mr-1" />
                Created {new Date(iteration.createdAt).toLocaleDateString()}
              </div>
            </div>

            <Button variant="outline" size="sm" asChild>
              <Link href={`/prototype/${conceptId}`}>
                <Eye className="h-4 w-4 mr-2" />
                All Iterations
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Right Panel - Design Notes - Fixed to viewport */}
      <div className="w-80 border-l border-neutral-200 bg-white fixed right-0 top-14 bottom-0 overflow-hidden">
        <DesignNotesComponent notes={designNotes} version={version} />
      </div>
    </PrototypeLayout>
  );
}