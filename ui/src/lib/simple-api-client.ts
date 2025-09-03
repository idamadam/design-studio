export interface PrototypeData {
  id: string;
  title: string;
  description?: string;
  current_version_id: string;
  version_count: number;
  version_ids: string;
  files_json?: string;
  files?: Record<string, string>;
  compiled_js?: string;
  compiled_css?: string;
  design_system?: string;
  created_at: string;
  updated_at: string;
  last_modified?: string;
  last_prompt?: string;
}

export interface PrototypeFiles {
  id: string;
  prototype_id: string;
  prompt: string;
  files_json: string;
  files: Record<string, string>;
  created_at: string;
}

export interface VersionMetadata {
  id: string;
  version_number: number;
  prompt: string;
  created_at: string;
  is_current: boolean;
}

export interface HistoryMetadata {
  versions: VersionMetadata[];
  total_count: number;
  showing_recent: number;
}

export interface StreamEvent {
  type: 'output' | 'error' | 'complete' | 'failed' | 'connected' | 'compilation_error' | 'compilation_working' | 'compilation_fixing' | 'compilation_retry' | 'compilation_success';
  message?: string;
  id?: string;
  error?: string;
  userMessage?: string;
  technicalDetails?: {
    phase: 'javascript' | 'css';
    message: string;
    file?: string;
    line?: number;
    column?: number;
    text?: string;
  };
}

export interface ConversationVersion {
  id: string;
  version_number: number;
  prompt: string;
  final_response: string | null;
  created_at: string;
  success: boolean;
  is_current: boolean;
  cost?: number;
}

export interface ConversationHistoryData {
  versions: ConversationVersion[];
  has_fallback_versions: boolean;
}

// Logging helpers that are silent during tests
const isTestEnvironment = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
const log = (...args: unknown[]): void => {
  if (!isTestEnvironment) console.log(...args);
};
const warn = (...args: unknown[]): void => {
  if (!isTestEnvironment) console.warn(...args);
};

export interface UserInfo {
  user_id: string;
  prototype_count: number;
  last_activity: string;
}

export class SimpleApiClient {
  private baseUrl: string;
  private getToken: (() => Promise<string | null>) | null = null;
  private masqueradeUserId: string | null = null;

  constructor() {
    // Smart API URL detection
    this.baseUrl = this.getApiUrl();
    
    // Restore masquerade state from localStorage
    if (typeof window !== 'undefined') {
      const savedMasqueradeUserId = localStorage.getItem('masquerade_user_id');
      if (savedMasqueradeUserId && savedMasqueradeUserId !== 'null') {
        this.masqueradeUserId = savedMasqueradeUserId;
        log(`🎭 Restored masquerade state: ${savedMasqueradeUserId}`);
      }
    }
  }

  // Set the token provider function (will be called from React components)
  setTokenProvider(tokenProvider: (() => Promise<string | null>) | null) {
    this.getToken = tokenProvider;
  }

  // Masquerading functionality
  setMasqueradeUser(userId: string | null) {
    this.masqueradeUserId = userId;
    
    // Persist masquerade state to localStorage
    if (typeof window !== 'undefined') {
      if (userId) {
        localStorage.setItem('masquerade_user_id', userId);
      } else {
        localStorage.removeItem('masquerade_user_id');
      }
    }
    
    log(`🎭 ${userId ? `Now masquerading as: ${userId}` : 'Stopped masquerading'}`);
  }

  getMasqueradeUser(): string | null {
    return this.masqueradeUserId;
  }

  isMasquerading(): boolean {
    return this.masqueradeUserId !== null;
  }

  // Helper to add masquerade parameter to URLs
  private addMasqueradeParam(url: string): string {
    if (!this.masqueradeUserId) return url;
    
    const urlObj = new URL(url, this.baseUrl);
    urlObj.searchParams.set('as_user', this.masqueradeUserId);
    return urlObj.toString();
  }

  private getApiUrl(): string {
    // Use environment variable if explicitly set
    if (process.env.NEXT_PUBLIC_API_URL) {
      log(`🔧 Using API URL from environment: ${process.env.NEXT_PUBLIC_API_URL}`);
      return process.env.NEXT_PUBLIC_API_URL;
    }

    // Client-side detection for browser environments
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      log(`🔍 Detecting API URL from hostname: ${hostname}`);
      
      // If accessing via localhost/127.0.0.1, use localhost for API
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        const url = 'http://localhost:3001';
        log(`✅ Using localhost API: ${url}`);
        return url;
      }
      
