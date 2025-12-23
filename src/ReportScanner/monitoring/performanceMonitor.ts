import { Request, Response } from 'express';
import * as os from 'os';
import { performance } from 'perf_hooks';
import { cacheManager } from '../cache/CacheManager';
import { backgroundProcessor } from '../services/BackgroundProcessor';
import { parallelProcessor } from '../services/ParallelProcessorService';
import { fileWatcherService } from '../services/FileWatcherService';

interface PerformanceMetric {
  timestamp: number;
  value: number;
  label?: string;
}

interface APIMetrics {
  endpoint: string;
  method: string;
  count: number;
  totalTime: number;
  averageTime: number;
  minTime: number;
  maxTime: number;
  lastCalled: Date;
  errors: number;
}

class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: Map<string, PerformanceMetric[]> = new Map();
  private apiMetrics: Map<string, APIMetrics> = new Map();
  private maxMetricsHistory = 1000;
  private startTime = Date.now();

  private constructor() {
    this.startCollecting();
  }

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  private startCollecting(): void {
    // Collect system metrics every 10 seconds
    setInterval(() => {
      this.collectSystemMetrics();
    }, 10000);

    console.log('Performance monitoring started');
  }

  private collectSystemMetrics(): void {
    const timestamp = Date.now();

    // CPU usage
    const cpus = os.cpus();
    const cpuUsage = cpus.reduce((acc, cpu) => {
      const total = Object.values(cpu.times).reduce((a, b) => a + b, 0);
      const idle = cpu.times.idle;
      return acc + ((total - idle) / total) * 100;
    }, 0) / cpus.length;

    this.addMetric('cpu_usage', cpuUsage, timestamp);

    // Memory usage
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const memUsage = ((totalMem - freeMem) / totalMem) * 100;

    this.addMetric('memory_usage', memUsage, timestamp);
    this.addMetric('memory_used_mb', (totalMem - freeMem) / 1024 / 1024, timestamp);

    // Process memory
    const processMemory = process.memoryUsage();
    this.addMetric('process_heap_used_mb', processMemory.heapUsed / 1024 / 1024, timestamp);
    this.addMetric('process_rss_mb', processMemory.rss / 1024 / 1024, timestamp);

    // Event loop lag (approximation)
    const start = performance.now();
    setImmediate(() => {
      const lag = performance.now() - start;
      this.addMetric('event_loop_lag_ms', lag, timestamp);
    });
  }

  private addMetric(name: string, value: number, timestamp?: number): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }

    const metrics = this.metrics.get(name)!;
    metrics.push({
      timestamp: timestamp || Date.now(),
      value
    });

    // Limit history size
    if (metrics.length > this.maxMetricsHistory) {
      metrics.shift();
    }
  }

  recordAPICall(
    endpoint: string,
    method: string,
    duration: number,
    error: boolean = false
  ): void {
    const key = `${method}:${endpoint}`;
    
    if (!this.apiMetrics.has(key)) {
      this.apiMetrics.set(key, {
        endpoint,
        method,
        count: 0,
        totalTime: 0,
        averageTime: 0,
        minTime: Infinity,
        maxTime: 0,
        lastCalled: new Date(),
        errors: 0
      });
    }

    const metric = this.apiMetrics.get(key)!;
    metric.count++;
    metric.totalTime += duration;
    metric.averageTime = metric.totalTime / metric.count;
    metric.minTime = Math.min(metric.minTime, duration);
    metric.maxTime = Math.max(metric.maxTime, duration);
    metric.lastCalled = new Date();
    
    if (error) {
      metric.errors++;
    }
  }

  getMetrics(name?: string): PerformanceMetric[] | Map<string, PerformanceMetric[]> {
    if (name) {
      return this.metrics.get(name) || [];
    }
    return this.metrics;
  }

  getAPIMetrics(): APIMetrics[] {
    return Array.from(this.apiMetrics.values())
      .sort((a, b) => b.count - a.count);
  }

  getSystemStatus(): any {
    const uptime = Date.now() - this.startTime;
    const cpuMetrics = this.metrics.get('cpu_usage') || [];
    const memMetrics = this.metrics.get('memory_usage') || [];
    
    return {
      uptime,
      uptimeHuman: this.formatUptime(uptime),
      system: {
        platform: os.platform(),
        arch: os.arch(),
        nodeVersion: process.version,
        cpus: os.cpus().length,
        totalMemoryMB: os.totalmem() / 1024 / 1024,
        freeMemoryMB: os.freemem() / 1024 / 1024
      },
      current: {
        cpuUsage: cpuMetrics[cpuMetrics.length - 1]?.value || 0,
        memoryUsage: memMetrics[memMetrics.length - 1]?.value || 0,
        processMemoryMB: process.memoryUsage().heapUsed / 1024 / 1024,
        connections: 0 // Will be updated when WebSocket is integrated
      },
      services: {
        cache: cacheManager.getStats(),
        backgroundProcessor: backgroundProcessor.getStats(),
        parallelProcessor: parallelProcessor.getStats(),
        fileWatcher: {
          isRunning: fileWatcherService.isRunning(),
          path: fileWatcherService.getWatchPath()
        }
      }
    };
  }

  private formatUptime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  reset(): void {
    this.metrics.clear();
    this.apiMetrics.clear();
    console.log('Performance metrics reset');
  }
}

