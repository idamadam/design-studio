import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImageFile } from '@/hooks/useImageUpload';
import { cn } from '@/lib/utils';

interface ImagePreviewStripProps {
  images: ImageFile[];
  onRemove: (id: string) => void;
  maxVisible?: number;
  className?: string;
}

export default function ImagePreviewStrip({
  images,
  onRemove,
  maxVisible = 4,
  className
}: ImagePreviewStripProps) {
  if (images.length === 0) {
    return null;
  }

  const visibleImages = images.slice(0, maxVisible);
  const remainingCount = images.length - maxVisible;

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
    return `${Math.round(bytes / (1024 * 1024) * 10) / 10}MB`;
  };

  return (
    <div className={cn("space-y-2 mb-3", className)}>
      <div className="flex items-center space-x-2">
        <div className="flex items-center space-x-2">
          {visibleImages.map((image) => (
            <div
              key={image.id}
              className="relative group flex-shrink-0"
            >
              <div className="relative w-12 h-12 rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.preview}
                  alt={image.filename}
                  className="w-full h-full object-cover"
                />
                
                {/* Remove button - appears on hover */}
                <Button
                  type="button"
                  onClick={() => onRemove(image.id)}
                  className="absolute -top-1 -right-1 h-5 w-5 p-0 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                  title={`Remove ${image.filename}`}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
          
          {remainingCount > 0 && (
            <div className="w-12 h-12 rounded-lg border border-neutral-200 bg-neutral-100 flex items-center justify-center text-xs text-neutral-600 font-medium">
              +{remainingCount}
            </div>
          )}
        </div>
      </div>
      
      {/* File details */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-500">
        {visibleImages.map((image, index) => (
          <span key={image.id} className="flex items-center space-x-1">
            <span className="truncate max-w-[100px]" title={image.filename}>
              {image.filename}
            </span>
            <span className="text-neutral-400">
              ({formatFileSize(image.size)})
            </span>
            {index < visibleImages.length - 1 && (
              <span className="text-neutral-300">•</span>
            )}
          </span>
        ))}
        {remainingCount > 0 && (
          <>
            <span className="text-neutral-400">•</span>
            <span className="text-neutral-400">
              and {remainingCount} more
            </span>
          </>
        )}
      </div>
    </div>
  );
}