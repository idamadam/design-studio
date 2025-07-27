/**
 * Shared Types Package for Frontend Integration
 * 
 * This module exports types from the backend that are safe for frontend consumption.
 * It transforms backend types (number timestamps) to frontend-friendly formats (ISO strings).
 */

import { z } from 'zod';

// Re-export core job and API types (these are already frontend-friendly)
export type {
  JobStatus,
  JobType,
  CreateJobRequest,
  CreatePrototypeParams,
  IteratePrototypeParams,
  ModifyPrototypeParams,
  WebSocketMessage,
  ClaudeAction
} from '../types';

export {
  CreateJobRequestSchema,
  CreatePrototypeParamsSchema,
  IteratePrototypeParamsSchema,
  ModifyPrototypeParamsSchema,
  ClaudeActionSchema
} from '../types';

// Frontend-friendly prototype types (with string dates instead of number timestamps)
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
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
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

// API Response types for specific endpoints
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

// WebSocket-specific message types for frontend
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

// Zod schemas for frontend validation (optional, for runtime type checking)
export const PrototypeViewportSchema = z.object({
  responsive: z.boolean(),
  defaultSize: z.object({
    width: z.number(),
    height: z.number()
  }).optional(),
  targetPlatform: z.enum(['web', 'mobile', 'desktop', 'tablet'])
});

export const PrototypeStateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  props: z.record(z.string(), z.unknown()).optional()
});

export const IterationSchema = z.object({
  id: z.string(),
  prototypeId: z.string(),
  version: z.string(),
  title: z.string(),
  description: z.string(),
  notes: z.string().optional(),
  states: z.array(PrototypeStateSchema).optional(),
  createdAt: z.string()
});

export const PrototypeSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  thumbnail: z.string().optional(),
  tags: z.array(z.string()),
  viewport: PrototypeViewportSchema,
  iterations: z.array(IterationSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const JobSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'cancelled']),
  request: z.string(),
  jobType: z.string(),
  prototypeId: z.string().optional(),
  version: z.string().optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
  output: z.string().optional(),
  error: z.string().optional(),
  processPid: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});

// Type guards for runtime type checking
export function isPrototype(obj: unknown): obj is Prototype {
  return PrototypeSchema.safeParse(obj).success;
}

export function isIteration(obj: unknown): obj is Iteration {
  return IterationSchema.safeParse(obj).success;
}

export function isJob(obj: unknown): obj is Job {
  return JobSchema.safeParse(obj).success;
}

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

// Utility functions for date conversion (for API client use)
export function convertTimestampToISOString(timestamp: number): string {
  return new Date(timestamp).toISOString();
}

export function convertISOStringToTimestamp(isoString: string): number {
  return new Date(isoString).getTime();
}

// Type transformers for converting between backend and frontend formats
export function transformDatabaseJobToFrontend(dbJob: any): Job {
  return {
    id: dbJob.id,
    status: dbJob.status,
    request: dbJob.request,
    jobType: dbJob.jobType,
    prototypeId: dbJob.prototypeId || undefined,
    version: dbJob.version || undefined,
    parameters: dbJob.parameters ? (typeof dbJob.parameters === 'string' ? JSON.parse(dbJob.parameters) : dbJob.parameters) : undefined,
    output: dbJob.output || undefined,
    error: dbJob.error || undefined,
    processPid: dbJob.processPid || undefined,
    createdAt: convertTimestampToISOString(dbJob.createdAt),
    updatedAt: convertTimestampToISOString(dbJob.updatedAt)
  };
}

export function transformDatabasePrototypeToFrontend(dbPrototype: any): Prototype {
  return {
    id: dbPrototype.id,
    title: dbPrototype.title,
    description: dbPrototype.description,
    thumbnail: dbPrototype.thumbnail || undefined,
    tags: Array.isArray(dbPrototype.tags) ? dbPrototype.tags : JSON.parse(dbPrototype.tags || '[]'),
    viewport: typeof dbPrototype.viewport === 'string' ? JSON.parse(dbPrototype.viewport) : dbPrototype.viewport,
    iterations: dbPrototype.iterations?.map(transformDatabaseIterationToFrontend),
    createdAt: convertTimestampToISOString(dbPrototype.createdAt),
    updatedAt: convertTimestampToISOString(dbPrototype.updatedAt)
  };
}

export function transformDatabaseIterationToFrontend(dbIteration: any): Iteration {
  return {
    id: dbIteration.id,
    prototypeId: dbIteration.prototypeId,
    version: dbIteration.version,
    title: dbIteration.title,
    description: dbIteration.description,
    notes: dbIteration.notes || undefined,
    states: dbIteration.states?.map(transformDatabaseStateToFrontend),
    createdAt: convertTimestampToISOString(dbIteration.createdAt)
  };
}

export function transformDatabaseStateToFrontend(dbState: any): PrototypeState {
  return {
    id: dbState.stateId, // Note: using stateId field, not the primary key id
    name: dbState.name,
    description: dbState.description,
    props: typeof dbState.props === 'string' ? JSON.parse(dbState.props) : dbState.props
  };
}