"use client";

import { Suspense, useState } from "react";
import Toolbar from "@/components/Toolbar";
import DesignNotesSimple from "./components/DesignNotesSimple";
import { DesignNotes } from "@/lib/notes";
import DynamicPrototype from "./components/DynamicPrototype";
import PrototypeFrame from "./components/PrototypeFrame";
import { Prototype, Iteration } from "@/lib/types";
import { useViewportPersistence } from "@/hooks/useViewportPersistence";
import { useStatesManager } from "@/hooks/useStatesManager";
import IterationHeader from "./components/IterationHeader";
import IterationFeedback from "./components/IterationFeedback";
import LeftSidebar from "./components/LeftSidebar";
import StatesView from "./components/StatesView";
import CheckpointPanel from "./components/CheckpointPanel";

interface IterationPageClientProps {
  prototype: Prototype;
  iteration: Iteration;
  designNotes: DesignNotes | null;
  conceptId: string;
  checkpointId: string;
  isCurrentCheckpoint?: boolean;
}

export default function IterationPageClient({ 
  prototype, 
  iteration, 
  designNotes, 
  conceptId, 
  checkpointId,
  isCurrentCheckpoint = true
}: IterationPageClientProps) {
  const { viewport, setViewport, isInitialized } = useViewportPersistence();
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // States management
  const statesManager = useStatesManager(conceptId, checkpointId, iteration.states);

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleExitFullscreen = () => {
    setIsFullscreen(false);
  };

  // Show loading state until viewport and states are initialized from localStorage
  if (!isInitialized || !statesManager.isInitialized) {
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
      {/* Left Sidebar - States */}
      <LeftSidebar 
        isOpen={statesManager.isLeftSidebarOpen}
        onToggle={statesManager.toggleLeftSidebar}
        isFullscreen={isFullscreen}
      >
        <StatesView 
          states={iteration.states}
          activeState={statesManager.activeState}
          onStateChange={statesManager.setActiveState}
        />
      </LeftSidebar>

      {/* Fixed Header - Independent of prototype layout */}
      <div className={`bg-white border-b border-neutral-200 px-6 py-4 ${isFullscreen ? 'hidden' : ''}`} style={{ 
        position: 'fixed', 
        top: '3.5rem', 
        left: statesManager.isLeftSidebarOpen && !isFullscreen ? '16rem' : '0rem', 
        right: isFullscreen ? '0' : '20rem',
        zIndex: 10
      }}>
        <IterationHeader 
          prototype={prototype}
          iteration={iteration}
          conceptId={conceptId}
          isCurrentCheckpoint={isCurrentCheckpoint}
          currentCheckpointId={checkpointId}
        />
      </div>

      {/* Prototype Content */}
      <div className={`${
        isFullscreen 
          ? 'pr-0 pt-6 pl-6' 
          : `pr-24 pt-20 ${statesManager.isLeftSidebarOpen ? 'pl-72' : 'pl-6'}`
      }`}>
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
              <DynamicPrototype 
                conceptId={conceptId} 
                version={checkpointId} 
                viewport={viewport}
                activeState={statesManager.activeState}
                stateProps={statesManager.getActiveStateProps()}
              />
            </PrototypeFrame>
          </Suspense>
        </div>
      </div>


      {/* Right Sidebar - Design Notes + Checkpoints + Chat with Claude */}
      {!isFullscreen && (
        <div className="w-80 border-l border-neutral-200 bg-white fixed right-0 top-14 bottom-0 overflow-hidden flex flex-col">
          {/* Design Notes Section */}
          <div className="p-4 border-b border-neutral-100 bg-neutral-50">
            <DesignNotesSimple 
              notes={designNotes} 
              version={checkpointId}
            />
          </div>
          
          {/* Checkpoints Section */}
          <div className="p-4 border-b border-neutral-100 bg-neutral-50">
            <CheckpointPanel 
              prototypeId={conceptId}
              currentCheckpoint={checkpointId === 'current' ? undefined : `${checkpointId}.tsx`}
              onRestore={(filename) => {
                console.log('Checkpoint restored:', filename);
                // Refresh to show restored checkpoint
                window.location.reload();
              }}
            />
          </div>
          
          {/* Chat Section */}
          <div className="flex-1 overflow-hidden">
            <IterationFeedback 
              conceptId={conceptId}
              version={checkpointId}
              viewport={viewport}
              onIterationComplete={(suggestions) => {
                console.log('Feedback session completed with suggestions:', suggestions);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}