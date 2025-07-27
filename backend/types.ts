import { z } from 'zod';
import type { Statement } from 'better-sqlite3';

// Core job types
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';


// Zod schemas for job parameters
export const CreatePrototypeParamsSchema = z.object({
  idea: z.string().min(1, "Idea is required")
});

export const IteratePrototypeParamsSchema = z.object({
  prototypeId: z.string().min(1, "Prototype ID is required"),
  feedback: z.string().min(1, "Feedback is required"),
  createIteration: z.boolean().optional().default(false)
});

export const ModifyPrototypeParamsSchema = z.object({
  prototypeId: z.string().min(1, "Prototype ID is required"),
  changes: z.record(z.string(), z.unknown())
});

export const GeneralJobParamsSchema = z.record(z.string(), z.unknown());

export const AnalyzeStatesParamsSchema = z.object({
  prototypeId: z.string().min(1, "Prototype ID is required").optional()
});

export const ListParamsSchema = z.object({
  // No parameters needed for list command
});

// Job request schemas
export const CreateJobRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('prototype-create'),
    params: CreatePrototypeParamsSchema
  }),
  z.object({
    type: z.literal('prototype-iterate'),
    params: IteratePrototypeParamsSchema
  }),
  z.object({
    type: z.literal('prototype-modify'),
    params: ModifyPrototypeParamsSchema
  }),
  z.object({
    type: z.literal('general'),
    params: GeneralJobParamsSchema
  }),
  z.object({
    type: z.literal('prototype-feedback'),
    params: GeneralJobParamsSchema
  }),
  z.object({
    type: z.literal('prototype-analyze-states'),
    params: AnalyzeStatesParamsSchema
  }),
  z.object({
    type: z.literal('prototype-list'),
    params: ListParamsSchema
  })
]);

// Infer TypeScript types from Zod schemas
export type CreateJobRequest = z.infer<typeof CreateJobRequestSchema>;
export type CreatePrototypeParams = z.infer<typeof CreatePrototypeParamsSchema>;
export type IteratePrototypeParams = z.infer<typeof IteratePrototypeParamsSchema>;
export type ModifyPrototypeParams = z.infer<typeof ModifyPrototypeParamsSchema>;
export type AnalyzeStatesParams = z.infer<typeof AnalyzeStatesParamsSchema>;
export type ListParams = z.infer<typeof ListParamsSchema>;

// Claude action schema
export const ClaudeActionSchema = z.object({
  type: z.string(),
  name: z.string().optional(),
  content: z.string(),
  // Allow additional properties with proper typing
  parameters: z.record(z.string(), z.unknown()).optional(),
  metadata: z.record(z.string(), z.unknown()).optional()
});

export type ClaudeAction = z.infer<typeof ClaudeActionSchema>;

// WebSocket message types (simplified for flexibility)
export interface WebSocketMessage {
  type: 'start-job' | 'job-started' | 'action' | 'output' | 'error' | 'complete' | 'subscribe' | 'unsubscribe' | 'subscribed' | 'unsubscribed' | 'job-status' | 'client-connected';
  jobId?: string;
  clientId?: string;
  data?: unknown;
  timestamp?: number;
}

// API response schemas
export const ApiResponseSchema = <T extends z.ZodType>(dataSchema: T) => z.object({
  success: z.boolean().optional(),
  data: dataSchema.optional(),
  error: z.string().optional()
});

export type ApiResponse<T = unknown> = {
  success?: boolean;
  data?: T;
  error?: string;
};

export interface JobListResponse {
  jobs: DatabaseJob[];
  total: number;
  limit: number;
  offset: number;
}

// Database prepared statement types with proper generics and documentation
export interface DatabaseStatements {
  // Job statements - manage job lifecycle and queries
  insertJob: Statement<[id: string, status: string, request: string, jobType: string, prototypeId: string | null, parameters: string | null, output: string | null, error: string | null, processPid: number | null, createdAt: number, updatedAt: number]>;
  getJobById: Statement<[id: string]>;
  getAllJobs: Statement<[limit: number, offset: number]>;
  updateJobStatus: Statement<[status: string, updatedAt: number, id: string]>;
  updateJobPid: Statement<[processPid: number | null, updatedAt: number, id: string]>;
  updateJobOutput: Statement<[output: string, updatedAt: number, id: string]>;
  updateJobError: Statement<[error: string, status: string, updatedAt: number, id: string]>;
  getInterruptedJobs: Statement<[status: string]>;
  getJobsByType: Statement<[jobType: string]>;
  getJobsByPrototype: Statement<[prototypeId: string]>;
  
