"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, ChevronDown, Eye, GitBranch } from "lucide-react";
import { Prototype, Iteration } from "@/lib/prototypes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface IterationHeaderProps {
  prototype: Prototype;
  iteration: Iteration;
  allIterations: Iteration[];
  conceptId: string;
  version: string;
}

export default function IterationHeader({
  prototype,
  iteration,
  allIterations,
  conceptId,
  version,
}: IterationHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      {/* Unified Navigation with Integrated Version Selector */}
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
          
          {/* Integrated Version Selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-auto p-0 text-neutral-900 font-medium hover:text-neutral-700">
                <span>{version}</span>
                <ChevronDown className="h-3 w-3 ml-1" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              {allIterations.map((iter, index) => (
                <DropdownMenuItem key={iter.version} asChild>
                  <Link
                    href={`/prototype/${conceptId}/${iter.version}`}
                    className={`flex items-center justify-between w-full ${
                      iter.version === version ? 'bg-neutral-100' : ''
                    }`}
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{iter.version}</span>
                        {index === 0 && (
                          <Badge variant="default" className="text-xs">Latest</Badge>
                        )}
                        {iter.version === version && (
                          <Badge variant="secondary" className="text-xs">Current</Badge>
                        )}
                      </div>
                      <span className="text-xs text-neutral-500">{iter.title}</span>
                    </div>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Iteration Context */}
        <div className="flex items-center space-x-2 ml-4">
          <span className="text-sm text-neutral-400">•</span>
          <span className="text-sm text-neutral-600">{iteration.title}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-2">
        {allIterations.length >= 2 && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/prototype/${conceptId}/compare`}>
              <GitBranch className="h-4 w-4 mr-2" />
              Compare
            </Link>
          </Button>
        )}
        <Button variant="outline" size="sm" asChild>
          <Link href={`/prototype/${conceptId}/iterations`}>
            <Eye className="h-4 w-4 mr-2" />
            All Iterations
          </Link>
        </Button>
      </div>
    </div>
  );
}