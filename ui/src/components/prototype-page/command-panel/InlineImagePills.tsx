import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ImageFile {
  id: string;
  filename: string;
  data: string; // base64 encoded
  preview: string; // object URL for preview
  size: number;
}

interface InlineImagePillsProps {
  images: ImageFile[];
  onRemove: (id: string) => void;
  className?: string;
}

export function InlineImagePills({ images, onRemove, className }: InlineImagePillsProps) {
  if (images.length === 0) return null;

  const displayedImages = images.slice(0, 4);
  const remainingCount = images.length - 4;

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {displayedImages.map((image) => (
        <div 
          key={image.id}
          className="flex items-center space-x-2 bg-neutral-100/80 backdrop-blur-sm rounded-full pl-1 pr-3 py-1 border border-neutral-200/50 hover:bg-neutral-100 transition-colors group"
        >
          {/* Thumbnail */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img 
            src={image.preview} 
            alt={image.filename}
            className="w-6 h-6 rounded-full object-cover flex-shrink-0" 
          />
          
          {/* Filename */}
          <span className="text-xs text-neutral-600 truncate max-w-[80px] leading-none">
            {image.filename}
          </span>
          
          {/* Remove button */}
          <Button
            type="button"
            onClick={() => onRemove(image.id)}
            variant="ghost"
            size="sm"
            className="w-4 h-4 p-0 min-h-0 hover:bg-transparent hover:text-red-600 text-neutral-400 group-hover:text-neutral-600 transition-colors"
          >
            <X className="w-3 h-3" />
            <span className="sr-only">Remove {image.filename}</span>
          </Button>
        </div>
      ))}
      
      {/* Show remaining count if there are more than 4 images */}
      {remainingCount > 0 && (
        <div className="flex items-center justify-center bg-neutral-100/80 backdrop-blur-sm rounded-full px-3 py-1 border border-neutral-200/50">
          <span className="text-xs text-neutral-500 leading-none">
            +{remainingCount} more
          </span>
        </div>
      )}
    </div>
  );
}