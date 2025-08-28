import { useState, useCallback, useMemo } from 'react';

export interface ImageFile {
  id: string;
  filename: string;
  data: string; // base64 encoded
  preview: string; // object URL for preview
  size: number;
}

export interface ImageUploadError {
  type: 'file_too_large' | 'invalid_format' | 'too_many_files' | 'generic';
  message: string;
  filename?: string;
}

interface UseImageUploadOptions {
  maxFiles?: number;
  maxSizeBytes?: number;
  allowedTypes?: string[];
}

const defaultOptions: UseImageUploadOptions = {
  maxFiles: 10,
  maxSizeBytes: 5 * 1024 * 1024, // 5MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp']
};

export function useImageUpload(options: UseImageUploadOptions = {}) {
  const config = useMemo(() => ({ ...defaultOptions, ...options }), [options]);
  
  const [images, setImages] = useState<ImageFile[]>([]);
  const [error, setError] = useState<ImageUploadError | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const generateId = useCallback(() => {
    return Math.random().toString(36).substring(2, 15);
  }, []);

  const convertToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to convert file to base64'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }, []);

  const validateFile = useCallback((file: File): ImageUploadError | null => {
    // Check file type
    if (!config.allowedTypes?.includes(file.type)) {
      return {
        type: 'invalid_format',
        message: `Invalid file format. Supported formats: ${config.allowedTypes?.join(', ')}`,
        filename: file.name
      };
    }

    // Check file size
    if (config.maxSizeBytes && file.size > config.maxSizeBytes) {
      const maxSizeMB = Math.round(config.maxSizeBytes / (1024 * 1024));
      return {
        type: 'file_too_large',
        message: `File too large. Maximum size: ${maxSizeMB}MB`,
        filename: file.name
      };
    }

    return null;
  }, [config]);

  const addImages = useCallback(async (fileList: FileList) => {
    setError(null);
    setIsProcessing(true);

    try {
      const files = Array.from(fileList);

      // Check total file count
      if (config.maxFiles && images.length + files.length > config.maxFiles) {
        throw {
          type: 'too_many_files',
          message: `Too many files. Maximum allowed: ${config.maxFiles}`
        };
      }

      const newImages: ImageFile[] = [];
      
      for (const file of files) {
        // Validate file
        const validationError = validateFile(file);
        if (validationError) {
          throw validationError;
        }

        try {
          // Convert to base64
          const base64Data = await convertToBase64(file);
          
          // Create preview URL
          const preview = URL.createObjectURL(file);
          
          const imageFile: ImageFile = {
            id: generateId(),
            filename: file.name,
            data: base64Data,
            preview,
            size: file.size
          };

          newImages.push(imageFile);
        } catch {
          throw {
            type: 'generic' as const,
            message: `Failed to process file: ${file.name}`,
            filename: file.name
          };
        }
      }

      setImages(prev => [...prev, ...newImages]);
    } catch (uploadError) {
      if (typeof uploadError === 'object' && uploadError !== null) {
        setError(uploadError as ImageUploadError);
      } else {
        setError({
          type: 'generic',
          message: 'An unexpected error occurred while processing images'
        });
      }
    } finally {
      setIsProcessing(false);
    }
  }, [images.length, config.maxFiles, validateFile, convertToBase64, generateId]);

  const handlePaste = useCallback((e: ClipboardEvent) => {
    const clipboardItems = e.clipboardData?.items;
    if (!clipboardItems) return;

    const imageFiles: File[] = [];
    
    for (let i = 0; i < clipboardItems.length; i++) {
      const item = clipboardItems[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          imageFiles.push(file);
        }
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault();
      const fileList = new DataTransfer();
      imageFiles.forEach(file => fileList.items.add(file));
      addImages(fileList.files);
    }
  }, [addImages]);

  const removeImage = useCallback((id: string) => {
    setImages(prev => {
      const updated = prev.filter(img => img.id !== id);
      // Clean up preview URL for removed image
      const removedImage = prev.find(img => img.id === id);
      if (removedImage?.preview) {
        URL.revokeObjectURL(removedImage.preview);
      }
      return updated;
    });
    
    // Clear error when removing images
    if (error) {
      setError(null);
    }
  }, [error]);

  const clearImages = useCallback(() => {
    // Clean up all preview URLs
    images.forEach(img => {
      if (img.preview) {
        URL.revokeObjectURL(img.preview);
      }
    });
    
    setImages([]);
    setError(null);
  }, [images]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Get total size of selected images
  const totalSize = images.reduce((acc, img) => acc + img.size, 0);
  const totalSizeMB = Math.round(totalSize / (1024 * 1024) * 10) / 10; // Round to 1 decimal

  return {
    images,
    error,
    isProcessing,
    totalSize,
    totalSizeMB,
    maxFiles: config.maxFiles || 0,
    maxSizeMB: config.maxSizeBytes ? Math.round(config.maxSizeBytes / (1024 * 1024)) : 0,
    addImages,
    removeImage,
    clearImages,
    clearError,
    handlePaste,
    hasImages: images.length > 0,
    canAddMore: !config.maxFiles || images.length < config.maxFiles
  };
}