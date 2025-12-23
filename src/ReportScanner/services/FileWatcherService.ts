import * as chokidar from 'chokidar';
import * as path from 'path';
import * as fs from 'fs';
import { cacheManager } from '../cache/CacheManager';
import { EventEmitter } from 'events';

export class FileWatcherService extends EventEmitter {
  private static instance: FileWatcherService;
  private watcher: chokidar.FSWatcher | null = null;
  private watchPath: string;
  private isWatching: boolean = false;
  private pendingUpdates: Set<string> = new Set();
  private updateDebounceTimer: NodeJS.Timeout | null = null;
  private updateDebounceMs: number = 2000; // Wait 2 seconds after last change

  private constructor() {
    super();
    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    this.watchPath = path.resolve(parentDir, 'AutomationReports');
    
    // Fallback to parent directory if AutomationReports doesn't exist
    if (!fs.existsSync(this.watchPath)) {
      this.watchPath = parentDir;
    }
  }

  static getInstance(): FileWatcherService {
    if (!FileWatcherService.instance) {
      FileWatcherService.instance = new FileWatcherService();
    }
    return FileWatcherService.instance;
  }

  start(): void {
    if (this.isWatching) {
      console.log('File watcher already running');
      return;
    }

    console.log(`Starting file watcher on: ${this.watchPath}`);

    // Watch for changes in TestAutomation folders
    const watchPattern = path.join(this.watchPath, '*TestAutomation*/**/*.json');
    
    this.watcher = chokidar.watch(watchPattern, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 1000,
        pollInterval: 100
      },
      depth: 5,
      // Ignore node_modules and other non-relevant directories
      ignored: /(^|[\/\\])\..|(node_modules|dist|build)/
    });

    this.watcher
      .on('add', (filePath) => this.handleFileChange('add', filePath))
      .on('change', (filePath) => this.handleFileChange('change', filePath))
      .on('unlink', (filePath) => this.handleFileChange('delete', filePath))
      .on('error', (error) => console.error('Watcher error:', error))
      .on('ready', () => {
        console.log('File watcher ready and monitoring for changes');
        this.isWatching = true;
      });
  }

  private handleFileChange(event: string, filePath: string): void {
    // Only process allure-related JSON files
    if (!this.isAllureFile(filePath)) {
      return;
    }

    console.log(`File ${event}: ${path.basename(filePath)}`);
    
    // Extract folder name to determine which report was updated
    const folderMatch = filePath.match(/([^\/\\]*TestAutomation[^\/\\]*)/);
    if (folderMatch) {
      const folderName = folderMatch[1];
      this.pendingUpdates.add(folderName);
      
      // Debounce updates to avoid multiple refreshes
      this.scheduleUpdate();
    }
  }

  private isAllureFile(filePath: string): boolean {
    const fileName = path.basename(filePath);
    
    // Check if it's an Allure result or report file
    return (
      fileName.endsWith('-result.json') ||
      fileName === 'categories.json' ||
      fileName === 'packages.json' ||
      fileName === 'suites.json' ||
      fileName === 'timeline.json' ||
      filePath.includes('allure-results') ||
      filePath.includes('allure-report/data')
    );
  }

  private scheduleUpdate(): void {
    // Clear existing timer
    if (this.updateDebounceTimer) {
      clearTimeout(this.updateDebounceTimer);
    }

    // Schedule new update
    this.updateDebounceTimer = setTimeout(() => {
      this.processUpdates();
    }, this.updateDebounceMs);
  }

  private async processUpdates(): Promise<void> {
    if (this.pendingUpdates.size === 0) {
      return;
    }

    const updatedFolders = Array.from(this.pendingUpdates);
    this.pendingUpdates.clear();

    console.log(`Processing updates for folders: ${updatedFolders.join(', ')}`);

    // Invalidate cache for updated folders
    updatedFolders.forEach(folder => {
      // Invalidate specific folder cache
      cacheManager.invalidatePattern(`allure-report-${folder}`);
    });

    // Invalidate the main cache
    cacheManager.delete('allure-reports-all');

    // Emit update event for any listeners
    this.emit('reports-updated', updatedFolders);

    console.log('Cache invalidated for updated reports');
  }

  stop(): void {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
      this.isWatching = false;
      console.log('File watcher stopped');
    }

    if (this.updateDebounceTimer) {
      clearTimeout(this.updateDebounceTimer);
      this.updateDebounceTimer = null;
    }
  }

  isRunning(): boolean {
    return this.isWatching;
  }

  getWatchPath(): string {
    return this.watchPath;
  }

  // Method to manually trigger cache invalidation
  invalidateCache(pattern?: string): void {
    if (pattern) {
      cacheManager.invalidatePattern(pattern);
    } else {
      cacheManager.delete('allure-reports-all');
    }
    console.log(`Cache manually invalidated${pattern ? ` for pattern: ${pattern}` : ''}`);
  }
}

export const fileWatcherService = FileWatcherService.getInstance();