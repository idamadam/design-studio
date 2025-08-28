import { RefObject, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Send, Loader2, AlertCircle } from 'lucide-react';
import { useImageUpload, ImageFile } from '@/hooks/useImageUpload';
import ImageUploadButton from './ImageUploadButton';
import { InlineImagePills } from './InlineImagePills';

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
  textareaRef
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

  // Auto-resize textarea when images are added/removed
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const minHeight = hasImages ? 80 : 44;
      const maxHeight = hasImages ? 160 : 120;
      const newHeight = Math.max(minHeight, Math.min(textareaRef.current.scrollHeight, maxHeight));
      textareaRef.current.style.height = newHeight + 'px';
    }
  }, [hasImages, textareaRef]);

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

  return (
    <div className="absolute bottom-0 left-0 right-0 p-4">
      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="p-4">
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
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value);
                  // Auto-resize textarea with space for images
                  if (textareaRef.current) {
                    textareaRef.current.style.height = 'auto';
                    const minHeight = hasImages ? 80 : 44;
                    const maxHeight = hasImages ? 160 : 120;
                    const newHeight = Math.max(minHeight, Math.min(textareaRef.current.scrollHeight, maxHeight));
                    textareaRef.current.style.height = newHeight + 'px';
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder={hasImages ? "Add a message for your images..." : "Type your message..."}
                className={`w-full ${hasImages ? 'min-h-[80px] max-h-[160px]' : 'min-h-[44px] max-h-[120px]'} p-3 pr-20 text-sm border border-neutral-200 bg-neutral-50/50 rounded-lg focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 focus:bg-white resize-none leading-relaxed transition-all overflow-hidden`}
                disabled={modifying}
                rows={hasImages ? 2 : 1}
                style={{ paddingBottom: hasImages ? '40px' : '12px' }}
              />
              
              {/* Inline Image Pills - Above controls when images exist */}
              {hasImages && (
                <div className="absolute bottom-12 left-3 right-20">
                  <InlineImagePills images={images} onRemove={removeImage} />
                </div>
              )}
              
              {/* Button container */}
              <div className="absolute right-2 bottom-2 flex items-center space-x-1">
                {/* Image upload button */}
                <ImageUploadButton
                  onFilesSelected={addImages}
                  disabled={modifying}
                  isProcessing={isProcessing}
                  canAddMore={canAddMore}
                  attachedCount={images.length}
                  size="sm"
                />
                
                {/* Send button */}
                <Button
                  type="submit"
                  disabled={isCreating || modifying || (!command.trim() && !hasImages)}
                  className="h-8 w-8 p-0 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:bg-neutral-300 rounded-md transition-colors text-white"
                >
                  {modifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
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
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span className="text-xs">🔧</span>
                )}
                <span>Fix Compilation Error</span>
              </Button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}