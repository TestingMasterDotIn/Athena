import { Request, Response, NextFunction } from 'express';
import * as crypto from 'crypto';

interface ETagCache {
  etag: string;
  data: any;
  timestamp: number;
}

class ETagManager {
  private cache: Map<string, ETagCache> = new Map();
  private maxAge = 5 * 60 * 1000; // 5 minutes

  generateETag(data: any): string {
    const content = typeof data === 'string' ? data : JSON.stringify(data);
    return crypto.createHash('md5').update(content).digest('hex');
  }

  getCached(key: string): ETagCache | null {
    const cached = this.cache.get(key);
    if (!cached) return null;
    
    if (Date.now() - cached.timestamp > this.maxAge) {
      this.cache.delete(key);
      return null;
    }
    
    return cached;
  }

  setCached(key: string, data: any, etag: string): void {
    this.cache.set(key, {
      etag,
      data,
      timestamp: Date.now()
    });
  }

  clearCache(): void {
    this.cache.clear();
  }
}

const etagManager = new ETagManager();

// ETag middleware for caching
export function etagMiddleware(req: Request, res: Response, next: NextFunction) {
  // Only apply to GET requests
  if (req.method !== 'GET') {
    return next();
  }

  // Store the original json method
  const originalJson = res.json.bind(res);
  
  // Override json method to add ETag support
  res.json = function(data: any) {
    // Generate cache key from URL and query params
    const cacheKey = `${req.path}:${JSON.stringify(req.query)}`;
    
    // Check if client has ETag
    const clientETag = req.headers['if-none-match'];
    
    // Generate ETag for response data
    const etag = etagManager.generateETag(data);
    
    // Set ETag header
    res.setHeader('ETag', `"${etag}"`);
    
    // Set cache control headers
    res.setHeader('Cache-Control', 'private, max-age=300'); // 5 minutes
    
    // If client has the same ETag, return 304 Not Modified
    if (clientETag && clientETag === `"${etag}"`) {
      res.status(304).end();
      return res;
    }
    
    // Cache the response
    etagManager.setCached(cacheKey, data, etag);
    
    // Send the response
    return originalJson(data);
  };
  
  next();
}

// Middleware for conditional requests
export function conditionalGetMiddleware(req: Request, res: Response, next: NextFunction) {
  // Only apply to GET requests with If-Modified-Since header
  if (req.method !== 'GET' || !req.headers['if-modified-since']) {
    return next();
  }
  
  const ifModifiedSince = new Date(req.headers['if-modified-since'] as string);
  const cacheKey = `${req.path}:${JSON.stringify(req.query)}`;
  const cached = etagManager.getCached(cacheKey);
  
  if (cached) {
    const lastModified = new Date(cached.timestamp);
    
    if (lastModified <= ifModifiedSince) {
      res.status(304).end();
      return;
    }
  }
  
  next();
}

// Middleware to add cache headers
export function cacheControlMiddleware(options?: {
  maxAge?: number;
  sMaxAge?: number;
  public?: boolean;
  private?: boolean;
  noCache?: boolean;
  noStore?: boolean;
  mustRevalidate?: boolean;
  immutable?: boolean;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') {
      return next();
    }
    
    const directives: string[] = [];
    
    if (options?.public) directives.push('public');
    if (options?.private) directives.push('private');
    if (options?.noCache) directives.push('no-cache');
    if (options?.noStore) directives.push('no-store');
    if (options?.mustRevalidate) directives.push('must-revalidate');
    if (options?.immutable) directives.push('immutable');
    if (options?.maxAge !== undefined) directives.push(`max-age=${options.maxAge}`);
    if (options?.sMaxAge !== undefined) directives.push(`s-maxage=${options.sMaxAge}`);
    
    if (directives.length > 0) {
      res.setHeader('Cache-Control', directives.join(', '));
    }
    
    next();
  };
}

// Export the manager for external use
export { etagManager };