  // Prototype statements - manage prototype CRUD operations
  insertPrototype: Statement<[id: string, title: string, description: string, thumbnail: string | null, tags: string, viewport: string, createdAt: number, updatedAt: number]>;
  getPrototypeById: Statement<[id: string]>;
  getAllPrototypes: Statement<[]>;
  updatePrototype: Statement<[title: string, description: string, thumbnail: string | null, tags: string, viewport: string, updatedAt: number, id: string]>;
  deletePrototype: Statement<[id: string]>;
  
  // Iteration statements - manage prototype version iterations
  insertIteration: Statement<[id: string, prototypeId: string, version: string, title: string, description: string, notes: string | null, createdAt: number]>;
  getIterationById: Statement<[id: string]>;
  getIterationsByPrototype: Statement<[prototypeId: string]>;
  getIterationByVersion: Statement<[prototypeId: string, version: string]>;
  updateIteration: Statement<[title: string, description: string, notes: string | null, id: string]>;
  deleteIteration: Statement<[id: string]>;
  
  // State statements - manage prototype state variations
  insertState: Statement<[id: string, iterationId: string, stateId: string, name: string, description: string, props: string]>;
  getStatesByIteration: Statement<[iterationId: string]>;
  deleteStatesByIteration: Statement<[iterationId: string]>;
  
  // Checkpoint statements - manage automatic checkpoint metadata
  insertCheckpoint: Statement<[id: string, prototypeId: string, filename: string, createdAt: number, jobId: string | null, size: number]>;
  getCheckpointsByPrototype: Statement<[prototypeId: string]>;
  deleteCheckpoint: Statement<[id: string]>;
}

// Prototype types
export interface PrototypeViewport {
  responsive: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform: 'web' | 'mobile' | 'desktop' | 'tablet';
}

export interface CreatePrototypeViewport {
  responsive?: boolean;
  defaultSize?: { width: number; height: number };
  targetPlatform?: string; // More flexible for input
}

export interface PrototypeState {
  id: string;
  name: string;
  description: string;
  props?: Record<string, any>;
}

export interface Iteration {
  id: string;
  prototypeId: string;  // Updated to camelCase
  version: string;
  title: string;
  description: string;
  notes?: string;
  states?: PrototypeState[];
  createdAt: number;  // Updated to camelCase
}

export interface Prototype {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  tags: string[];
  viewport: PrototypeViewport;
  iterations?: Iteration[];  // Made optional since database methods don't include these by default
  createdAt: number;  // Updated to camelCase
  updatedAt: number;  // Updated to camelCase
}

// Input type for creating prototypes (required fields only)
export interface CreatePrototypeInput {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  tags?: string[];
  viewport?: CreatePrototypeViewport;
}

// Database schemas with camelCase validation
export const DatabaseJobSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'cancelled']),
  request: z.string(),
  jobType: z.string(),
  prototypeId: z.string().nullable(),
  parameters: z.string().nullable(),
  output: z.string().nullable(),
  error: z.string().nullable(),
  processPid: z.number().nullable(),
  createdAt: z.number(),
  updatedAt: z.number()
});

export const DatabasePrototypeViewportSchema = z.object({
  responsive: z.boolean(),
  defaultSize: z.object({
    width: z.number(),
    height: z.number()
  }).optional(),
  targetPlatform: z.enum(['web', 'mobile', 'desktop', 'tablet'])
});

export const DatabasePrototypeSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  thumbnail: z.string().nullable(),
  tags: z.array(z.string()),
  viewport: DatabasePrototypeViewportSchema,
  createdAt: z.number(),
  updatedAt: z.number()
});

export const DatabaseIterationSchema = z.object({
  id: z.string(),
  prototypeId: z.string(),
  version: z.string(),
  title: z.string(),
  description: z.string(),
  notes: z.string().nullable(),
  createdAt: z.number()
});

export const DatabaseStateSchema = z.object({
  id: z.string(),
  iterationId: z.string(),
  stateId: z.string(),
  name: z.string(),
  description: z.string(),
  props: z.record(z.string(), z.unknown())
});

export const DatabaseCheckpointSchema = z.object({
  id: z.string(),
  prototypeId: z.string(),
  filename: z.string(),
  createdAt: z.number(),
  jobId: z.string().nullable(),
  size: z.number()
});

