export interface RunContext {
  version_number: number;
  prompt: string;
  success: boolean;
  final_response: string;
}

export interface ContextData {
  originRun: RunContext | null;
  recentRuns: RunContext[];
  totalVersions: number;
  estimatedTokens: number;
}

export class ContextManager {
  private readonly contextWindowSize: number;
  
  constructor() {
    this.contextWindowSize = parseInt(process.env.CONTEXT_WINDOW_SIZE || '15');
  }

  async getContextData(prototypeId: string): Promise<ContextData | null> {
    try {
      // Follow existing pattern: instantiate database locally
      const { SimpleDatabase } = await import('../simple-database');
      const db = new SimpleDatabase(); // Will use DB_PATH env var if set
      
      // Get total version count
      const totalVersions = await db.getVersionCount(prototypeId);
      
      if (totalVersions === 0 || this.contextWindowSize === 0) {
        db.close();
        return null;
      }
      
      // Get the first run (origin story)
      const originRun = await db.getFirstRun(prototypeId);
      
      // Get recent runs with completion summaries (reverse chronological - newest first)
      const recentRuns = await db.getRecentRunsForContext(prototypeId, this.contextWindowSize);
      
      // Estimate token count for logging
      const contextSize = JSON.stringify({ originRun, recentRuns }).length;
      const estimatedTokens = Math.ceil(contextSize / 3.3); // Rough estimation: ~3.3 chars per token
      
      if (process.env.NODE_ENV !== 'test') {
        console.log(`📚 [Context] Loaded context: estimated ${estimatedTokens} tokens for prototype ${prototypeId} (${totalVersions} total versions, ${recentRuns.length} recent)`);
      }
      
      // Close database connection
      db.close();
      
      return {
        originRun,
        recentRuns, // Already in reverse chronological order (newest first)
        totalVersions,
        estimatedTokens
      };
    } catch (error) {
      // Graceful degradation - log error but don't throw
      console.error('❌ [Context] Failed to fetch context for prototype', prototypeId, ':', error);
      return null;
    }
  }
}