"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, History, RotateCcw } from "lucide-react";
import { Prototype, Iteration } from "@/lib/types";

interface IterationHeaderProps {
  prototype: Prototype;
  iteration: Iteration;
  conceptId: string;
  isCurrentCheckpoint?: boolean;
}

export default function IterationHeader({
  prototype,
  iteration,
  conceptId,
  isCurrentCheckpoint = true,
}: IterationHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      {/* Simplified Navigation with Current/History Context */}
      <div className="flex items-center space-x-2">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center space-x-2 text-sm text-neutral-600">
          <Link href="/" className="hover:text-neutral-900 transition-colors">
            Home
          </Link>
          <ChevronRight className="h-4 w-4" />
          <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
            {prototype.title}
          </Link>
          <ChevronRight className="h-4 w-4" />
          
          {/* Current/History Context */}
          <div className="flex items-center space-x-2">
            <span className="text-neutral-900 font-medium">
              {isCurrentCheckpoint ? 'Current' : 'Checkpoint'}
            </span>
            {isCurrentCheckpoint && (
              <Badge variant="default" className="text-xs">Live</Badge>
            )}
          </div>
        </div>

        {/* Iteration Title */}
        <div className="flex items-center space-x-2 ml-4">
          <span className="text-sm text-neutral-400">•</span>
          <span className="text-sm text-neutral-600">{iteration.title}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-2">
        {isCurrentCheckpoint ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/prototype/${conceptId}/history`}>
              <History className="h-4 w-4 mr-2" />
              Checkpoint History
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/prototype/${conceptId}`}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Return to Current
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}