export interface PrototypeData {
  id: string;
  title: string;
  description?: string;
  component_code: string;
  files?: Record<string, string>;
  files_json?: string;
  created_at: string;
  updated_at: string;
}

export interface StreamEvent {
  type: 'output' | 'error' | 'complete' | 'failed';
  message?: string;
  id?: string;
  error?: string;
}

export class SimpleApiClient {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  async createPrototype(idea: string, onUpdate: (event: StreamEvent) => void): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/prototypes/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return this.handleSSE(response, onUpdate);
  }

  async modifyPrototype(id: string, command: string, onUpdate: (event: StreamEvent) => void): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}/modify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    await this.handleSSE(response, onUpdate);
  }

  private async handleSSE(response: Response, onUpdate: (event: StreamEvent) => void): Promise<string> {
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let prototypeId = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data.trim()) {
              try {
                const parsed = JSON.parse(data);
                
                if (parsed.type === 'complete' && parsed.id) {
                  prototypeId = parsed.id;
                  onUpdate({ type: 'complete', id: parsed.id });
                } else if (parsed.type === 'failed') {
                  onUpdate({ type: 'failed', error: parsed.error || 'Unknown error' });
                } else if (parsed.type === 'error') {
                  onUpdate({ type: 'error', message: parsed.message || data });
                } else {
                  // Handle raw output or other message types
                  onUpdate({ type: 'output', message: data });
                }
              } catch (e) {
                // Handle non-JSON data as raw output
                onUpdate({ type: 'output', message: data });
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return prototypeId;
  }

  async getAllPrototypes(): Promise<PrototypeData[]> {
    const response = await fetch(`${this.baseUrl}/api/prototypes`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getPrototype(id: string): Promise<PrototypeData> {
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}`);
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Prototype not found');
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  async getPrototypeHistory(id: string): Promise<any[]> {
    const response = await fetch(`${this.baseUrl}/api/prototypes/${id}/history`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }
}

// Export singleton instance
export const apiClient = new SimpleApiClient();