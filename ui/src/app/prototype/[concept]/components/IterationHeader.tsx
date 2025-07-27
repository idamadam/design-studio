"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronRight, Clock, Loader2 } from "lucide-react";
import { Prototype, Iteration } from "@/lib/types";
import { apiClient, handleAPIError } from "@/lib/api-client";
import type { Checkpoint } from "@/lib/types";

interface IterationHeaderProps {
  prototype: Prototype;
  iteration: Iteration;
  conceptId: string;
  isCurrentCheckpoint?: boolean;
  currentCheckpointId?: string;
}

export default function IterationHeader({
  prototype,
  iteration,
  conceptId,
  isCurrentCheckpoint = true,
  currentCheckpointId = "current",
}: IterationHeaderProps) {
  const router = useRouter();
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoadingCheckpoints, setIsLoadingCheckpoints] = useState(false);

  // Load checkpoints on mount
  useEffect(() => {
    loadCheckpoints();
  }, [conceptId]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCheckpoints = async () => {
    try {
      setIsLoadingCheckpoints(true);
      const checkpointData = await apiClient.getCheckpoints(conceptId);
      
      // Sort checkpoints by creation date (most recent first)
      const sortedCheckpoints = checkpointData.sort((a, b) => {
        const dateA = new Date(a.createdAt);
        const dateB = new Date(b.createdAt);
        return dateB.getTime() - dateA.getTime();
      });
      
      setCheckpoints(sortedCheckpoints);
    } catch (err) {
      console.error('Failed to load checkpoints:', handleAPIError(err));
      // Continue with empty checkpoints on error
      setCheckpoints([]);
    } finally {
      setIsLoadingCheckpoints(false);
    }
  };

  const formatCheckpointDate = (date: Date | string): string => {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getCheckpointDisplayName = (checkpoint: Checkpoint): string => {
    // For timestamp-based files, show formatted date
    if (checkpoint.filename.match(/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}/)) {
      return formatCheckpointDate(checkpoint.createdAt);
    }
    // For named checkpoints, use filename without extension
    return checkpoint.filename.replace('.tsx', '');
  };

  const handleVersionChange = (value: string) => {
    if (value === 'current') {
      router.push(`/prototype/${conceptId}`);
    } else {
      // Extract filename without .tsx extension for URL
      const checkpointId = value.replace('.tsx', '');
      router.push(`/prototype/${conceptId}/checkpoint/${checkpointId}`);
    }
  };

  const getCurrentValue = () => {
    if (isCurrentCheckpoint) {
      return 'current';
    }
    // Return the current checkpoint filename
    return currentCheckpointId.endsWith('.tsx') ? currentCheckpointId : `${currentCheckpointId}.tsx`;
  };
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

      {/* Version Selector */}
      <div className="flex items-center space-x-2">
        <Select 
          value={getCurrentValue()} 
          onValueChange={handleVersionChange}
          disabled={isLoadingCheckpoints}
        >
          <SelectTrigger className="w-48">
            {isLoadingCheckpoints ? (
              <div className="flex items-center">
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </div>
            ) : (
              <SelectValue />
            )}
          </SelectTrigger>
          <SelectContent>
            {/* Current Version */}
            <SelectItem value="current">
              <div className="flex items-center">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2" />
                Current
                <Badge variant="default" className="ml-2 text-xs">Live</Badge>
              </div>
            </SelectItem>
            
            {/* Checkpoints */}
            {checkpoints.length > 0 && (
              <>
                {checkpoints.map((checkpoint) => (
                  <SelectItem key={checkpoint.filename} value={checkpoint.filename}>
                    <div className="flex items-center">
                      <Clock className="h-3 w-3 mr-2 text-neutral-400" />
                      <span className="text-sm">
                        {getCheckpointDisplayName(checkpoint)}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </>
            )}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}