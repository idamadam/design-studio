"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { ChevronRight, Home, Palette } from "lucide-react";
import { getPrototype } from "../../lib/prototypes";
import ViewportControls, { ViewportSize } from "./ViewportControls";

interface ToolbarProps {
  onViewportChange?: (viewport: ViewportSize) => void;
  currentViewport?: ViewportSize;
}

export default function Toolbar({ onViewportChange, currentViewport }: ToolbarProps) {
  const pathname = usePathname();
  const isPrototypePage = pathname.startsWith("/prototype/");
  const isIterationPage = pathname.split("/").length === 4 && pathname.split("/")[3] !== "compare";
  
  let currentPrototype = null;
  if (isPrototypePage) {
    const prototypeId = pathname.split("/")[2];
    currentPrototype = getPrototype(prototypeId);
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="flex h-14 items-center px-4">
        <div className="flex items-center space-x-4">
          <Link href="/" className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-neutral-900 text-white">
              <Palette className="h-4 w-4" />
            </div>
            <span className="hidden font-semibold sm:inline-block">
              Design Studio
            </span>
          </Link>
          
          {isPrototypePage && currentPrototype && (
            <div className="flex items-center space-x-2 text-sm text-neutral-600">
              <ChevronRight className="h-4 w-4" />
              <span>{currentPrototype.title}</span>
              <Badge variant="secondary" className="ml-2">
                Prototype
              </Badge>
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center space-x-4">
          {isIterationPage && currentPrototype?.viewport.responsive && onViewportChange && (
            <ViewportControls onViewportChange={onViewportChange} currentViewport={currentViewport} />
          )}
          
          {isPrototypePage && (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Home
              </Link>
            </Button>
          )}
          
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 rounded-full bg-neutral-100 flex items-center justify-center">
              <span className="text-sm font-medium text-neutral-600">D</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}