// Enhanced runtime validation with detailed error reporting
export class ValidationError extends Error {
  constructor(message: string, public details: z.ZodError) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Safe parsing utilities with detailed error reporting
export function safeParseJson<T>(jsonString: string | null, schema: z.ZodType<T>, fallback: T, context?: string): T {
  if (!jsonString) return fallback;
  
  try {
    const parsed = JSON.parse(jsonString);
    const result = schema.safeParse(parsed);
    
    if (result.success) {
      return result.data;
    } else {
      console.warn(`JSON validation failed${context ? ` in ${context}` : ''}:`, {
        input: jsonString,
        errors: result.error.issues
      });
      return fallback;
    }
  } catch (parseError) {
    console.warn(`JSON parsing failed${context ? ` in ${context}` : ''}:`, {
      input: jsonString,
      error: parseError instanceof Error ? parseError.message : String(parseError)
    });
    return fallback;
  }
}

// Strict JSON parsing that throws on validation errors
export function strictParseJson<T>(jsonString: string | null, schema: z.ZodType<T>, context: string): T {
  if (!jsonString) {
    throw new Error(`Expected JSON string but got null/empty in ${context}`);
  }
  
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (parseError) {
    throw new Error(`JSON parsing failed in ${context}: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
  }
  
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new ValidationError(`JSON validation failed in ${context}`, result.error);
  }
  
  return result.data;
}

export function safeStringifyJson<T>(data: T, context?: string): string {
  try {
    return JSON.stringify(data);
  } catch (error) {
    console.warn(`JSON stringification failed${context ? ` in ${context}` : ''}:`, {
      data,
      error: error instanceof Error ? error.message : String(error)
    });
    return '{}';
  }
}

// Type guards for database results
export function isDatabaseJob(obj: unknown): obj is DatabaseJob {
  return DatabaseJobSchema.safeParse(obj).success;
}

export function isDatabasePrototype(obj: unknown): obj is DatabasePrototype {
  return DatabasePrototypeSchema.safeParse(obj).success;
}

export function isDatabaseIteration(obj: unknown): obj is DatabaseIteration {
  return DatabaseIterationSchema.safeParse(obj).success;
}

export function isDatabaseState(obj: unknown): obj is DatabaseState {
  return DatabaseStateSchema.safeParse(obj).success;
}

export function isDatabaseCheckpoint(obj: unknown): obj is DatabaseCheckpoint {
  return DatabaseCheckpointSchema.safeParse(obj).success;
}

// Type inference for database schemas
export type DatabaseJob = z.infer<typeof DatabaseJobSchema>;
export type DatabasePrototype = z.infer<typeof DatabasePrototypeSchema>;
export type DatabaseIteration = z.infer<typeof DatabaseIterationSchema>;
export type DatabaseState = z.infer<typeof DatabaseStateSchema>;
export type DatabaseCheckpoint = z.infer<typeof DatabaseCheckpointSchema>;
export type DatabasePrototypeViewport = z.infer<typeof DatabasePrototypeViewportSchema>;

// Raw SQLite result types (before JSON parsing and validation)
export interface RawPrototypeRow {
  id: string;
  title: string;
  description: string;
  thumbnail: string | null;
  tags: string; // JSON string
  viewport: string; // JSON string
  createdAt: number;
  updatedAt: number;
}

export interface RawStateRow {
  id: string;
  iterationId: string;
  stateId: string;
  name: string;
  description: string;
  props: string; // JSON string
}

// Test utilities and mock factories
export class TestDataFactory {
  static createMockJob(overrides: Partial<DatabaseJob> = {}): DatabaseJob {
    return {
      id: `test-job-${Date.now()}`,
      status: 'pending',
      request: 'test command',
      jobType: 'general',
      prototypeId: null,
      parameters: null,
      output: null,
      error: null,
      processPid: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...overrides
    };
  }

  static createMockPrototype(overrides: Partial<DatabasePrototype> = {}): DatabasePrototype {
    return {
      id: `test-proto-${Date.now()}`,
      title: 'Test Prototype',
      description: 'A test prototype',
      thumbnail: null,
      tags: ['test'],
      viewport: {
        responsive: true,
        targetPlatform: 'web'
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...overrides
    };
  }

  static createMockIteration(overrides: Partial<DatabaseIteration> = {}): DatabaseIteration {
    const prototypeId = `test-proto-${Date.now()}`;
    return {
      id: `${prototypeId}_v1`,
      prototypeId,
      version: 'v1',
      title: 'Test Iteration',
      description: 'A test iteration',
      notes: null,
      createdAt: Date.now(),
      ...overrides
    };
  }

  static createMockState(overrides: Partial<DatabaseState> = {}): DatabaseState {
    const iterationId = `test-iteration-${Date.now()}`;
    return {
      id: `${iterationId}_state1`,
      iterationId,
      stateId: 'state1',
      name: 'Test State',
      description: 'A test state',
      props: {},
      ...overrides
    };
  }
}


// Specialized job types
export type JobType = 'general' | 'prototype-create' | 'prototype-iterate' | 'prototype-modify' | 'prototype-feedback' | 'prototype-analyze-states' | 'prototype-list';

