import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Paperclip, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ImageUploadButtonProps {
  onFilesSelected: (files: FileList) => void;
  disabled?: boolean;
  isProcessing?: boolean;
  canAddMore?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}

export default function ImageUploadButton({
  onFilesSelected,
  disabled = false,
  isProcessing = false,
  canAddMore = true,
  className,
  size = 'md'
}: ImageUploadButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (!disabled && canAddMore && !isProcessing) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      onFilesSelected(files);
    }
    // Reset input value to allow selecting the same file again
    event.target.value = '';
  };

  const isDisabled = disabled || !canAddMore || isProcessing;

  const buttonSizes = {
    sm: 'h-8 w-8 p-0',
    md: 'h-9 w-9 p-0'
  };

  const iconSizes = {
    sm: 'h-3.5 w-3.5',
    md: 'h-4 w-4'
  };

  return (
    <>
      <Button
        type="button"
        onClick={handleClick}
        disabled={isDisabled}
        variant="ghost"
        className={cn(
          buttonSizes[size],
          "rounded-md transition-colors",
          "hover:bg-neutral-100 focus:bg-neutral-100",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          !canAddMore && "text-neutral-400",
          className
        )}
        title={
          !canAddMore 
            ? "Maximum number of images reached" 
            : isProcessing 
              ? "Processing images..." 
              : "Add images"
        }
      >
        {isProcessing ? (
          <Loader2 className={cn(iconSizes[size], "animate-spin")} />
        ) : (
          <Paperclip className={iconSizes[size]} />
        )}
      </Button>
      
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={handleFileChange}
        className="hidden"
        disabled={isDisabled}
      />
    </>
  );
}