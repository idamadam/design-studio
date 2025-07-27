"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ExternalLink, Calendar, GitBranch, Clock } from "lucide-react";
import { Prototype } from "@/lib/types";
import { getCheckpointCount } from "@/lib/prototypes";

interface PrototypeCardProps {
  prototype: Prototype;
}

export default function PrototypeCard({ prototype }: PrototypeCardProps) {
  const [checkpointCount, setCheckpointCount] = useState<number>(0);
  const [isLoadingCheckpoints, setIsLoadingCheckpoints] = useState(true);

  useEffect(() => {
    const loadCheckpointCount = async () => {
      try {
        setIsLoadingCheckpoints(true);
        const count = await getCheckpointCount(prototype.id);
        setCheckpointCount(count);
      } catch (error) {
        console.error(`Failed to load checkpoint count for ${prototype.id}:`, error);
        // Don't show error in UI, just default to 0
      } finally {
        setIsLoadingCheckpoints(false);
      }
    };

    loadCheckpointCount();
  }, [prototype.id]);

  return (
    <Card className="group hover:shadow-lg transition-all duration-200 border-neutral-200/60 hover:border-neutral-300">
      <CardHeader className="pb-3">
        <div className="aspect-video relative overflow-hidden rounded-md bg-neutral-100 mb-3">
          <Image
            src={prototype.thumbnail}
            alt={prototype.title}
            fill
            className="object-cover transition-transform duration-200 group-hover:scale-105"
            onError={(e) => {
              // Fallback to placeholder if image fails to load
              e.currentTarget.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgdmlld0JveD0iMCAwIDMyMCAxODAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSIjRjVGNUY1Ii8+CjxwYXRoIGQ9Ik0xMzYgNzJIMTg0VjEwOEgxMzZWNzJaIiBzdHJva2U9IiM5CA5CA5IiBzdHJva2Utd2lkdGg9IjIiIGZpbGw9Im5vbmUiLz4KPHA+CjxjaXJjbGUgY3g9IjE1Mi4yIiBjeT0iODQuMiIgcj0iNC4yIiBzdHJva2U9IiM5CA5CA5IiBzdHJva2Utd2lkdGg9IjIiIGZpbGw9Im5vbmUiLz4KPHA+CjxwYXRoIGQ9Ik0xMzYgMTA4TDE1MiA5Mkw2NCA5NkwxODQgMTA4IiBzdHJva2U9IiM5CA5CA5IiBzdHJva2Utd2lkdGg9IjIiIGZpbGw9Im5vbmUiLz4KPHA+Cjwvc3ZnPgo=';
            }}
          />
        </div>
        <div className="space-y-1">
          <CardTitle className="text-lg font-semibold text-neutral-900">
            {prototype.title}
          </CardTitle>
          <CardDescription className="text-sm text-neutral-600 line-clamp-2">
            {prototype.description}
          </CardDescription>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        <div className="flex flex-wrap gap-1 mb-4">
          {prototype.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">
              {tag}
            </Badge>
          ))}
        </div>
        
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center text-xs text-neutral-500">
              <Calendar className="mr-1 h-3 w-3" />
              {prototype.updatedAt}
            </div>
            <div className="flex items-center text-xs text-neutral-600">
              <GitBranch className="mr-1 h-3 w-3" />
              {prototype.iterations?.length || 0} version{(prototype.iterations?.length || 0) !== 1 ? 's' : ''}
            </div>
            <div className="flex items-center text-xs text-neutral-600">
              <Clock className="mr-1 h-3 w-3" />
              {isLoadingCheckpoints ? '...' : `${checkpointCount} backup${checkpointCount !== 1 ? 's' : ''}`}
            </div>
          </div>
          
          <Button size="sm" asChild className="bg-neutral-900 hover:bg-neutral-800 text-white">
            <Link href={`/prototype/${prototype.id}`}>
              View
              <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}