      // If accessing via network IP, use same IP for API
      const url = `http://${hostname}:3001`;
      log(`🌐 Using network API: ${url}`);
      return url;
    }

    // Server-side fallback
    const url = 'http://localhost:3001';
    log(`🖥️ Using server-side fallback: ${url}`);
    return url;
  }

  // Public method to get the base URL for debugging
  getBaseUrl(): string {
    return this.baseUrl;
  }

  // Helper method to create authenticated headers
  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.getToken) {
      try {
        const token = await this.getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      } catch (error) {
        warn('Failed to get authentication token:', error);
        // Don't throw here - let the backend handle the missing auth
      }
    }

    return headers;
  }

  async createPrototype(
    idea: string, 
    onUpdate: (event: StreamEvent) => void, 
    theme?: string, 
    images?: Array<{filename: string; data: string}>
  ): Promise<string> {
    const payload: Record<string, unknown> = { idea, theme: theme || 'default' };
    if (images && images.length > 0) {
      payload.images = images;
    }
    return this.handleWebSocket('create_prototype', payload, onUpdate);
  }

  async modifyPrototype(
    id: string, 
    prompt: string, 
    onUpdate: (event: StreamEvent) => void,
    images?: Array<{filename: string; data: string}>
  ): Promise<void> {
    const payload: Record<string, unknown> = { prototypeId: id, prompt };
    if (images && images.length > 0) {
      payload.images = images;
    }
    await this.handleWebSocket('modify_prototype', payload, onUpdate);
  }

  /**
   * Retry prototype with error context for intelligent fixes
   */
  async retryWithError(prototypeId: string, errorContext: Record<string, unknown>, onUpdate: (event: StreamEvent) => void): Promise<void> {
    await this.handleWebSocket('retry_with_error', { prototypeId, errorContext }, onUpdate);
  }

  private async handleWebSocket(messageType: string, payload: Record<string, unknown>, onUpdate: (event: StreamEvent) => void): Promise<string> {
    return new Promise((resolve, reject) => {
      const wsUrl = this.baseUrl.replace('http', 'ws');
      const ws = new WebSocket(wsUrl);
      let prototypeId = '';
      let messageCount = 0;

      log('🔌 [WS] Starting WebSocket connection to:', wsUrl);

      ws.onopen = async () => {
        log('🔌 [WS] WebSocket connected');
        // Get auth token and include in message
        const token = this.getToken ? await this.getToken() : null;
        const message = { type: messageType, ...payload };
        if (token) {
          (message as Record<string, unknown>).token = token;
        }
        ws.send(JSON.stringify(message));
      };

      ws.onmessage = (event) => {
        try {
          messageCount++;
          log(`📨 [WS] Message #${messageCount}:`, event.data.substring(0, 100) + (event.data.length > 100 ? '...' : ''));
          
          const parsed = JSON.parse(event.data);
          
          if (parsed.type === 'complete' && parsed.id) {
            prototypeId = parsed.id;
            onUpdate({ type: 'complete', id: parsed.id });
            ws.close();
            resolve(parsed.id);
          } else if (parsed.type === 'failed') {
            onUpdate({ type: 'failed', error: parsed.error || 'Unknown error' });
            ws.close();
            reject(new Error(parsed.error || 'Process failed'));
          } else if (parsed.type === 'error') {
            onUpdate({ type: 'error', message: parsed.message || parsed.error || 'Unknown error' });
            ws.close();
            reject(new Error(parsed.message || parsed.error || 'Unknown error'));
          } else if (parsed.type === 'compilation_error') {
            // Pass compilation errors through to the UI
            onUpdate({ 
              type: 'compilation_error', 
              userMessage: parsed.userMessage,
              technicalDetails: parsed.technicalDetails 
            });
            // Don't close WebSocket - user can retry
          } else if (parsed.type === 'compilation_working') {
            // Pass compilation working messages through with full structure
            onUpdate({
              type: 'compilation_working',
              message: parsed.message,
              userMessage: parsed.userMessage,
              technicalDetails: parsed.technicalDetails
            });
          } else if (parsed.type === 'compilation_fixing') {
            // Pass compilation fixing messages through with full structure
            onUpdate({
              type: 'compilation_fixing',
              message: parsed.message,
              userMessage: parsed.userMessage,
              technicalDetails: parsed.technicalDetails
            });
          } else if (parsed.type === 'compilation_retry') {
            // Pass compilation retry messages through with full structure
            onUpdate({
              type: 'compilation_retry',
              message: parsed.message,
              userMessage: parsed.userMessage,
              technicalDetails: parsed.technicalDetails
            });
          } else if (parsed.type === 'compilation_success') {
            // Pass compilation success messages through with full structure
            onUpdate({
              type: 'compilation_success',
              message: parsed.message,
              userMessage: parsed.userMessage,
              technicalDetails: parsed.technicalDetails
            });
          } else if (parsed.type === 'connected') {
            // Connection established - log but don't show to user
            log('🔗 [WS] Connection confirmed:', parsed.message);
          } else if (parsed.type === 'output') {
            // Only handle explicitly typed output messages
            onUpdate({ type: 'output', message: parsed.message || event.data });
          } else {
            // For unknown JSON types, treat as output
            onUpdate({ type: 'output', message: event.data });
          }
        } catch {
          // Handle non-JSON data as raw output only if it's not empty
          if (event.data.trim() !== '' && event.data.trim() !== '[DONE]') {
            onUpdate({ type: 'output', message: event.data });
          }
        }
      };

      ws.onerror = (error) => {
        console.error('❌ [WS] WebSocket error:', error);
        reject(new Error('WebSocket connection failed'));
      };

      ws.onclose = (event) => {
        log(`🔌 [WS] WebSocket closed. Code: ${event.code}, Reason: ${event.reason}`);
        if (!prototypeId && event.code !== 1000) {
          reject(new Error('WebSocket connection closed unexpectedly'));
        }
      };
    });
  }

  async getAllPrototypes(): Promise<PrototypeData[]> {
    const headers = await this.getAuthHeaders();
    const url = this.addMasqueradeParam(`${this.baseUrl}/api/prototypes`);
    return this.fetchWithRetry<PrototypeData[]>(url, { headers });
  }

  // Helper method to add retry logic to fetch requests
  private async fetchWithRetry<T>(url: string, options: RequestInit = {}, maxRetries = 2): Promise<T> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        log(`🔄 Attempt ${attempt + 1}/${maxRetries + 1} to fetch: ${url}`);
        
        const response = await fetch(url, {
          ...options,
          headers: {
            'Accept': 'application/json',
            ...options.headers,
          },
        });
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        log(`✅ Fetch successful after ${attempt + 1} attempt(s)`);
        return result;
        
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        warn(`❌ Attempt ${attempt + 1} failed:`, errorMessage);
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // Don't retry on 4xx errors (client errors)
        if (errorMessage.includes('HTTP 4')) {
          throw error;
        }
        
        // Wait before retrying (exponential backoff)
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s...
          log(`⏳ Waiting ${delay}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError || new Error('All retry attempts failed');
  }

  async getPrototype(id: string): Promise<PrototypeData> {
    const headers = await this.getAuthHeaders();
    const url = this.addMasqueradeParam(`${this.baseUrl}/api/prototypes/${id}`);
    const response = await fetch(url, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  // Public method for accessing shared prototypes (no auth required)
  async getPublicPrototype(id: string): Promise<PrototypeData> {
    const response = await fetch(`${this.baseUrl}/api/public/prototypes/${id}`);
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found or is private');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getPrototypeHistory(id: string): Promise<Record<string, unknown>[]> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}/history`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getPrototypeHistoryMetadata(id: string): Promise<HistoryMetadata> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}/history/metadata`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getConversationHistory(id: string): Promise<ConversationHistoryData> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}/conversation-history`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getPrototypeFiles(versionId: string): Promise<PrototypeFiles> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/prototype-files/${versionId}`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype files not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    return {
      ...data,
      files: JSON.parse(data.files_json) // Parse for convenience
    };
  }

  // Helper methods for working with new schema
  getMainComponent(prototype: PrototypeData): string {
    if (prototype.files) {
      return prototype.files['App.tsx'] || 
             prototype.files['src/App.tsx'] || 
             '';
    }
    
    if (prototype.files_json) {
      try {
        const files = JSON.parse(prototype.files_json);
        return files['App.tsx'] || 
               files['src/App.tsx'] || 
               '';
      } catch {
        return '';
      }
    }
    
    return '';
  }

  getFiles(prototype: PrototypeData): Record<string, string> {
    if (prototype.files) {
      return prototype.files;
    }
    
    if (prototype.files_json) {
      try {
        return JSON.parse(prototype.files_json);
      } catch {
        return {};
      }
    }
    
    return {};
  }

  getVersionIds(prototype: PrototypeData): string[] {
    try {
      return JSON.parse(prototype.version_ids || '[]');
    } catch {
      return [];
    }
  }

  // Get compiled modules for modern renderer
  async getCompiledModules(prototypeId: string): Promise<Record<string, string>> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/prototypes/${prototypeId}/compiled`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    return data.modules;
  }

  // Get compiled modules for a specific version (for historical viewing)
  async getCompiledModulesForVersion(versionId: string): Promise<{ modules: Record<string, string>; css: string }> {
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/versions/${versionId}/compiled`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Version not found');
      }
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    return {
      modules: data.modules,
      css: data.css
    };
  }

  // Admin: Get all users for masquerade dropdown (admin only)
  async getAllUsers(): Promise<UserInfo[]> {
    log(`🔐 Getting all users (admin only)`);
    
    const headers = await this.getAuthHeaders();
    const response = await fetch(`${this.baseUrl}/api/admin/users`, {
      headers
    });
    
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication required');
      }
      if (response.status === 403) {
        throw new Error('Admin access required');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const users = await response.json();
    log(`✅ Retrieved ${users.length} users`);
    return users;
  }

  // Health check method for connectivity testing
  async checkHealth(): Promise<{ status: string; timestamp: string }> {
    log(`🏥 Health check to: ${this.baseUrl}/health`);
    
    const response = await fetch(`${this.baseUrl}/health`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error(`Health check failed: HTTP ${response.status} ${response.statusText}`);
    }
    
    const result = await response.json();
    log('✅ Health check successful:', result);
    return result;
  }
}

// Export singleton instance
export const apiClient = new SimpleApiClient();

// Make apiClient available in browser console for debugging
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).apiClient = apiClient;
  log('🔍 Debug: apiClient available in console as window.apiClient');
}