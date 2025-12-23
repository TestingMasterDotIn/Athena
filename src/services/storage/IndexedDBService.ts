import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { TestData, TestBehavior } from '@/types/behaviors';

interface AllureDBSchema extends DBSchema {
  reports: {
    key: string;
    value: {
      id: string;
      projectName: string;
      folderName: string;
      date: string;
      summary: any;
      tests?: TestBehavior[];
      timestamp: number;
      compressed?: boolean;
    };
    indexes: { 
      'by-date': string;
      'by-project': string;
    };
  };
  testData: {
    key: string;
    value: {
      key: string;
      data: TestData;
      timestamp: number;
    };
  };
  metrics: {
    key: string;
    value: {
      key: string;
      metrics: any;
      timestamp: number;
    };
  };
  preferences: {
    key: string;
    value: any;
  };
}

class IndexedDBService {
  private static instance: IndexedDBService;
  private db?: IDBPDatabase<AllureDBSchema>;
  private dbName = 'AllureObserveDB';
  private dbVersion = 1;
  private maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  private compressionThreshold = 10000; // Compress data larger than 10KB

  private constructor() {}

  static getInstance(): IndexedDBService {
    if (!IndexedDBService.instance) {
      IndexedDBService.instance = new IndexedDBService();
    }
    return IndexedDBService.instance;
  }

  async initialize(): Promise<void> {
    if (this.db) return;

    try {
      this.db = await openDB<AllureDBSchema>(this.dbName, this.dbVersion, {
        upgrade(db) {
          // Reports store
          if (!db.objectStoreNames.contains('reports')) {
            const reportStore = db.createObjectStore('reports', { keyPath: 'id' });
            reportStore.createIndex('by-date', 'date');
            reportStore.createIndex('by-project', 'projectName');
          }

          // Test data store
          if (!db.objectStoreNames.contains('testData')) {
            db.createObjectStore('testData', { keyPath: 'key' });
          }

          // Metrics store
          if (!db.objectStoreNames.contains('metrics')) {
            db.createObjectStore('metrics', { keyPath: 'key' });
          }

          // Preferences store
          if (!db.objectStoreNames.contains('preferences')) {
            db.createObjectStore('preferences');
          }
        },
        blocked() {
          console.warn('IndexedDB blocked - please close other tabs');
        },
        blocking() {
          console.warn('IndexedDB blocking other connections');
        },
        terminated() {
          console.error('IndexedDB terminated unexpectedly');
        }
      });

      console.log('IndexedDB initialized successfully');
      
      // Clean up old data on initialization
      await this.cleanupOldData();
    } catch (error) {
      console.error('Failed to initialize IndexedDB:', error);
      // Fall back to in-memory storage if IndexedDB fails
      this.db = undefined;
    }
  }

  private async ensureDB(): Promise<IDBPDatabase<AllureDBSchema> | null> {
    if (!this.db) {
      await this.initialize();
    }
    return this.db || null;
  }

  // Compression utilities
  private async compress(data: string): Promise<string> {
    if (typeof CompressionStream !== 'undefined' && data.length > this.compressionThreshold) {
      try {
        const encoder = new TextEncoder();
        const stream = new CompressionStream('gzip');
        const writer = stream.writable.getWriter();
        writer.write(encoder.encode(data));
        writer.close();

        const compressed = await new Response(stream.readable).arrayBuffer();
        return btoa(String.fromCharCode(...new Uint8Array(compressed)));
      } catch (error) {
        console.warn('Compression failed, storing uncompressed:', error);
        return data;
      }
    }
    return data;
  }

  private async decompress(data: string, compressed: boolean): Promise<string> {
    if (!compressed || typeof DecompressionStream === 'undefined') {
      return data;
    }

    try {
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const stream = new DecompressionStream('gzip');
      const writer = stream.writable.getWriter();
      writer.write(bytes);
      writer.close();

      const decompressed = await new Response(stream.readable).text();
      return decompressed;
    } catch (error) {
      console.error('Decompression failed:', error);
      return data;
    }
  }

  // Report operations
  async saveReport(report: any): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      const id = `${report.projectName}-${report.folderName}`;
      const testsJson = JSON.stringify(report.tests || []);
      const compressed = testsJson.length > this.compressionThreshold;
      
      const compressedTests = compressed ? await this.compress(testsJson) : testsJson;

      await db.put('reports', {
        id,
        projectName: report.projectName,
        folderName: report.folderName,
        date: report.date,
        summary: report.summary,
        tests: compressed ? undefined : report.tests,
        timestamp: Date.now(),
        compressed,
        ...(compressed && { compressedTests })
      });

