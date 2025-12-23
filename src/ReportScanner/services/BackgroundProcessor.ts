import { EventEmitter } from 'events';
import * as path from 'path';
import * as fs from 'fs';
import { cacheManager } from '../cache/CacheManager';
import { parallelProcessor } from './ParallelProcessorService';

interface ProcessingJob {
  id: string;
  type: 'full-scan' | 'incremental' | 'report-update';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  priority: number;
  data?: any;
  result?: any;
  error?: string;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  retries: number;
  maxRetries: number;
}

interface ProcessingStats {
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  averageProcessingTime: number;
  lastProcessedAt?: Date;
  uptime: number;
}

export class BackgroundProcessor extends EventEmitter {
  private static instance: BackgroundProcessor;
  private jobQueue: ProcessingJob[] = [];
  private activeJobs: Map<string, ProcessingJob> = new Map();
  private completedJobs: Map<string, ProcessingJob> = new Map();
  private isProcessing: boolean = false;
  private processingInterval?: NodeJS.Timeout;
  private stats: ProcessingStats = {
    totalJobs: 0,
    completedJobs: 0,
    failedJobs: 0,
    averageProcessingTime: 0,
    uptime: Date.now()
  };
  private maxConcurrentJobs = 3;
  private maxCompletedJobsHistory = 100;

  private constructor() {
    super();
    this.startProcessor();
  }

  static getInstance(): BackgroundProcessor {
    if (!BackgroundProcessor.instance) {
      BackgroundProcessor.instance = new BackgroundProcessor();
    }
    return BackgroundProcessor.instance;
  }

  private startProcessor(): void {
    // Process jobs every 5 seconds
    this.processingInterval = setInterval(() => {
      this.processNextJob();
    }, 5000);
    
    // Initial scan on startup
    this.scheduleFullScan();
    
    // Schedule periodic full scans every 30 minutes
    setInterval(() => {
      this.scheduleFullScan();
    }, 30 * 60 * 1000);
    
    console.log('Background processor started');
  }

