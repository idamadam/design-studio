"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import PrototypeLayout from "@/components/PrototypeLayout";
import { Prototype, Iteration } from "@/lib/types";
import { useViewportPersistence } from "@/hooks/useViewportPersistence";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronRight, ArrowLeft, Calendar, GitBranch, Eye } from "lucide-react";
import DynamicPrototype from "../components/DynamicPrototype";
import PrototypeFrame from "../components/PrototypeFrame";

interface ComparePageClientProps {
  prototype: Prototype;
  allIterations: Iteration[];
  conceptId: string;
}

export default function ComparePageClient({ 
  prototype, 
  allIterations, 
  conceptId 
}: ComparePageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { viewport, setViewport, isInitialized } = useViewportPersistence();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const c1 = searchParams.get('c1') || searchParams.get('v1'); // Support both for compatibility
  const c2 = searchParams.get('c2') || searchParams.get('v2'); // Support both for compatibility

  // Default to comparing the two most recent checkpoints
  const checkpoint1 = c1 || allIterations[1]?.version || allIterations[0]?.version;
  const checkpoint2 = c2 || allIterations[0]?.version;
  
  const iteration1 = allIterations.find(i => i.version === checkpoint1);
  const iteration2 = allIterations.find(i => i.version === checkpoint2);

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleExitFullscreen = () => {
    setIsFullscreen(false);
  };

  const updateCheckpoint = (param: 'c1' | 'c2', checkpoint: string) => {
    const newSearchParams = new URLSearchParams(searchParams.toString());
    newSearchParams.set(param, checkpoint);
    router.push(`/prototype/${conceptId}/compare?${newSearchParams.toString()}`);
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

  // Check if we have enough iterations
  if (allIterations.length < 2) {
    return (
      <PrototypeLayout 
        onViewportChange={setViewport} 
        currentViewport={viewport}
        onFullscreenToggle={handleFullscreenToggle}
        isFullscreen={isFullscreen}
      >
        <div className="max-w-4xl mx-auto space-y-8 pt-6">
          {/* Navigation */}
          <nav className="flex items-center space-x-2 text-sm text-neutral-600">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
              {prototype.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-neutral-900 font-medium">Compare</span>
          </nav>

          <div className="text-center py-12">
            <GitBranch className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-neutral-900 mb-4">
              Need More Checkpoints
            </h2>
            <p className="text-neutral-600 mb-6">
              You need at least 2 checkpoints to compare. This concept currently has {allIterations.length} checkpoint{allIterations.length !== 1 ? 's' : ''}.
            </p>
            <div className="space-y-3">
              <Button asChild>
                <Link href={`/prototype/${conceptId}`}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Current
                </Link>
              </Button>
              <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 max-w-md mx-auto">
                <p className="text-sm text-neutral-600">
                  💡 Provide feedback to create a new checkpoint: Use the chat interface to request changes
                </p>
              </div>
            </div>
          </div>
        </div>
      </PrototypeLayout>
    );
  }

  if (!iteration1 || !iteration2) {
    return (
      <PrototypeLayout 
        onViewportChange={setViewport} 
        currentViewport={viewport}
        onFullscreenToggle={handleFullscreenToggle}
        isFullscreen={isFullscreen}
      >
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <h2 className="text-xl font-bold text-neutral-900 mb-2">Invalid Comparison</h2>
            <p className="text-neutral-600">One or both selected checkpoints could not be found.</p>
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
      {/* Fixed Header - Similar to IterationHeader */}
      <div className={`bg-white border-b border-neutral-200 px-6 py-4 ${isFullscreen ? 'hidden' : ''}`} style={{ 
        position: 'fixed', 
        top: '3.5rem', 
        left: '20rem', 
        right: isFullscreen ? '0' : '20rem',
        zIndex: 10
      }}>
        <div className="flex items-center justify-between">
          {/* Navigation */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-2 text-sm text-neutral-600">
              <Link href="/" className="hover:text-neutral-900 transition-colors">
                Home
              </Link>
              <ChevronRight className="h-4 w-4" />
              <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
                {prototype.title}
              </Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-neutral-900 font-medium">Compare</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/prototype/${conceptId}/iterations`}>
                <Eye className="h-4 w-4 mr-2" />
                All Checkpoints
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/prototype/${conceptId}`}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Latest
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Compare Content */}
      <div className={`pl-24 ${isFullscreen ? 'pr-0 pt-6' : 'pr-24 pt-20'}`}>
        {/* Checkpoint Selectors */}
        <div className="flex items-center justify-center space-x-4 mb-6">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-neutral-600">Compare:</span>
            <Select value={checkpoint1} onValueChange={(value) => updateCheckpoint('c1', value)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Checkpoint 1" />
              </SelectTrigger>
              <SelectContent>
                {allIterations.map((iteration) => (
                  <SelectItem key={iteration.version} value={iteration.version}>
                    <div className="flex items-center justify-between w-full">
                      <span>{iteration.version}</span>
                      <span className="text-xs text-neutral-500 ml-2">{iteration.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <span className="text-neutral-400 font-medium">vs</span>
          <div className="flex items-center space-x-2">
            <Select value={checkpoint2} onValueChange={(value) => updateCheckpoint('c2', value)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Checkpoint 2" />
              </SelectTrigger>
              <SelectContent>
                {allIterations.map((iteration) => (
                  <SelectItem key={iteration.version} value={iteration.version}>
                    <div className="flex items-center justify-between w-full">
                      <span>{iteration.version}</span>
                      <span className="text-xs text-neutral-500 ml-2">{iteration.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Side-by-side Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Checkpoint 1 */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center space-x-2 text-lg">
                  <GitBranch className="h-4 w-4" />
                  <span>Checkpoint {iteration1.version}: {iteration1.title}</span>
                </CardTitle>
                <CardDescription>{iteration1.description}</CardDescription>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center text-xs text-neutral-500">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(iteration1.createdAt).toLocaleDateString()}
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/prototype/${conceptId}/${iteration1.version}`}>
                      <Eye className="h-3 w-3 mr-1" />
                      View Full
                    </Link>
                  </Button>
                </div>
              </CardHeader>
            </Card>
            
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
                  isFullscreen={false}
                  onFullscreenChange={() => {}}
                  onExitFullscreen={() => {}}
                  compareMode={true}
                >
                  <DynamicPrototype conceptId={conceptId} version={iteration1.version} viewport={viewport} />
                </PrototypeFrame>
              </Suspense>
            </div>
          </div>

          {/* Checkpoint 2 */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center space-x-2 text-lg">
                  <GitBranch className="h-4 w-4" />
                  <span>Checkpoint {iteration2.version}: {iteration2.title}</span>
                </CardTitle>
                <CardDescription>{iteration2.description}</CardDescription>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center text-xs text-neutral-500">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(iteration2.createdAt).toLocaleDateString()}
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/prototype/${conceptId}/${iteration2.version}`}>
                      <Eye className="h-3 w-3 mr-1" />
                      View Full
                    </Link>
                  </Button>
                </div>
              </CardHeader>
            </Card>
            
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
                  isFullscreen={false}
                  onFullscreenChange={() => {}}
                  onExitFullscreen={() => {}}
                  compareMode={true}
                >
                  <DynamicPrototype conceptId={conceptId} version={iteration2.version} viewport={viewport} />
                </PrototypeFrame>
              </Suspense>
            </div>
          </div>
        </div>

        {/* Help Text */}
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 mt-6">
          <p className="text-sm text-neutral-600 text-center">
            💡 Comparing checkpoints {iteration1.version} and {iteration2.version} side-by-side. Use viewport controls to test responsiveness.
          </p>
        </div>
      </div>

      {/* Left Panel - Empty for now, maintains layout consistency */}
      <div className="w-80 border-r border-neutral-200 bg-neutral-50 fixed left-0 top-14 bottom-0 overflow-hidden flex flex-col">
        <div className="p-6 text-center">
          <GitBranch className="h-8 w-8 text-neutral-400 mx-auto mb-3" />
          <h3 className="font-medium text-neutral-700 mb-2">Compare Mode</h3>
          <p className="text-sm text-neutral-500">
            Checkpoint {iteration1.version} vs {iteration2.version}
          </p>
        </div>
      </div>

      {/* Right Panel - Empty for now, maintains layout consistency */}
      {!isFullscreen && (
        <div className="w-80 border-l border-neutral-200 bg-neutral-50 fixed right-0 top-14 bottom-0 overflow-hidden flex flex-col">
          <div className="p-6 text-center">
            <div className="space-y-3">
              <Button asChild variant="outline" className="w-full">
                <Link href={`/prototype/${conceptId}/${iteration1.version}`}>
                  View Checkpoint {iteration1.version}
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href={`/prototype/${conceptId}/${iteration2.version}`}>
                  View Checkpoint {iteration2.version}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </PrototypeLayout>
  );
}