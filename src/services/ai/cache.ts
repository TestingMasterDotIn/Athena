import { AIResponse, CachedResponse, AIMessage, AICompletionOptions } from './types';

export class AIResponseCache {
  private cache: Map<string, CachedResponse>;
  private defaultTTL: number;

  constructor(defaultTTL: number = 3600000) { // 1 hour default
    this.cache = new Map();
    this.defaultTTL = defaultTTL;
    this.startCleanupInterval();
  }

  private async generateKey(messages: AIMessage[], options?: AICompletionOptions): Promise<string> {
    const data = JSON.stringify({ messages, options });
    
    // Use Web Crypto API for browser compatibility
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const dataBuffer = encoder.encode(data);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', dataBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    }
    
    // Fallback to simple hash for environments without Web Crypto API
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(36);
  }

  async getCachedOrFetch(
    messages: AIMessage[],
    options: AICompletionOptions,
    apiCall: () => Promise<AIResponse>,
    ttl?: number
  ): Promise<AIResponse> {
    const cacheKey = await this.generateKey(messages, options);
    const cached = this.cache.get(cacheKey);

    if (cached && !this.isExpired(cached, ttl || this.defaultTTL)) {
      console.log('Cache hit for key:', cacheKey.substring(0, 8));
      return cached.response;
    }

    console.log('Cache miss, fetching from API');
    const response = await apiCall();
    
    this.cache.set(cacheKey, {
      response,
      timestamp: Date.now(),
      cacheKey
    });

    return response;
  }

  private isExpired(cached: CachedResponse, ttl: number): boolean {
    return Date.now() - cached.timestamp > ttl;
  }

  private startCleanupInterval(): void {
    setInterval(() => {
      this.cleanup();
    }, 600000); // Clean up every 10 minutes
  }

  private cleanup(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    this.cache.forEach((value, key) => {
      if (this.isExpired(value, this.defaultTTL)) {
        expiredKeys.push(key);
      }
    });

    expiredKeys.forEach(key => this.cache.delete(key));
    
    if (expiredKeys.length > 0) {
      console.log(`Cleaned up ${expiredKeys.length} expired cache entries`);
    }
  }

  clear(): void {
    this.cache.clear();
  }

  getSize(): number {
    return this.cache.size;
  }

  getStats(): { size: number; hits: number; misses: number } {
    return {
      size: this.cache.size,
      hits: 0, // Would need to track this
      misses: 0 // Would need to track this
    };
  }
}