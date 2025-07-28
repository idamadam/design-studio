/**
 * Secure secret store for WebContainer API keys
 * Stores secrets in memory only, with automatic cleanup
 */
export class SecretStore {
  private static instance: SecretStore;
  private secrets = new Map<string, { value: string; expires: number }>();
  private cleanupInterval: NodeJS.Timeout;

  private constructor() {
    // Auto-cleanup expired secrets every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60000);
  }

  static getInstance(): SecretStore {
    if (!SecretStore.instance) {
      SecretStore.instance = new SecretStore();
    }
    return SecretStore.instance;
  }

  /**
   * Store a secret with automatic expiration
   * @param key Secret identifier
   * @param value Secret value
   * @param ttlMs Time to live in milliseconds (default: 1 hour)
   */
  setSecret(key: string, value: string, ttlMs: number = 3600000): void {
    if (!key || !value) {
      throw new Error('Key and value are required');
    }

    this.secrets.set(key, {
      value,
      expires: Date.now() + ttlMs
    });

    console.log(`Secret '${key}' stored with ${ttlMs/1000}s TTL`);
  }

  /**
   * Retrieve a secret if it hasn't expired
   * @param key Secret identifier
   * @returns Secret value or undefined if not found/expired
   */
  getSecret(key: string): string | undefined {
    const secret = this.secrets.get(key);
    
    if (!secret) {
      return undefined;
    }

    if (Date.now() > secret.expires) {
      this.secrets.delete(key);
      console.log(`Secret '${key}' expired and removed`);
      return undefined;
    }

    return secret.value;
  }

  /**
   * Check if a secret exists and is valid
   * @param key Secret identifier
   * @returns True if secret exists and hasn't expired
   */
  hasSecret(key: string): boolean {
    return this.getSecret(key) !== undefined;
  }

  /**
   * Remove a specific secret
   * @param key Secret identifier
   */
  removeSecret(key: string): void {
    const existed = this.secrets.delete(key);
    if (existed) {
      console.log(`Secret '${key}' manually removed`);
    }
  }

  /**
   * Clear all secrets
   */
  clearAll(): void {
    const count = this.secrets.size;
    this.secrets.clear();
    console.log(`Cleared ${count} secrets`);
  }

  /**
   * Get secrets formatted for environment variables
   * @returns Object with secret key-value pairs
   */
  getSecretsForEnv(): Record<string, string> {
    const env: Record<string, string> = {};
    
    for (const [key, secret] of this.secrets.entries()) {
      if (Date.now() <= secret.expires) {
        env[key] = secret.value;
      }
    }
    
    return env;
  }

  /**
   * Validate API key format (basic validation)
   * @param apiKey The API key to validate
   * @returns True if format appears valid
   */
  static validateApiKey(apiKey: string): boolean {
    if (!apiKey || typeof apiKey !== 'string') {
      return false;
    }

    // Basic Anthropic API key format validation
    // Anthropic keys typically start with 'sk-ant-' and have specific length
    const anthropicKeyPattern = /^sk-ant-[a-zA-Z0-9_-]{95,105}$/;
    
    return anthropicKeyPattern.test(apiKey);
  }

  /**
   * Clean up expired secrets
   */
  private cleanup(): void {
    const before = this.secrets.size;
    const now = Date.now();
    
    for (const [key, secret] of this.secrets.entries()) {
      if (now > secret.expires) {
        this.secrets.delete(key);
      }
    }
    
    const removed = before - this.secrets.size;
    if (removed > 0) {
      console.log(`Cleaned up ${removed} expired secrets`);
    }
  }

  /**
   * Cleanup on page unload
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.clearAll();
  }
}

// Auto-cleanup on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    SecretStore.getInstance().destroy();
  });
}

// Export singleton instance
export const secretStore = SecretStore.getInstance();