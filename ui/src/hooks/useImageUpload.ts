import { useState, useCallback, useMemo } from 'react';

export interface ImageFile {
  id: string;
  filename: string;
  data: string; // base64 encoded
  preview: string; // object URL for preview
  size: number;
}

interface ImageUploadError {
  type: 'invalid_format' | 'file_too_large' | 'conversion_error' | 'generic' | 'no_file';
  message: string;
  filename?: string;
}

interface UseImageUploadOptions {
  maxSizeBytes?: number;
  allowedTypes?: string[];
}

const defaultOptions: UseImageUploadOptions = {
  maxSizeBytes: 10 * 1024 * 1024, // 10MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp']
};

export function useImageUpload(options: UseImageUploadOptions = {}) {
  const config = useMemo(() => ({ ...defaultOptions, ...options }), [options]);
  
  const [image, setImage] = useState<ImageFile | null>(null);
  const [error, setError] = useState<ImageUploadError | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const generateId = useCallback(() => {
    return Math.random().toString(36).substring(2, 15);
  }, []);

  const convertToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Remove data URL prefix to get just the base64 data
        const base64Data = result.split(',')[1];
        resolve(base64Data);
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
      
      // Only process the first file for single image mode
      const file = files[0];
      if (!file) {
        throw {
          type: 'no_file',
          message: 'No file provided'
        };
      }

      // If there's already an image, replace it
      if (image) {
        // Clean up previous preview URL
        if (image.preview) {
          URL.revokeObjectURL(image.preview);
        }
      }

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
          preview: preview,
          size: file.size
        };
        
        setImage(imageFile);
        
      } catch (conversionError) {
        console.error('Error converting file:', conversionError);
        throw {
          type: 'conversion_error',
          message: `Failed to process ${file.name}`,
          filename: file.name
        };
      }
      
    } catch (error: unknown) {
      console.error('Error adding image:', error);
      if (error && typeof error === 'object' && 'type' in error) {
        setError(error as ImageUploadError);
      } else {
        setError({
          type: 'generic',
          message: 'An unexpected error occurred while processing image'
        });
      }
    } finally {
      setIsProcessing(false);
    }
  }, [image, validateFile, convertToBase64, generateId]);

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

  const removeImage = useCallback(() => {
    if (image?.preview) {
      URL.revokeObjectURL(image.preview);
    }
    setImage(null);
    
    // Clear error when removing image
    if (error) {
      setError(null);
    }
  }, [image, error]);

  const clearImages = useCallback(() => {
    // Clean up preview URLs
    if (image?.preview) {
      URL.revokeObjectURL(image.preview);
    }
    
    setImage(null);
    setError(null);
  }, [image]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Get size of selected image
  const totalSize = image?.size || 0;
  const totalSizeMB = Math.round(totalSize / (1024 * 1024) * 10) / 10; // Round to 1 decimal

  return {
    image,
    images: image ? [image] : [], // For backward compatibility
    error,
    isProcessing,
    totalSize,
    totalSizeMB,
    maxSizeMB: config.maxSizeBytes ? Math.round(config.maxSizeBytes / (1024 * 1024)) : 0,
    addImages,
    removeImage,
    clearImages,
    clearError,
    handlePaste,
    hasImages: !!image,
    canAddMore: !image
  };
}