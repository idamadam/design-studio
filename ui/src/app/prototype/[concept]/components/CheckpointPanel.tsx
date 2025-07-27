"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Clock, RotateCcw, FileText, Loader2, AlertCircle, Eye } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiClient, handleAPIError } from "@/lib/api-client";
import type { Checkpoint } from "@/lib/types";
import CheckpointPreview from "./CheckpointPreview";
import RestoreConfirmDialog from "./RestoreConfirmDialog";

interface CheckpointPanelProps {
  prototypeId: string;
  currentCheckpoint?: string;
  onRestore?: (filename: string) => void;
}

export default function CheckpointPanel({ 
  prototypeId, 
  currentCheckpoint,
  onRestore 
}: CheckpointPanelProps) {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restoringCheckpoint, setRestoringCheckpoint] = useState<string | null>(null);
  const [previewCheckpoint, setPreviewCheckpoint] = useState<Checkpoint | null>(null);
  const [showRestoreDialog, setShowRestoreDialog] = useState<Checkpoint | null>(null);

  // Load checkpoints on mount and when prototypeId changes
  useEffect(() => {
    loadCheckpoints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prototypeId]);

  const loadCheckpoints = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const checkpointData = await apiClient.getCheckpoints(prototypeId);
      
      // Sort checkpoints by creation date (most recent first)
      const sortedCheckpoints = checkpointData.sort((a, b) => {
        const dateA = new Date(a.createdAt);
        const dateB = new Date(b.createdAt);
        return dateB.getTime() - dateA.getTime();
      });
      
      setCheckpoints(sortedCheckpoints);
    } catch (err) {
      setError(handleAPIError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = async (filename: string) => {
    try {
      setRestoringCheckpoint(filename);
      setError(null);
      
      await apiClient.restoreCheckpoint(prototypeId, filename);
      
      // Call the callback if provided
      if (onRestore) {
        onRestore(filename);
      }
      
      // Reload checkpoints to get updated state
      await loadCheckpoints();
      
    } catch (err) {
      setError(handleAPIError(err));
    } finally {
      setRestoringCheckpoint(null);
    }
  };

  const handleRestoreFromDialog = async () => {
    if (!showRestoreDialog) return;
    
    try {
      await handleRestore(showRestoreDialog.filename);
      setShowRestoreDialog(null);
    } catch (err) {
      // Error already handled in handleRestore
      throw err;
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDate = (date: Date | string): string => {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isCurrentCheckpoint = (filename: string): boolean => {
    return currentCheckpoint === filename;
  };

  const getCheckpointType = (filename: string): string => {
    if (filename.includes('baseline')) return 'Baseline';
    if (filename.includes('iteration')) return 'Iteration';
    if (filename.includes('final')) return 'Final';
    if (filename.match(/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}/)) return 'Auto-save';
    return 'Manual';
  };

  const getCheckpointBadgeVariant = (filename: string): "default" | "secondary" | "destructive" | "outline" => {
    const type = getCheckpointType(filename);
    switch (type) {
      case 'Baseline': return 'outline';
      case 'Final': return 'default';
      case 'Auto-save': return 'secondary';
      default: return 'secondary';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center">
            <Clock className="w-4 h-4 mr-2" />
            Checkpoints
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-neutral-400" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center">
            <Clock className="w-4 h-4 mr-2" />
            Checkpoints
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Failed to load checkpoints: {error}
            </AlertDescription>
          </Alert>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={loadCheckpoints}
            className="mt-3 w-full"
          >
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center">
          <Clock className="w-4 h-4 mr-2" />
          Checkpoints
        </CardTitle>
        <CardDescription className="text-xs">
          {checkpoints.length} checkpoint{checkpoints.length !== 1 ? 's' : ''} available
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {checkpoints.length === 0 ? (
          <div className="p-4 text-center text-sm text-neutral-500">
            <FileText className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
            No checkpoints found
          </div>
        ) : (
          <ScrollArea className="h-[300px]">
            <div className="p-3 space-y-2">
              {checkpoints.map((checkpoint) => (
                <div 
                  key={checkpoint.filename}
                  className={`p-3 rounded-md border transition-colors ${
                    isCurrentCheckpoint(checkpoint.filename) 
                      ? 'bg-blue-50 border-blue-200' 
                      : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge 
                          variant={getCheckpointBadgeVariant(checkpoint.filename)}
                          className="text-xs"
                        >
                          {getCheckpointType(checkpoint.filename)}
                        </Badge>
                        {isCurrentCheckpoint(checkpoint.filename) && (
                          <Badge variant="default" className="text-xs bg-blue-600">
                            Current
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs font-medium text-neutral-900 truncate">
                        {checkpoint.filename}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-neutral-500">
                        <span>{formatDate(checkpoint.createdAt)}</span>
                        <span>{formatFileSize(checkpoint.size)}</span>
                      </div>
                    </div>
                  </div>
                  
                  {!isCurrentCheckpoint(checkpoint.filename) && (
                    <>
                      <Separator className="my-2" />
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewCheckpoint(checkpoint)}
                          className="flex-1 text-xs"
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Preview
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowRestoreDialog(checkpoint)}
                          disabled={restoringCheckpoint === checkpoint.filename}
                          className="flex-1 text-xs bg-orange-50 hover:bg-orange-100 border-orange-200"
                        >
                          {restoringCheckpoint === checkpoint.filename ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              Restoring...
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3 h-3 mr-1" />
                              Restore
                            </>
                          )}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
    
    {/* Preview Modal */}
    {previewCheckpoint && (
      <CheckpointPreview
        isOpen={!!previewCheckpoint}
        onClose={() => setPreviewCheckpoint(null)}
        onRestore={(filename) => {
          console.log('Checkpoint restored from preview:', filename);
          if (onRestore) {
            onRestore(filename);
          }
          // Reload checkpoints to get updated state
          loadCheckpoints();
        }}
        prototypeId={prototypeId}
        checkpoint={previewCheckpoint}
      />
    )}

    {/* Restore Confirmation Dialog */}
    {showRestoreDialog && (
      <RestoreConfirmDialog
        isOpen={!!showRestoreDialog}
        onClose={() => setShowRestoreDialog(null)}
        onConfirm={handleRestoreFromDialog}
        checkpoint={showRestoreDialog}
        hasChanges={true} // We'll assume there are changes since we can't check here easily
        changesCount={{ additions: 0, deletions: 0 }} // Will be calculated in the dialog
      />
    )}
  </>
  );
}