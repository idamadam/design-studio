// Domain service types for prototype operations

import { StreamEvent } from '@/lib/simple-api-client';

// Image upload types (shared with hooks)
export interface ServiceImageFile {
  id: string;
  filename: string;
  data: string; // base64 encoded
  preview?: string; // object URL for preview (optional for service layer)
  size: number;
}

export interface ModificationResult {
  success: boolean;
  updatedPrototype?: unknown; // Will be typed more strictly later
  error?: {
    type: 'compilation' | 'runtime' | 'network' | 'unknown';
    message: string;
    technicalDetails?: Record<string, unknown>;
  };
  messages: (string | StreamEvent)[];
}

export interface CreationResult {
  success: boolean;
  prototypeId?: string;
  error?: {
    type: 'compilation' | 'runtime' | 'network' | 'unknown';
    message: string;
    technicalDetails?: Record<string, unknown>;
  };
  messages: (string | StreamEvent)[];
}

export interface VersionSwitchResult {
  success: boolean;
  versionMetadata?: {
    id: string;
    version_number: number;
    prompt: string;
    created_at: string;
    is_current: boolean;
  };
  error?: {
    type: 'not_found' | 'network' | 'unknown';
    message: string;
  };
}

export interface ErrorRecoveryResult {
  success: boolean;
  updatedPrototype?: unknown;
  error?: {
    message: string;
    canRetry: boolean;
  };
  messages: (string | StreamEvent)[];
}

// Streaming event callback types
export type ModificationProgress = (message: string) => void;
export type CreationProgress = (message: string) => void;
export type ErrorRecoveryProgress = (message: string) => void;