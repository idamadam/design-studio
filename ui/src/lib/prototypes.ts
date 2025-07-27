// Import types from shared types package
import {
  Prototype,
  Iteration,
  PrototypeState,
  PrototypeViewport
} from './types';
import { apiClient, handleAPIError } from './api-client';

// Cache for prototype data to avoid repeated API calls
const prototypeCache = new Map<string, { data: Prototype; timestamp: number }>();
const prototypesListCache: { data: Prototype[] | null; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Helper function to check if cache is valid
function isCacheValid(timestamp: number): boolean {
  return Date.now() - timestamp < CACHE_DURATION;
}

// Helper function to invalidate cache
function invalidateCache(): void {
  prototypeCache.clear();
  prototypesListCache.data = null;
  prototypesListCache.timestamp = 0;
}

// Prototype functions - now API-based with caching
export async function getPrototype(id: string): Promise<Prototype | undefined> {
  try {
    // Check cache first
    const cached = prototypeCache.get(id);
    if (cached && isCacheValid(cached.timestamp)) {
      return cached.data;
    }

    // Fetch from API
    const prototype = await apiClient.getPrototype(id);
    
    // Cache the result
    prototypeCache.set(id, { data: prototype, timestamp: Date.now() });
    
    return prototype;
  } catch (error) {
    console.error(`Failed to fetch prototype ${id}:`, handleAPIError(error));
    return undefined;
  }
}

export async function getAllPrototypes(): Promise<Prototype[]> {
  try {
    // Check cache first
    if (prototypesListCache.data && isCacheValid(prototypesListCache.timestamp)) {
      return prototypesListCache.data;
    }

    // Fetch from API
    const prototypes = await apiClient.getPrototypes();
    
    // Sort by update date (most recent first)
    const sortedPrototypes = prototypes.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    // Cache the result
    prototypesListCache.data = sortedPrototypes;
    prototypesListCache.timestamp = Date.now();
    
    return sortedPrototypes;
  } catch (error) {
    console.error('Failed to fetch prototypes:', handleAPIError(error));
    return [];
  }
}

export async function getPrototypesByTag(tag: string): Promise<Prototype[]> {
  try {
    const prototypes = await getAllPrototypes();
    return prototypes.filter(p => p.tags.includes(tag));
  } catch (error) {
    console.error(`Failed to fetch prototypes by tag ${tag}:`, handleAPIError(error));
    return [];
  }
}

export async function deletePrototype(id: string): Promise<boolean> {
  try {
    await apiClient.deletePrototype(id);
    
    // Invalidate cache
    prototypeCache.delete(id);
    invalidateCache();
    
    return true;
  } catch (error) {
    console.error(`Failed to delete prototype ${id}:`, handleAPIError(error));
    return false;
  }
}

// Iteration functions - now API-based
export async function getIteration(prototypeId: string, version: string): Promise<Iteration | undefined> {
  try {
    const iteration = await apiClient.getIteration(prototypeId, version);
    return iteration;
  } catch (error) {
    console.error(`Failed to fetch iteration ${prototypeId}/${version}:`, handleAPIError(error));
    return undefined;
  }
}

export async function getAllIterations(prototypeId: string): Promise<Iteration[]> {
  try {
    const iterations = await apiClient.getIterations(prototypeId);
    
    // Sort by creation date (most recent first)
    return iterations.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error(`Failed to fetch iterations for ${prototypeId}:`, handleAPIError(error));
    return [];
  }
}

export async function deleteIteration(prototypeId: string, version: string): Promise<boolean> {
  try {
    await apiClient.deleteIteration(prototypeId, version);
    
    // Invalidate prototype cache since iteration data may be embedded
    prototypeCache.delete(prototypeId);
    invalidateCache();
    
    return true;
  } catch (error) {
    console.error(`Failed to delete iteration ${prototypeId}/${version}:`, handleAPIError(error));
    return false;
  }
}

export async function getLatestIteration(prototypeId: string): Promise<Iteration | undefined> {
  try {
    const iterations = await getAllIterations(prototypeId);
    return iterations.length > 0 ? iterations[0] : undefined;
  } catch (error) {
    console.error(`Failed to fetch latest iteration for ${prototypeId}:`, handleAPIError(error));
    return undefined;
  }
}

export async function getCurrentPrototype(prototypeId: string): Promise<Iteration | undefined> {
  try {
    // Try to get current.tsx iteration directly
    const currentIteration = await apiClient.getIteration(prototypeId, 'current');
    return currentIteration;
  } catch (error) {
    console.error(`Failed to fetch current prototype for ${prototypeId}:`, handleAPIError(error));
    
    // Fallback to latest iteration if current.tsx doesn't exist yet
    try {
      const latestIteration = await getLatestIteration(prototypeId);
      return latestIteration;
    } catch (fallbackError) {
      console.error(`Failed to fetch fallback iteration for ${prototypeId}:`, handleAPIError(fallbackError));
      return undefined;
    }
  }
}

// Job-based operations for prototype creation and modification
export async function createPrototype(idea: string): Promise<string | null> {
  try {
    const job = await apiClient.createPrototype(idea);
    
    // Invalidate cache to ensure fresh data on next fetch
    invalidateCache();
    
    return job.id;
  } catch (error) {
    console.error('Failed to create prototype:', handleAPIError(error));
    return null;
  }
}

export async function iteratePrototype(
  prototypeId: string, 
  feedback: string, 
  version: string, 
  createNewIteration = false
): Promise<string | null> {
  try {
    const job = await apiClient.iteratePrototype(prototypeId, feedback, version, createNewIteration);
    
    // Invalidate cache to ensure fresh data on next fetch
    prototypeCache.delete(prototypeId);
    invalidateCache();
    
    return job.id;
  } catch (error) {
    console.error(`Failed to iterate prototype ${prototypeId}:`, handleAPIError(error));
    return null;
  }
}

export async function modifyPrototype(
  prototypeId: string, 
  changes: Record<string, unknown>, 
  version?: string
): Promise<string | null> {
  try {
    const job = await apiClient.modifyPrototype(prototypeId, changes, version);
    
    // Invalidate cache to ensure fresh data on next fetch
    prototypeCache.delete(prototypeId);
    invalidateCache();
    
    return job.id;
  } catch (error) {
    console.error(`Failed to modify prototype ${prototypeId}:`, handleAPIError(error));
    return null;
  }
}

// Checkpoint functions - new addition for checkpoint system
export async function getCheckpoints(prototypeId: string): Promise<any[]> {
  try {
    const checkpoints = await apiClient.getCheckpoints(prototypeId);
    return checkpoints;
  } catch (error) {
    console.error(`Failed to fetch checkpoints for ${prototypeId}:`, handleAPIError(error));
    return [];
  }
}

export async function getCheckpointCount(prototypeId: string): Promise<number> {
  try {
    const checkpoints = await getCheckpoints(prototypeId);
    return checkpoints.length;
  } catch (error) {
    console.error(`Failed to get checkpoint count for ${prototypeId}:`, handleAPIError(error));
    return 0;
  }
}

export async function restoreCheckpoint(prototypeId: string, checkpointFilename: string): Promise<boolean> {
  try {
    await apiClient.restoreCheckpoint(prototypeId, checkpointFilename);
    
    // Invalidate cache to ensure fresh data on next fetch
    prototypeCache.delete(prototypeId);
    invalidateCache();
    
    return true;
  } catch (error) {
    console.error(`Failed to restore checkpoint ${checkpointFilename} for ${prototypeId}:`, handleAPIError(error));
    return false;
  }
}

// Synchronous versions for backward compatibility (will be deprecated)
// These functions return cached data if available, undefined otherwise
export function getPrototypeSync(id: string): Prototype | undefined {
  const cached = prototypeCache.get(id);
  if (cached && isCacheValid(cached.timestamp)) {
    return cached.data;
  }
  return undefined;
}

export function getAllPrototypesSync(): Prototype[] {
  if (prototypesListCache.data && isCacheValid(prototypesListCache.timestamp)) {
    return prototypesListCache.data;
  }
  return [];
}

// Cache management functions
export function clearPrototypeCache(): void {
  invalidateCache();
}

export function preloadPrototypes(): Promise<Prototype[]> {
  return getAllPrototypes();
}

export function preloadPrototype(id: string): Promise<Prototype | undefined> {
  return getPrototype(id);
}