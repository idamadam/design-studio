import { RefObject, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Send, AlertCircle, RotateCcw } from 'lucide-react';
import Spinner from '@/components/ui/spinner';
import { useImageUpload, ImageFile } from '@/hooks/useImageUpload';
import ImageUploadButton from './ImageUploadButton';
import { InlineImagePills } from './InlineImagePills';
import { VersionMetadata } from '@/lib/simple-api-client';

interface InputPanelProps {
  isCreating: boolean;
  command: string;
  setCommand: (value: string) => void;
  handleModify: (e: React.FormEvent, images?: ImageFile[]) => void;
  handleFixRequest: () => void;
  lastError: Record<string, unknown> | null;
  lastErrorType: 'compilation' | 'runtime' | null;
  modifying: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  // History mode props
  isInHistoryMode?: boolean;
  viewingVersionData?: VersionMetadata | null;
  onReturnToCurrent?: () => void;
}


export default function InputPanel({
  isCreating,
  command,
  setCommand,
  handleModify,
  handleFixRequest,
  lastError,
  lastErrorType,
  modifying,
  textareaRef,
  isInHistoryMode = false,
  viewingVersionData = null,
  onReturnToCurrent
}: InputPanelProps) {
  const {
    images,
    error: imageError,
    isProcessing,
    addImages,
    removeImage,
    clearImages,
    clearError,
    handlePaste,
    hasImages,
    canAddMore
  } = useImageUpload();


  // Add paste event listener for image uploads
  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifying && (command.trim() || hasImages)) {
      handleModify(e, hasImages ? images : undefined);
      // Clear images after successful submission
      if (hasImages) {
        clearImages();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!modifying && (command.trim() || hasImages)) {
        const formEvent = new Event('submit', { bubbles: true, cancelable: true }) as unknown as React.FormEvent;
        handleSubmit(formEvent);
      }
    }
  };

  // If in history mode, show return to current button instead
  if (isInHistoryMode) {
    return (
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm text-gray-600">
            <span className="font-medium">
              {viewingVersionData?.version_number && viewingVersionData.version_number > 0 ? 
                `Viewing Version ${viewingVersionData.version_number}` : 
                'Viewing Historical Version'
              }
            </span>
          </div>
        </div>
        
        <Button
          onClick={onReturnToCurrent}
          className="w-full bg-blue-500 hover:bg-blue-600 text-white px-4 py-3 h-auto rounded-lg font-medium transition-colors duration-200"
        >
          <RotateCcw className="h-4 w-4 mr-2" />
          Return to Latest Version
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 space-y-4 shadow-sm">
          {/* Image upload error */}
          {imageError && (
            <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2 text-sm">
              <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-red-700">{imageError.message}</p>
                {imageError.filename && (
                  <p className="text-red-600 text-xs mt-1">File: {imageError.filename}</p>
                )}
              </div>
              <Button
                type="button"
                onClick={clearError}
                className="h-6 w-6 p-0 bg-transparent hover:bg-red-100 text-red-500 rounded"
              >
                ×
              </Button>
            </div>
          )}

          {/* Chat input area */}
          <form onSubmit={handleSubmit}>
            <div className="space-y-2">
              {/* Inline Image Pills - Above textarea when images exist */}
              {hasImages && (
                <InlineImagePills images={images} onRemove={removeImage} />
              )}
              
              {/* Textarea with integrated controls */}
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={command}
                  onChange={(e) => {
                    setCommand(e.target.value);
                    // Auto-resize textarea
                    if (textareaRef.current) {
                      textareaRef.current.style.height = 'auto';
                      const minHeight = 44;
                      const maxHeight = 120;
                      const newHeight = Math.max(minHeight, Math.min(textareaRef.current.scrollHeight, maxHeight));
                      textareaRef.current.style.height = newHeight + 'px';
                    }
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={hasImages ? "Add a message for your images..." : "Type your message..."}
                  className="w-full min-h-[44px] max-h-[120px] p-3 pr-20 text-sm border border-gray-200 bg-gray-50 rounded-lg focus:outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400 focus:bg-white resize-none leading-relaxed transition-colors duration-200 overflow-hidden"
                  disabled={modifying}
                  rows={1}
                />
                
                {/* Button container */}
                <div className="absolute right-2 bottom-2 flex items-center space-x-1">
                {/* Image upload button */}
                <ImageUploadButton
                  onFilesSelected={addImages}
                  disabled={modifying}
                  isProcessing={isProcessing}
                  canAddMore={canAddMore}
                  hasAttachment={hasImages}
                  size="sm"
                />
                
                {/* Send button */}
                <Button
                  type="submit"
                  disabled={isCreating || modifying || (!command.trim() && !hasImages)}
                  className="h-9 w-9 p-0 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:bg-gray-300 rounded-lg transition-colors duration-200 text-white"
                >
                  {modifying ? (
                    <Spinner size="sm" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              </div>
            </div>
            
            {/* Fix button - only show for compilation errors */}
            {lastError && lastErrorType === 'compilation' && (
              <Button
                type="button"
                onClick={handleFixRequest}
                disabled={modifying}
                className="w-full flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 h-9 rounded-lg transition-colors text-white font-medium text-sm"
              >
                {modifying ? (
                  <Spinner size="sm" />
                ) : (
                  <span className="text-xs">🔧</span>
                )}
                <span>Fix Compilation Error</span>
              </Button>
            )}
          </form>
    </div>
  );
}