// Singleton instance
export const performanceMonitor = PerformanceMonitor.getInstance();

// Express middleware for API monitoring
export function apiMonitoringMiddleware(req: Request, res: Response, next: Function) {
  const start = performance.now();
  const originalSend = res.send.bind(res);
  const originalJson = res.json.bind(res);

  const recordMetric = () => {
    const duration = performance.now() - start;
    const error = res.statusCode >= 400;
    performanceMonitor.recordAPICall(req.path, req.method, duration, error);
  };

  res.send = function(data: any) {
    recordMetric();
    return originalSend(data);
  };

  res.json = function(data: any) {
    recordMetric();
    return originalJson(data);
  };

  next();
}

// API endpoints for monitoring
export function getPerformanceMetrics(req: Request, res: Response) {
  const metric = req.query.metric as string;
  
  if (metric) {
    const data = performanceMonitor.getMetrics(metric);
    res.json({ metric, data });
  } else {
    const allMetrics: any = {};
    const metricsMap = performanceMonitor.getMetrics() as Map<string, PerformanceMetric[]>;
    
    metricsMap.forEach((value, key) => {
      allMetrics[key] = value;
    });
    
    res.json(allMetrics);
  }
}

export function getAPIMetrics(req: Request, res: Response) {
  const metrics = performanceMonitor.getAPIMetrics();
  const summary = {
    totalEndpoints: metrics.length,
    totalCalls: metrics.reduce((sum, m) => sum + m.count, 0),
    totalErrors: metrics.reduce((sum, m) => sum + m.errors, 0),
    averageResponseTime: metrics.length > 0
      ? metrics.reduce((sum, m) => sum + m.averageTime, 0) / metrics.length
      : 0,
    metrics
  };
  
  res.json(summary);
}

export function getSystemStatus(req: Request, res: Response) {
  const status = performanceMonitor.getSystemStatus();
  res.json(status);
}

export function getHealthCheck(req: Request, res: Response) {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      cache: cacheManager.getStats().entries > 0 ? 'operational' : 'empty',
      backgroundProcessor: backgroundProcessor.getStats().uptime > 0 ? 'operational' : 'down',
      fileWatcher: fileWatcherService.isRunning() ? 'operational' : 'stopped',
      parallelProcessor: parallelProcessor.getStats().workers > 0 ? 'operational' : 'down'
    },
    metrics: {
      uptime: performanceMonitor.getSystemStatus().uptimeHuman,
      cacheHitRate: 0, // Would need to implement cache hit tracking
      processingQueueLength: backgroundProcessor.getStats().queueLength
    }
  };
  
  // Determine overall health
  const serviceStatuses = Object.values(health.services);
  if (serviceStatuses.some(s => s === 'down')) {
    health.status = 'degraded';
    res.status(503);
  } else if (serviceStatuses.some(s => s === 'stopped' || s === 'empty')) {
    health.status = 'warning';
  }
  
  res.json(health);
}