"use client";

import { useState } from "react";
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
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  RotateCcw, 
  Shield, 
  AlertTriangle, 
  Archive, 
  FileText, 
  Clock,
  Loader2
} from "lucide-react";
import type { Checkpoint } from "@/lib/types";

interface RestoreConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  checkpoint: Checkpoint;
  hasChanges: boolean;
  changesCount?: {
    additions: number;
    deletions: number;
  };
}

export default function RestoreConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  checkpoint,
  hasChanges,
  changesCount
}: RestoreConfirmDialogProps) {
  const [isRestoring, setIsRestoring] = useState(false);

  const handleConfirm = async () => {
    try {
      setIsRestoring(true);
      await onConfirm();
      onClose();
    } catch (error) {
      console.error('Restore failed:', error);
      // Error handling is done in the parent component
    } finally {
      setIsRestoring(false);
    }
  };

  const formatDate = (date: Date | string): string => {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <RotateCcw className="w-5 h-5 mr-2 text-orange-600" />
            Restore Checkpoint
          </DialogTitle>
          <DialogDescription>
            This will restore your prototype to this checkpoint. Your current work will be automatically backed up.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Checkpoint Information */}
          <Card>
            <CardContent className="p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Checkpoint Details</h4>
                  <Badge 
                    variant={getCheckpointBadgeVariant(checkpoint.filename)}
                    className="text-xs"
                  >
                    {getCheckpointType(checkpoint.filename)}
                  </Badge>
                </div>
                
                <div className="space-y-2 text-sm text-neutral-600">
                  <div className="flex items-center">
                    <FileText className="w-3 h-3 mr-2" />
                    <span className="font-mono text-xs">{checkpoint.filename}</span>
                  </div>
                  <div className="flex items-center">
                    <Clock className="w-3 h-3 mr-2" />
                    <span>{formatDate(checkpoint.createdAt)}</span>
                  </div>
                  {checkpoint.jobId && (
                    <div className="flex items-center">
                      <Archive className="w-3 h-3 mr-2" />
                      <span className="font-mono text-xs">Job {checkpoint.jobId}</span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Changes Summary */}
          {hasChanges && changesCount && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    This restoration will make {changesCount.additions + changesCount.deletions} changes:
                  </p>
                  <div className="flex gap-4 text-xs">
                    {changesCount.additions > 0 && (
                      <span className="text-green-700">
                        +{changesCount.additions} additions
                      </span>
                    )}
                    {changesCount.deletions > 0 && (
                      <span className="text-red-700">
                        -{changesCount.deletions} deletions
                      </span>
                    )}
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {!hasChanges && (
            <Alert>
              <FileText className="h-4 w-4" />
              <AlertDescription className="text-sm">
                No differences detected. This checkpoint is identical to your current work.
              </AlertDescription>
            </Alert>
          )}

          <Separator />

          {/* Safety Information */}
          <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
            <div className="flex items-start">
              <Shield className="w-4 h-4 mr-2 text-blue-600 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-blue-900">
                  Automatic Backup
                </p>
                <p className="text-xs text-blue-700">
                  Your current work will be automatically saved as a new checkpoint before restoration. 
                  You can always restore back to it later if needed.
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={onClose}
            disabled={isRestoring}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleConfirm}
            disabled={isRestoring}
            className="bg-orange-600 hover:bg-orange-700"
          >
            {isRestoring ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Restoring...
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4 mr-2" />
                Restore Checkpoint
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}