  stopProcessor(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }
    this.isProcessing = false;
    console.log('Background processor stopped');
  }

  private async processNextJob(): Promise<void> {
    // Check if we can process more jobs
    if (this.activeJobs.size >= this.maxConcurrentJobs) {
      return;
    }
    
    // Get next job from queue
    const job = this.getNextJob();
    if (!job) {
      return;
    }
    
    // Mark job as processing
    job.status = 'processing';
    job.startedAt = new Date();
    this.activeJobs.set(job.id, job);
    
    console.log(`Processing job ${job.id} (${job.type})`);
    
    try {
      // Process based on job type
      let result;
      switch (job.type) {
        case 'full-scan':
          result = await this.performFullScan();
          break;
        case 'incremental':
          result = await this.performIncrementalUpdate(job.data);
          break;
        case 'report-update':
          result = await this.updateSingleReport(job.data);
          break;
        default:
          throw new Error(`Unknown job type: ${job.type}`);
      }
      
      // Mark job as completed
      job.status = 'completed';
      job.result = result;
      job.completedAt = new Date();
      
      // Update stats
      this.stats.completedJobs++;
      this.updateAverageProcessingTime(job);
      this.stats.lastProcessedAt = new Date();
      
      // Emit completion event
      this.emit('job-completed', job);
      
      console.log(`Job ${job.id} completed successfully`);
      
    } catch (error: any) {
      // Handle job failure
      job.status = 'failed';
      job.error = error.message;
      job.completedAt = new Date();
      
      console.error(`Job ${job.id} failed:`, error.message);
      
      // Retry if possible
      if (job.retries < job.maxRetries) {
        job.retries++;
        job.status = 'pending';
        this.jobQueue.push(job);
        console.log(`Retrying job ${job.id} (attempt ${job.retries}/${job.maxRetries})`);
      } else {
        this.stats.failedJobs++;
        this.emit('job-failed', job);
      }
    } finally {
      // Remove from active jobs
      this.activeJobs.delete(job.id);
      
      // Add to completed jobs history
      this.addToHistory(job);
    }
  }

  private getNextJob(): ProcessingJob | null {
    if (this.jobQueue.length === 0) {
      return null;
    }
    
    // Sort by priority (higher first) and creation time (older first)
    this.jobQueue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
    
    return this.jobQueue.shift() || null;
  }

  private async performFullScan(): Promise<any> {
    console.log('Performing full scan of all reports...');
    
    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    const scanDir = path.resolve(parentDir, 'AutomationReports');
    
    if (!fs.existsSync(scanDir)) {
      throw new Error('Scan directory does not exist');
    }
    
    // Get all folders
    const folders = fs.readdirSync(scanDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .filter(dirent => dirent.name.includes('TestAutomation'))
      .map(dirent => ({
        path: path.join(scanDir, dirent.name),
        name: dirent.name
      }));
    
    // Process folders in parallel
    const reports = await parallelProcessor.processFolders(folders);
    
    // Calculate aggregated summary
    const summary = {
      totalReports: reports.length,
      totalTests: reports.reduce((sum: number, r: any) => sum + (r.summary?.total || 0), 0),
      totalPassed: reports.reduce((sum: number, r: any) => sum + (r.summary?.passed || 0), 0),
      totalFailed: reports.reduce((sum: number, r: any) => sum + (r.summary?.failed || 0), 0),
      totalBroken: reports.reduce((sum: number, r: any) => sum + (r.summary?.broken || 0), 0),
      totalSkipped: reports.reduce((sum: number, r: any) => sum + (r.summary?.skipped || 0), 0),
      totalDuration: reports.reduce((sum: number, r: any) => sum + (r.summary?.duration || 0), 0),
      projects: [...new Set(reports.map((r: any) => r.projectName))],
      dateRange: {
        earliest: Math.min(...reports.map((r: any) => new Date(r.date).getTime())),
        latest: Math.max(...reports.map((r: any) => new Date(r.date).getTime()))
      }
    };
    
    // Cache the results
    const responseData = {
      success: true,
      reports,
      summary,
      scannedDirectory: scanDir,
      timestamp: new Date().toISOString(),
      cached: false
    };
    
    cacheManager.set('allure-reports-all', responseData, 10 * 60 * 1000); // Cache for 10 minutes
    cacheManager.set('allure-reports-summary', { reports: reports.map((r: any) => ({
      projectName: r.projectName,
      folderName: r.folderName,
      date: r.date,
      runIndex: r.runIndex,
      summary: r.summary
    })), ...summary }, 10 * 60 * 1000);
    
    console.log(`Full scan completed: ${reports.length} reports processed`);
    
    return { reportsProcessed: reports.length, summary };
  }

  private async performIncrementalUpdate(data: any): Promise<any> {
    const { folders } = data;
    console.log(`Performing incremental update for ${folders.length} folders...`);
    
    // Process only the updated folders
    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    const scanDir = path.resolve(parentDir, 'AutomationReports');
    
    const foldersToProcess = folders.map((folderName: string) => ({
      path: path.join(scanDir, folderName),
      name: folderName
    }));
    
    const updatedReports = await parallelProcessor.processFolders(foldersToProcess);
    
    // Update cache with new data
    const cacheKey = 'allure-reports-all';
    const existingData = cacheManager.get(cacheKey);
    
    if (existingData && (existingData as any).reports) {
      // Merge updated reports with existing ones
      const updatedFolderNames = new Set(updatedReports.map((r: any) => r.folderName));
      const mergedReports = [
        ...(existingData as any).reports.filter((r: any) => !updatedFolderNames.has(r.folderName)),
        ...updatedReports
      ];
      
      // Recalculate summary
      const summary = {
        totalReports: mergedReports.length,
        totalTests: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.total || 0), 0),
        totalPassed: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.passed || 0), 0),
        totalFailed: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.failed || 0), 0),
        totalBroken: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.broken || 0), 0),
        totalSkipped: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.skipped || 0), 0),
        totalDuration: mergedReports.reduce((sum: number, r: any) => sum + (r.summary?.duration || 0), 0),
        projects: [...new Set(mergedReports.map((r: any) => r.projectName))],
        dateRange: {
          earliest: Math.min(...mergedReports.map((r: any) => new Date(r.date).getTime())),
          latest: Math.max(...mergedReports.map((r: any) => new Date(r.date).getTime()))
        }
      };
      
      (existingData as any).reports = mergedReports;
      (existingData as any).summary = summary;
      (existingData as any).timestamp = new Date().toISOString();
      
      cacheManager.set(cacheKey, existingData, 10 * 60 * 1000);
    }
    
    console.log(`Incremental update completed: ${updatedReports.length} reports updated`);
    
    return { reportsUpdated: updatedReports.length };
  }

  private async updateSingleReport(data: any): Promise<any> {
    const { reportId } = data;
    console.log(`Updating single report: ${reportId}`);
    
    // Implementation for updating a single report
    // This would be similar to incremental update but for one report
    
    return { reportId, updated: true };
  }

  private updateAverageProcessingTime(job: ProcessingJob): void {
    if (!job.startedAt || !job.completedAt) return;
    
    const processingTime = job.completedAt.getTime() - job.startedAt.getTime();
    const currentAvg = this.stats.averageProcessingTime;
    const totalJobs = this.stats.completedJobs;
    
    this.stats.averageProcessingTime = ((currentAvg * (totalJobs - 1)) + processingTime) / totalJobs;
  }

  private addToHistory(job: ProcessingJob): void {
    this.completedJobs.set(job.id, job);
    
    // Limit history size
    if (this.completedJobs.size > this.maxCompletedJobsHistory) {
      const oldestJob = Array.from(this.completedJobs.values())
        .sort((a, b) => (a.completedAt?.getTime() || 0) - (b.completedAt?.getTime() || 0))[0];
      if (oldestJob) {
        this.completedJobs.delete(oldestJob.id);
      }
    }
  }

  // Public methods
  
  scheduleFullScan(priority: number = 5): string {
    const job: ProcessingJob = {
      id: `full-scan-${Date.now()}`,
      type: 'full-scan',
      status: 'pending',
      priority,
      createdAt: new Date(),
      retries: 0,
      maxRetries: 3
    };
    
    this.jobQueue.push(job);
    this.stats.totalJobs++;
    
    console.log(`Scheduled full scan job: ${job.id}`);
    return job.id;
  }

  scheduleIncrementalUpdate(folders: string[], priority: number = 8): string {
    const job: ProcessingJob = {
      id: `incremental-${Date.now()}`,
      type: 'incremental',
      status: 'pending',
      priority,
      data: { folders },
      createdAt: new Date(),
      retries: 0,
      maxRetries: 2
    };
    
    this.jobQueue.push(job);
    this.stats.totalJobs++;
    
    console.log(`Scheduled incremental update job: ${job.id}`);
    return job.id;
  }

  getJobStatus(jobId: string): ProcessingJob | null {
    return this.activeJobs.get(jobId) || 
           this.completedJobs.get(jobId) || 
           this.jobQueue.find(j => j.id === jobId) || 
           null;
  }

  getStats(): ProcessingStats & { 
    queueLength: number; 
    activeJobs: number;
    completedJobsHistory: number;
  } {
    return {
      ...this.stats,
      queueLength: this.jobQueue.length,
      activeJobs: this.activeJobs.size,
      completedJobsHistory: this.completedJobs.size
    };
  }

  clearQueue(): void {
    this.jobQueue = [];
    console.log('Job queue cleared');
  }

  getQueuedJobs(): ProcessingJob[] {
    return [...this.jobQueue];
  }

  getActiveJobs(): ProcessingJob[] {
    return Array.from(this.activeJobs.values());
  }

  getCompletedJobs(limit: number = 10): ProcessingJob[] {
    return Array.from(this.completedJobs.values())
      .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
      .slice(0, limit);
  }
}

export const backgroundProcessor = BackgroundProcessor.getInstance();