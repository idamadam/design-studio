"use client";

import { Suspense, useState } from "react";
import Toolbar from "@/components/Toolbar";
import DesignNotesComponent from "./components/DesignNotes";
import { DesignNotes } from "@/lib/notes";
import DynamicPrototype from "./components/DynamicPrototype";
import PrototypeFrame from "./components/PrototypeFrame";
import { Prototype, Iteration } from "@/lib/prototypes";
import { useViewportPersistence } from "@/hooks/useViewportPersistence";
import IterationHeader from "./components/IterationHeader";
import IterationFeedback from "./components/IterationFeedback";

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
  currentIndex: _currentIndex, // eslint-disable-line @typescript-eslint/no-unused-vars 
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
      <div className="min-h-screen bg-neutral-50">
        <Toolbar 
          onViewportChange={setViewport} 
          currentViewport="desktop"
          onFullscreenToggle={handleFullscreenToggle}
          isFullscreen={isFullscreen}
        />
        <div className="space-y-6">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <Toolbar 
        onViewportChange={setViewport} 
        currentViewport={viewport}
        onFullscreenToggle={handleFullscreenToggle}
        isFullscreen={isFullscreen}
      />
      {/* Fixed Header - Independent of prototype layout */}
      <div className={`bg-white border-b border-neutral-200 px-6 py-4 ${isFullscreen ? 'hidden' : ''}`} style={{ 
        position: 'fixed', 
        top: '3.5rem', 
        left: '20rem', 
        right: isFullscreen ? '0' : '20rem',
        zIndex: 10
      }}>
        <IterationHeader 
          prototype={prototype}
          iteration={iteration}
          allIterations={allIterations}
          conceptId={conceptId}
          version={version}
        />
      </div>

      {/* Prototype Content */}
      <div className={`pl-24 ${isFullscreen ? 'pr-0 pt-6' : 'pr-24 pt-20'}`}>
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
              <DynamicPrototype conceptId={conceptId} version={version} viewport={viewport} />
            </PrototypeFrame>
          </Suspense>
        </div>
      </div>

      {/* Left Panel - Design Notes - Fixed to viewport */}
      <div className="w-80 border-r border-neutral-200 bg-white fixed left-0 top-14 bottom-0 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <DesignNotesComponent 
            notes={designNotes} 
            version={version}
            iteration={{
              title: iteration.title,
              description: iteration.description,
              createdAt: iteration.createdAt,
              notes: iteration.notes
            }}
          />
        </div>
      </div>

      {/* Right Sidebar - Chat with Claude */}
      {!isFullscreen && (
        <div className="w-80 border-l border-neutral-200 bg-white fixed right-0 top-14 bottom-0 overflow-hidden flex flex-col">
          <IterationFeedback 
            conceptId={conceptId}
            version={version}
            viewport={viewport}
            onIterationComplete={(suggestions) => {
              console.log('Iteration completed with suggestions:', suggestions);
            }}
          />
        </div>
      )}
    </div>
  );
}