      console.log(`Report saved to IndexedDB: ${id}`);
    } catch (error) {
      console.error('Failed to save report:', error);
    }
  }

  async getReport(reportId: string): Promise<any | null> {
    const db = await this.ensureDB();
    if (!db) return null;

    try {
      const report = await db.get('reports', reportId);
      if (!report) return null;

      // Check if data is expired
      if (Date.now() - report.timestamp > this.maxAge) {
        await db.delete('reports', reportId);
        return null;
      }

      // Decompress tests if needed
      if (report.compressed && report.compressedTests) {
        const testsJson = await this.decompress(report.compressedTests, true);
        report.tests = JSON.parse(testsJson);
      }

      return report;
    } catch (error) {
      console.error('Failed to get report:', error);
      return null;
    }
  }

  async getAllReports(): Promise<any[]> {
    const db = await this.ensureDB();
    if (!db) return [];

    try {
      const reports = await db.getAll('reports');
      
      // Filter out expired reports
      const validReports = reports.filter(report => 
        Date.now() - report.timestamp <= this.maxAge
      );

      // Don't decompress tests here for performance
      // Tests will be loaded on demand
      return validReports.map(report => ({
        ...report,
        tests: undefined, // Clear tests for summary view
        hasTests: !!report.tests || !!report.compressedTests
      }));
    } catch (error) {
      console.error('Failed to get all reports:', error);
      return [];
    }
  }

  async getReportsByProject(projectName: string): Promise<any[]> {
    const db = await this.ensureDB();
    if (!db) return [];

    try {
      const reports = await db.getAllFromIndex('reports', 'by-project', projectName);
      return reports.filter(report => 
        Date.now() - report.timestamp <= this.maxAge
      );
    } catch (error) {
      console.error('Failed to get reports by project:', error);
      return [];
    }
  }

  // Test data operations
  async saveTestData(key: string, data: TestData): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      await db.put('testData', {
        key,
        data,
        timestamp: Date.now()
      });
      console.log(`Test data saved to IndexedDB: ${key}`);
    } catch (error) {
      console.error('Failed to save test data:', error);
    }
  }

  async getTestData(key: string): Promise<TestData | null> {
    const db = await this.ensureDB();
    if (!db) return null;

    try {
      const record = await db.get('testData', key);
      if (!record) return null;

      // Check if data is expired
      if (Date.now() - record.timestamp > this.maxAge) {
        await db.delete('testData', key);
        return null;
      }

      return record.data;
    } catch (error) {
      console.error('Failed to get test data:', error);
      return null;
    }
  }

  // Metrics operations
  async saveMetrics(key: string, metrics: any): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      await db.put('metrics', {
        key,
        metrics,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('Failed to save metrics:', error);
    }
  }

  async getMetrics(key: string): Promise<any | null> {
    const db = await this.ensureDB();
    if (!db) return null;

    try {
      const record = await db.get('metrics', key);
      return record?.metrics || null;
    } catch (error) {
      console.error('Failed to get metrics:', error);
      return null;
    }
  }

  // Preferences operations
  async savePreference(key: string, value: any): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      await db.put('preferences', value, key);
    } catch (error) {
      console.error('Failed to save preference:', error);
    }
  }

  async getPreference(key: string): Promise<any> {
    const db = await this.ensureDB();
    if (!db) return null;

    try {
      return await db.get('preferences', key);
    } catch (error) {
      console.error('Failed to get preference:', error);
      return null;
    }
  }

  // Cleanup operations
  async cleanupOldData(): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      const cutoffTime = Date.now() - this.maxAge;

      // Clean up reports
      const reports = await db.getAll('reports');
      for (const report of reports) {
        if (report.timestamp < cutoffTime) {
          await db.delete('reports', report.id);
        }
      }

      // Clean up test data
      const testData = await db.getAll('testData');
      for (const record of testData) {
        if (record.timestamp < cutoffTime) {
          await db.delete('testData', record.key);
        }
      }

      console.log('IndexedDB cleanup completed');
    } catch (error) {
      console.error('Failed to cleanup old data:', error);
    }
  }

  async clearAll(): Promise<void> {
    const db = await this.ensureDB();
    if (!db) return;

    try {
      await db.clear('reports');
      await db.clear('testData');
      await db.clear('metrics');
      console.log('IndexedDB cleared');
    } catch (error) {
      console.error('Failed to clear IndexedDB:', error);
    }
  }

  async getStorageInfo(): Promise<{ usage: number; quota: number; percent: number }> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate();
        return {
          usage: estimate.usage || 0,
          quota: estimate.quota || 0,
          percent: ((estimate.usage || 0) / (estimate.quota || 1)) * 100
        };
      } catch (error) {
        console.error('Failed to get storage info:', error);
      }
    }
    return { usage: 0, quota: 0, percent: 0 };
  }
}

export const indexedDBService = IndexedDBService.getInstance();