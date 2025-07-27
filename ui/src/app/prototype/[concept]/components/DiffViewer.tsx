"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Eye, 
  GitCompare, 
  FileText, 
  Code, 
  ChevronLeft, 
  ChevronRight,
  Copy,
  Check
} from "lucide-react";

interface DiffViewerProps {
  currentContent: string;
  checkpointContent: string;
  filename: string;
  className?: string;
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged' | 'context';
  content: string;
  lineNumber: number;
  checkpointLineNumber?: number;
}

export default function DiffViewer({ 
  currentContent, 
  checkpointContent, 
  filename,
  className 
}: DiffViewerProps) {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'unified' | 'preview'>('side-by-side');
  const [copied, setCopied] = useState<'current' | 'checkpoint' | null>(null);

  // Simple diff algorithm - splits by lines and compares
  const generateDiff = (): DiffLine[] => {
    const currentLines = currentContent.split('\n');
    const checkpointLines = checkpointContent.split('\n');
    const diff: DiffLine[] = [];
    
    let currentIndex = 0;
    let checkpointIndex = 0;
    
    while (currentIndex < currentLines.length || checkpointIndex < checkpointLines.length) {
      const currentLine = currentLines[currentIndex];
      const checkpointLine = checkpointLines[checkpointIndex];
      
      if (currentIndex >= currentLines.length) {
        // Only checkpoint lines left (these would be "added" if restoring)
        diff.push({
          type: 'added',
          content: checkpointLine,
          lineNumber: checkpointIndex + 1,
          checkpointLineNumber: checkpointIndex + 1
        });
        checkpointIndex++;
      } else if (checkpointIndex >= checkpointLines.length) {
        // Only current lines left (these would be "removed" if restoring)
        diff.push({
          type: 'removed',
          content: currentLine,
          lineNumber: currentIndex + 1
        });
        currentIndex++;
      } else if (currentLine === checkpointLine) {
        // Lines are the same
        diff.push({
          type: 'unchanged',
          content: currentLine,
          lineNumber: currentIndex + 1,
          checkpointLineNumber: checkpointIndex + 1
        });
        currentIndex++;
        checkpointIndex++;
      } else {
        // Lines are different - mark both as changed
        diff.push({
          type: 'removed',
          content: currentLine,
          lineNumber: currentIndex + 1
        });
        diff.push({
          type: 'added',
          content: checkpointLine,
          lineNumber: currentIndex + 1,
          checkpointLineNumber: checkpointIndex + 1
        });
        currentIndex++;
        checkpointIndex++;
      }
    }
    
    return diff;
  };

  const diff = generateDiff();
  const hasChanges = diff.some(line => line.type === 'added' || line.type === 'removed');

  const copyToClipboard = async (content: string, type: 'current' | 'checkpoint') => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const renderLineNumber = (lineNumber: number) => (
    <span className="text-xs text-neutral-400 select-none mr-3 font-mono w-8 inline-block text-right">
      {lineNumber}
    </span>
  );

  const renderCodeLine = (line: DiffLine, index: number) => {
    const bgClass = {
      added: 'bg-green-50 border-l-4 border-green-400',
      removed: 'bg-red-50 border-l-4 border-red-400',
      unchanged: 'bg-white',
      context: 'bg-neutral-50'
    }[line.type];

    const textClass = {
      added: 'text-green-900',
      removed: 'text-red-900',
      unchanged: 'text-neutral-900',
      context: 'text-neutral-600'
    }[line.type];

    return (
      <div
        key={index}
        className={cn(
          "px-3 py-1 text-sm font-mono leading-relaxed hover:bg-neutral-50 transition-colors",
          bgClass,
          textClass
        )}
      >
        {renderLineNumber(line.lineNumber)}
        <span className="whitespace-pre-wrap break-all">{line.content || ' '}</span>
      </div>
    );
  };

  const renderSideBySide = () => (
    <div className="grid grid-cols-2 gap-4">
      {/* Current Version */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center">
              <FileText className="w-4 h-4 mr-2" />
              Current Version
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyToClipboard(currentContent, 'current')}
              className="h-8 px-2"
            >
              {copied === 'current' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[500px]">
            <div className="border-t">
              {currentContent.split('\n').map((line, index) => (
                <div
                  key={index}
                  className="px-3 py-1 text-sm font-mono leading-relaxed hover:bg-neutral-50 transition-colors"
                >
                  {renderLineNumber(index + 1)}
                  <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Checkpoint Version */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center">
              <Code className="w-4 h-4 mr-2" />
              Checkpoint Version
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyToClipboard(checkpointContent, 'checkpoint')}
              className="h-8 px-2"
            >
              {copied === 'checkpoint' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[500px]">
            <div className="border-t">
              {checkpointContent.split('\n').map((line, index) => (
                <div
                  key={index}
                  className="px-3 py-1 text-sm font-mono leading-relaxed hover:bg-neutral-50 transition-colors"
                >
                  {renderLineNumber(index + 1)}
                  <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );

  const renderUnified = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center">
          <GitCompare className="w-4 h-4 mr-2" />
          Unified Diff
          {hasChanges && (
            <Badge variant="secondary" className="ml-2 text-xs">
              {diff.filter(l => l.type === 'added').length} additions, {' '}
              {diff.filter(l => l.type === 'removed').length} deletions
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[600px]">
          <div className="border-t">
            {hasChanges ? (
              diff.map((line, index) => renderCodeLine(line, index))
            ) : (
              <div className="p-8 text-center text-neutral-500">
                <GitCompare className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
                <p className="text-sm">No differences found</p>
                <p className="text-xs text-neutral-400 mt-1">
                  The current version and checkpoint contain identical content
                </p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );

  const renderPreview = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center">
          <Eye className="w-4 h-4 mr-2" />
          Checkpoint Preview
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[600px]">
          <div className="border-t">
            {checkpointContent.split('\n').map((line, index) => (
              <div
                key={index}
                className="px-3 py-1 text-sm font-mono leading-relaxed hover:bg-neutral-50 transition-colors"
              >
                {renderLineNumber(index + 1)}
                <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header with file info */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">{filename}</h3>
          <p className="text-sm text-neutral-600">
            Compare current version with checkpoint
          </p>
        </div>
        
        {hasChanges && (
          <Badge variant="outline" className="text-xs">
            {diff.filter(l => l.type === 'added').length + diff.filter(l => l.type === 'removed').length} changes
          </Badge>
        )}
      </div>

      {/* View mode tabs */}
      <Tabs value={viewMode} onValueChange={(value: any) => setViewMode(value)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="side-by-side" className="text-xs">
            <ChevronLeft className="w-3 h-3 mr-1" />
            <ChevronRight className="w-3 h-3 mr-1" />
            Side by Side
          </TabsTrigger>
          <TabsTrigger value="unified" className="text-xs">
            <GitCompare className="w-3 h-3 mr-1" />
            Unified Diff
          </TabsTrigger>
          <TabsTrigger value="preview" className="text-xs">
            <Eye className="w-3 h-3 mr-1" />
            Preview
          </TabsTrigger>
        </TabsList>

        <TabsContent value="side-by-side" className="mt-4">
          {renderSideBySide()}
        </TabsContent>

        <TabsContent value="unified" className="mt-4">
          {renderUnified()}
        </TabsContent>

        <TabsContent value="preview" className="mt-4">
          {renderPreview()}
        </TabsContent>
      </Tabs>
    </div>
  );
}