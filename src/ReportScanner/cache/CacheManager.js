import * as crypto from 'crypto';
export class CacheManager {
    constructor() {
        this.defaultTTL = 5 * 60 * 1000; // 5 minutes default
        this.maxCacheSize = 100 * 1024 * 1024; // 100MB max cache size
        this.currentCacheSize = 0;
        this.cache = new Map();
        this.startCleanupInterval();
    }
    static getInstance() {
        if (!CacheManager.instance) {
            CacheManager.instance = new CacheManager();
        }
        return CacheManager.instance;
    }
    startCleanupInterval() {
        // Clean up expired entries every minute
        setInterval(() => {
            this.cleanup();
        }, 60 * 1000);
    }
    cleanup() {
        const now = Date.now();
        const keysToDelete = [];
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
    estimateSize(data) {
        // Rough estimation of object size in memory
        return JSON.stringify(data).length * 2; // 2 bytes per character
    }
    set(key, data, ttl, hash) {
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
        const entry = {
            data,
            timestamp: Date.now(),
            ttl: ttl || this.defaultTTL,
            hash
        };
        this.cache.set(key, entry);
        this.currentCacheSize += entrySize;
        console.log(`Cache set: ${key} (size: ${(entrySize / 1024).toFixed(2)}KB, total: ${(this.currentCacheSize / 1024 / 1024).toFixed(2)}MB)`);
    }
    get(key) {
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
        return entry.data;
    }
    getWithHash(key, currentHash) {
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
        return this.get(key);
    }
    delete(key) {
        const entry = this.cache.get(key);
        if (entry) {
            this.currentCacheSize -= this.estimateSize(entry.data);
            this.cache.delete(key);
            console.log(`Cache delete: ${key}`);
        }
    }
    clear() {
        this.cache.clear();
        this.currentCacheSize = 0;
        console.log('Cache cleared');
    }
    invalidatePattern(pattern) {
        const regex = new RegExp(pattern);
        const keysToDelete = [];
        this.cache.forEach((_, key) => {
            if (regex.test(key)) {
                keysToDelete.push(key);
            }
        });
        keysToDelete.forEach(key => this.delete(key));
        console.log(`Cache invalidated ${keysToDelete.length} entries matching pattern: ${pattern}`);
    }
    evictOldestEntries(requiredSpace) {
        const entries = Array.from(this.cache.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp);
        let freedSpace = 0;
        for (const [key, entry] of entries) {
            if (freedSpace >= requiredSpace)
                break;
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
    static generateHash(data) {
        return crypto.createHash('md5').update(data).digest('hex');
    }
}
export const cacheManager = CacheManager.getInstance();
