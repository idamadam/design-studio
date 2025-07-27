"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChevronRight, Clock, FileText, RotateCcw, Download } from "lucide-react";
import { Prototype } from "@/lib/types";
import { getCheckpoints, restoreCheckpoint } from "@/lib/prototypes";
import Toolbar from "@/components/Toolbar";

interface Checkpoint {
  filename: string;
  createdAt: Date;
  jobId?: string;
  size: number;
}

interface CheckpointHistoryClientProps {
  prototype: Prototype;
  conceptId: string;
}

export default function CheckpointHistoryClient({
  prototype,
  conceptId,
}: CheckpointHistoryClientProps) {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [restoringCheckpoint, setRestoringCheckpoint] = useState<string | null>(null);

  useEffect(() => {
    loadCheckpoints();
  }, [conceptId]);

  const loadCheckpoints = async () => {
    setIsLoading(true);
    try {
      const data = await getCheckpoints(conceptId);
      setCheckpoints(data);
    } catch (error) {
      console.error('Failed to load checkpoints:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = async (checkpointFilename: string) => {
    if (!confirm(`Are you sure you want to restore this checkpoint? This will overwrite your current prototype.`)) {
      return;
    }

    setRestoringCheckpoint(checkpointFilename);
    try {
      const success = await restoreCheckpoint(conceptId, checkpointFilename);
      if (success) {
        alert('Checkpoint restored successfully! Redirecting to current prototype...');
        window.location.href = `/prototype/${conceptId}`;
      } else {
        alert('Failed to restore checkpoint. Please try again.');
      }
    } catch (error) {
      console.error('Failed to restore checkpoint:', error);
      alert('Failed to restore checkpoint. Please try again.');
    } finally {
      setRestoringCheckpoint(null);
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      <Toolbar 
        onViewportChange={() => {}} 
        currentViewport="desktop"
        onFullscreenToggle={() => {}}
        isFullscreen={false}
      />
      
      <div className="px-6 py-8 mt-14">
        {/* Header */}
        <div className="mb-8">
          {/* Breadcrumb */}
          <div className="flex items-center space-x-2 text-sm text-neutral-600 mb-4">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/prototype/${conceptId}`} className="hover:text-neutral-900 transition-colors">
              {prototype.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-neutral-900 font-medium">History</span>
          </div>

          {/* Title */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-neutral-900 mb-2">Checkpoint History</h1>
              <p className="text-neutral-600">
                View and restore previous versions of your prototype. Each checkpoint represents a snapshot of your work.
              </p>
            </div>
            <Button asChild>
              <Link href={`/prototype/${conceptId}`}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Back to Current
              </Link>
            </Button>
          </div>
        </div>

        {/* Current Version Banner */}
        <Card className="mb-6 border-blue-200 bg-blue-50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <div>
                  <h3 className="font-medium text-blue-900">Current Version (Live)</h3>
                  <p className="text-sm text-blue-700">
                    This is your active prototype that you can edit and iterate on.
                  </p>
                </div>
              </div>
              <Button variant="outline" asChild>
                <Link href={`/prototype/${conceptId}`}>
                  <FileText className="h-4 w-4 mr-2" />
                  View Current
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Checkpoints List */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-neutral-900 mb-4">
            Previous Checkpoints ({checkpoints.length})
          </h2>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin h-8 w-8 border-2 border-neutral-300 border-t-neutral-900 rounded-full"></div>
            </div>
          ) : checkpoints.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Clock className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-neutral-900 mb-2">No Checkpoints Yet</h3>
                <p className="text-neutral-600">
                  Checkpoints will be created automatically when you iterate on your prototype using Claude.
                </p>
              </CardContent>
            </Card>
          ) : (
            checkpoints.map((checkpoint, index) => (
              <Card key={checkpoint.filename} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-neutral-400 rounded-full"></div>
                      <div>
                        <h3 className="font-medium text-neutral-900">
                          Checkpoint #{checkpoints.length - index}
                        </h3>
                        <div className="flex items-center space-x-4 text-sm text-neutral-600">
                          <span className="flex items-center">
                            <Clock className="h-3 w-3 mr-1" />
                            {formatDate(checkpoint.createdAt)}
                          </span>
                          <span>{formatFileSize(checkpoint.size)}</span>
                          {checkpoint.jobId && (
                            <Badge variant="secondary" className="text-xs">
                              Job: {checkpoint.jobId.slice(0, 8)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRestore(checkpoint.filename)}
                        disabled={restoringCheckpoint === checkpoint.filename}
                      >
                        {restoringCheckpoint === checkpoint.filename ? (
                          <>
                            <div className="animate-spin h-3 w-3 border border-neutral-400 border-t-neutral-900 rounded-full mr-2"></div>
                            Restoring...
                          </>
                        ) : (
                          <>
                            <Download className="h-3 w-3 mr-2" />
                            Restore
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}