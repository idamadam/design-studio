/**
 * Frontend Type Definitions
 * 
 * This module defines all types used throughout the frontend application,
 * including shared types that would normally come from the backend.
 */

// Core backend-compatible types (duplicated locally to avoid import issues)
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export type JobType = 'create-prototype' | 'iterate-prototype' | 'modify-prototype' | 'prototype-create' | 'prototype-iterate' | 'prototype-modify';

export interface PrototypeViewport {
  responsive: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform: 'web' | 'mobile' | 'desktop' | 'tablet';
}

export interface PrototypeState {
  id: string;
  name: string;
  description: string;
  props?: Record<string, any>;
}

export interface Iteration {
  id: string;
  prototypeId: string;
  version: string;
  title: string;
  description: string;
  notes?: string;
  states?: PrototypeState[];
  createdAt: string; // ISO string for frontend
}

export interface Checkpoint {
  filename: string;
  createdAt: Date | string;
  jobId?: string;
  size: number;
}

export interface Prototype {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  tags: string[];
  viewport: PrototypeViewport;
  iterations?: Iteration[];
  createdAt: string; // ISO string for frontend
  updatedAt: string; // ISO string for frontend
}

export interface Job {
  id: string;
  status: JobStatus;
  request: string;
  jobType: string;
  prototypeId?: string;
  version?: string;
  parameters?: Record<string, unknown>;
  output?: string;
  error?: string;
  processPid?: number;
  createdAt: string; // ISO string for frontend
  updatedAt: string; // ISO string for frontend
}

// Job request/response types
export interface CreateJobRequest {
  type: JobType;
  params: CreatePrototypeParams | IteratePrototypeParams | ModifyPrototypeParams;
}

export interface CreatePrototypeParams {
  idea: string;
  title?: string;
  description?: string;
  tags?: string[];
}

export interface IteratePrototypeParams {
  prototypeId: string;
  version: string;
  feedback: string;
  createIteration: boolean;
}

export interface ModifyPrototypeParams {
  prototypeId: string;
  version: string;
  changes: Record<string, unknown>;
  description?: string;
}

// API Response types
export interface PrototypesListResponse {
  prototypes: Prototype[];
  total: number;
}

export interface PrototypeDetailResponse {
  prototype: Prototype;
}

export interface IterationsListResponse {
  iterations: Iteration[];
  total: number;
}

export interface IterationDetailResponse {
  iteration: Iteration;
}

export interface JobsListResponse {
  jobs: Job[];
  total: number;
  limit: number;
  offset: number;
}

export interface JobDetailResponse {
  job: Job;
}

export interface CreateJobResponse {
  job: Job;
  message: string;
}

// Error response type for consistent error handling
export interface ErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

// Success response wrapper
export interface SuccessResponse<T = unknown> {
  success: true;
  data: T;
}

// Union type for all API responses
export type APIResponse<T = unknown> = SuccessResponse<T> | ErrorResponse;

// WebSocket message types
export interface WebSocketMessage {
  type: string;
  [key: string]: unknown;
}

export interface JobProgressMessage {
  type: 'job-progress';
  jobId: string;
  status: Job['status'];
  output?: string;
  error?: string;
  timestamp: string; // ISO string
}

export interface JobCompleteMessage {
  type: 'job-complete';
  jobId: string;
  result: Job;
  timestamp: string; // ISO string
}

// Claude integration types
export interface ClaudeAction {
  type: string;
  [key: string]: unknown;
}

// Type guards for runtime type checking
export function isErrorResponse(obj: unknown): obj is ErrorResponse {
  return typeof obj === 'object' && obj !== null && 
         'success' in obj && obj.success === false &&
         'error' in obj && typeof obj.error === 'string';
}

export function isSuccessResponse<T>(obj: unknown): obj is SuccessResponse<T> {
  return typeof obj === 'object' && obj !== null &&
         'success' in obj && obj.success === true &&
         'data' in obj;
}

// Frontend-specific types (not shared with backend)

// Component props for dynamic prototype loading
export interface DynamicPrototypeProps {
  prototypeId: string;
  version: string;
  stateId?: string;
  viewport?: 'mobile' | 'desktop' | 'large';
  className?: string;
}

// Prototype loading state for UI components
export interface PrototypeLoadingState {
  isLoading: boolean;
  error?: string;
  prototype?: Prototype;
  iteration?: Iteration;
  component?: React.ComponentType<any>;
}

// Job progress state for UI components
export interface JobProgressState {
  jobId: string;
  status: JobStatus;
  progress?: number;
  currentStep?: string;
  output?: string;
  error?: string;
  startTime: string;
  endTime?: string;
}

// Form data types for prototype creation/modification
export interface CreatePrototypeFormData {
  idea: string;
  title?: string;
  description?: string;
  tags?: string[];
}

export interface IteratePrototypeFormData {
  feedback: string;
  createNewIteration: boolean;
  version?: string;
}

export interface ModifyPrototypeFormData {
  changes: Record<string, unknown>;
  description?: string;
}

// UI state types
export interface PrototypeGalleryState {
  prototypes: Prototype[];
  isLoading: boolean;
  error?: string;
  searchQuery: string;
  selectedTags: string[];
  sortBy: 'updated' | 'created' | 'title';
  sortOrder: 'asc' | 'desc';
}

export interface PrototypeViewerState {
  prototype?: Prototype;
  iteration?: Iteration;
  selectedState?: PrototypeState;
  viewport: 'mobile' | 'desktop' | 'large';
  isLoading: boolean;
  error?: string;
}

// Settings and preferences
export interface ViewportPreferences {
  defaultViewport: 'mobile' | 'desktop' | 'large';
  rememberViewportPerPrototype: boolean;
  showViewportControls: boolean;
}

export interface UserPreferences {
  viewport: ViewportPreferences;
  theme: 'light' | 'dark' | 'system';
  autoSave: boolean;
  showDebugInfo: boolean;
}

// Navigation and routing types
export interface PrototypeRoute {
  concept: string;
  version: string;
  state?: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isActive?: boolean;
}

// Error types specific to frontend
export interface ComponentLoadError {
  type: 'component-load-error';
  prototypeId: string;
  version: string;
  message: string;
  stack?: string;
}

export interface APIConnectionError {
  type: 'api-connection-error';
  endpoint: string;
  message: string;
  retryAfter?: number;
}

export interface ValidationError {
  type: 'validation-error';
  field: string;
  message: string;
  value?: unknown;
}

// Chat and feedback types
export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface FeedbackSession {
  id: string;
  prototypeId: string;
  version: string;
  messages: ChatMessage[];
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

// Export types for component prop definitions
export type ViewportSize = 'mobile' | 'desktop' | 'large';

export type ComponentState = 'loading' | 'ready' | 'error';

export type SortDirection = 'asc' | 'desc';

export type ThemeMode = 'light' | 'dark' | 'system';

// Utility type for making all properties optional recursively
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

// Utility type for making specific properties required
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

// Utility type for excluding specific properties
export type OmitStrict<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

// Re-export commonly used React types for convenience
export type { ComponentType, ReactNode, ReactElement } from 'react';