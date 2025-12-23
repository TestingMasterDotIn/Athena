import * as crypto from 'crypto';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  hash?: string;
}

export class CacheManager {
  private static instance: CacheManager;
  private cache: Map<string, CacheEntry<any>>;
  private defaultTTL: number = 5 * 60 * 1000; // 5 minutes default
  private maxCacheSize: number = 100 * 1024 * 1024; // 100MB max cache size
  private currentCacheSize: number = 0;

  private constructor() {
    this.cache = new Map();
    this.startCleanupInterval();
  }

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  private startCleanupInterval(): void {
    // Clean up expired entries every minute
    setInterval(() => {
      this.cleanup();
    }, 60 * 1000);
  }

  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    this.cache.forEach((entry, key) => {
      if (now - entry.timestamp > entry.ttl) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => {
      this.delete(key);
    });

    console.log(`Cache cleanup: removed ${keysToDelete.length} expired entries`);
  }

  private estimateSize(data: any): number {
    // Rough estimation of object size in memory
    return JSON.stringify(data).length * 2; // 2 bytes per character
  }

  set<T>(key: string, data: T, ttl?: number, hash?: string): void {
    const entrySize = this.estimateSize(data);
    
    // Check if adding this entry would exceed max cache size
    if (this.currentCacheSize + entrySize > this.maxCacheSize) {
      // Remove oldest entries until we have space
      this.evictOldestEntries(entrySize);
    }

    // Remove old entry if exists
    if (this.cache.has(key)) {
      const oldEntry = this.cache.get(key);
      this.currentCacheSize -= this.estimateSize(oldEntry?.data);
    }

    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL,
      hash
    };

    this.cache.set(key, entry);
    this.currentCacheSize += entrySize;
    
    console.log(`Cache set: ${key} (size: ${(entrySize / 1024).toFixed(2)}KB, total: ${(this.currentCacheSize / 1024 / 1024).toFixed(2)}MB)`);
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      this.delete(key);
      return null;
    }

    console.log(`Cache hit: ${key}`);
    return entry.data as T;
  }

  getWithHash<T>(key: string, currentHash: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    // Check if hash matches (data hasn't changed)
    if (entry.hash && entry.hash !== currentHash) {
      console.log(`Cache invalidated due to hash mismatch: ${key}`);
      this.delete(key);
      return null;
    }

    return this.get<T>(key);
  }

  delete(key: string): void {
    const entry = this.cache.get(key);
    if (entry) {
      this.currentCacheSize -= this.estimateSize(entry.data);
      this.cache.delete(key);
      console.log(`Cache delete: ${key}`);
    }
  }

  clear(): void {
    this.cache.clear();
    this.currentCacheSize = 0;
    console.log('Cache cleared');
  }

  invalidatePattern(pattern: string): void {
    const regex = new RegExp(pattern);
    const keysToDelete: string[] = [];

    this.cache.forEach((_, key) => {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => this.delete(key));
    console.log(`Cache invalidated ${keysToDelete.length} entries matching pattern: ${pattern}`);
  }

  private evictOldestEntries(requiredSpace: number): void {
    const entries = Array.from(this.cache.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp);

    let freedSpace = 0;
    for (const [key, entry] of entries) {
      if (freedSpace >= requiredSpace) break;
      
      freedSpace += this.estimateSize(entry.data);
      this.delete(key);
    }
  }

  getStats() {
    return {
      entries: this.cache.size,
      sizeBytes: this.currentCacheSize,
      sizeMB: (this.currentCacheSize / 1024 / 1024).toFixed(2),
      maxSizeMB: (this.maxCacheSize / 1024 / 1024).toFixed(2)
    };
  }

  // Generate hash for file system state
  static generateHash(data: string): string {
    return crypto.createHash('md5').update(data).digest('hex');
  }
}

export const cacheManager = CacheManager.getInstance();