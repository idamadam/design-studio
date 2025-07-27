"use client";

import { useState, useEffect } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { 
  Eye, 
  RotateCcw, 
  X, 
  Loader2, 
  AlertCircle, 
  FileText, 
  Clock,
  Download,
  GitCompare
} from "lucide-react";
import { apiClient, handleAPIError } from "@/lib/api-client";
import type { Checkpoint } from "@/lib/types";
import DiffViewer from "./DiffViewer";
import RestoreConfirmDialog from "./RestoreConfirmDialog";

interface CheckpointPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  onRestore?: (filename: string) => void;
  prototypeId: string;
  checkpoint: Checkpoint;
}

export default function CheckpointPreview({
  isOpen,
  onClose,
  onRestore,
  prototypeId,
  checkpoint
}: CheckpointPreviewProps) {
  const [currentContent, setCurrentContent] = useState<string>("");
  const [checkpointContent, setCheckpointContent] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadContent();
    }
  }, [isOpen, prototypeId, checkpoint.filename]);

  const loadContent = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Load both current and checkpoint content in parallel
      const [current, checkpointData] = await Promise.all([
        apiClient.getCurrentContent(prototypeId),
        apiClient.getCheckpointContent(prototypeId, checkpoint.filename)
      ]);
      
      setCurrentContent(current);
      setCheckpointContent(checkpointData);
    } catch (err) {
      setError(handleAPIError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = async () => {
    try {
      await apiClient.restoreCheckpoint(prototypeId, checkpoint.filename);
      
      if (onRestore) {
        onRestore(checkpoint.filename);
      }
      
      onClose();
    } catch (err) {
      setError(handleAPIError(err));
      throw err; // Re-throw to let RestoreConfirmDialog handle the error state
    }
  };

  const formatDate = (date: Date | string): string => {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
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

  // Calculate changes for diff
  const calculateChanges = () => {
    if (!currentContent || !checkpointContent) return { additions: 0, deletions: 0, hasChanges: false };
    
    const currentLines = currentContent.split('\n');
    const checkpointLines = checkpointContent.split('\n');
    
    let additions = 0;
    let deletions = 0;
    
    const maxLines = Math.max(currentLines.length, checkpointLines.length);
    for (let i = 0; i < maxLines; i++) {
      const currentLine = currentLines[i] || '';
      const checkpointLine = checkpointLines[i] || '';
      
      if (i >= currentLines.length) {
        additions++; // Line exists in checkpoint but not current
      } else if (i >= checkpointLines.length) {
        deletions++; // Line exists in current but not checkpoint
      } else if (currentLine !== checkpointLine) {
        deletions++;
        additions++;
      }
    }
    
    return { 
      additions, 
      deletions, 
      hasChanges: additions > 0 || deletions > 0 
    };
  };

  const changes = calculateChanges();

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center">
                <Eye className="w-5 h-5 mr-2" />
                Checkpoint Preview
              </span>
              <div className="flex items-center gap-2">
                <Badge 
                  variant={getCheckpointBadgeVariant(checkpoint.filename)}
                  className="text-xs"
                >
                  {getCheckpointType(checkpoint.filename)}
                </Badge>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={onClose}
                  className="h-6 w-6 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </DialogTitle>
            <DialogDescription>
              Preview and compare checkpoint content before restoring
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col">
            {/* Checkpoint metadata */}
            <div className="flex-shrink-0 border-b pb-4 mb-4">
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div className="flex items-center text-neutral-600">
                  <FileText className="w-3 h-3 mr-2" />
                  <span className="font-mono text-xs">{checkpoint.filename}</span>
                </div>
                <div className="flex items-center text-neutral-600">
                  <Clock className="w-3 h-3 mr-2" />
                  <span>{formatDate(checkpoint.createdAt)}</span>
                </div>
                <div className="flex items-center text-neutral-600">
                  <Download className="w-3 h-3 mr-2" />
                  <span>{formatFileSize(checkpoint.size)}</span>
                </div>
              </div>
              
              {changes.hasChanges && (
                <div className="mt-3">
                  <Alert>
                    <GitCompare className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      <strong>{changes.additions + changes.deletions} changes detected:</strong>
                      <span className="ml-2">
                        {changes.additions > 0 && <span className="text-green-700">+{changes.additions}</span>}
                        {changes.additions > 0 && changes.deletions > 0 && <span className="mx-1">•</span>}
                        {changes.deletions > 0 && <span className="text-red-700">-{changes.deletions}</span>}
                      </span>
                    </AlertDescription>
                  </Alert>
                </div>
              )}
            </div>

            {/* Content area */}
            <div className="flex-1 overflow-hidden">
              {isLoading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="flex items-center">
                    <Loader2 className="w-6 h-6 animate-spin mr-2" />
                    <span>Loading checkpoint content...</span>
                  </div>
                </div>
              ) : error ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Failed to load checkpoint content: {error}
                  </AlertDescription>
                </Alert>
              ) : (
                <DiffViewer
                  currentContent={currentContent}
                  checkpointContent={checkpointContent}
                  filename={checkpoint.filename}
                  className="h-full"
                />
              )}
            </div>
          </div>

          <DialogFooter className="flex-shrink-0 mt-4">
            <div className="flex justify-between w-full">
              <Button variant="outline" onClick={onClose}>
                Close Preview
              </Button>
              <Button 
                onClick={() => setShowRestoreDialog(true)}
                disabled={isLoading || !!error}
                className="bg-orange-600 hover:bg-orange-700"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Restore This Checkpoint
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restore confirmation dialog */}
      <RestoreConfirmDialog
        isOpen={showRestoreDialog}
        onClose={() => setShowRestoreDialog(false)}
        onConfirm={handleRestore}
        checkpoint={checkpoint}
        hasChanges={changes.hasChanges}
        changesCount={changes}
      />
    </>
  );
}