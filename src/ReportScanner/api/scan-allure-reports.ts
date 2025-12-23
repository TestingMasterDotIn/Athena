import { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { cacheManager } from '../cache/CacheManager.js';
import { parallelProcessor } from '../services/ParallelProcessorService.js';

interface AllureLabel {
  name: string;
  value: string;
}

interface AllureStep {
  name: string;
  status: string;
  start?: number;
  stop?: number;
}

interface AllureParameter {
  name: string;
  value: string;
}

interface AllureTestResult {
  name: string;
  fullName: string;
  historyId: string;
  status: 'passed' | 'failed' | 'broken' | 'skipped';
  start: number;
  stop: number;
  duration: number;
  suite: string;
  thread: string;
  labels: AllureLabel[];
  statusMessage?: string;
  statusTrace?: string;
  parameters?: AllureParameter[];
  steps?: AllureStep[];
  retry: boolean;
  retryCount: number;
  flaky: boolean;
  retryAttempts?: Array<{ status: string; time: { start: number; stop: number; duration: number } }>;
}

interface AllureCategory {
  name: string;
  matchedStatuses?: string[];
  messageRegex?: string;
}

interface AllurePackage {
  name: string;
  children?: AllurePackage[];
}

interface AllureSuite {
  name: string;
  children?: AllureSuite[];
}

interface AllureTimelineItem {
  name: string;
  start: number;
  stop: number;
  thread: string;
}

interface AllureReport {
  projectName: string;
  folderName: string;
  date: string;
  runIndex: number;
  tests: AllureTestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    duration: number;
  };
  categories?: AllureCategory[];
  packages?: AllurePackage[];
  suites?: AllureSuite[];
  timeline?: AllureTimelineItem[];
}

export async function scanAllureReports(req: Request, res: Response) {
  try {
    console.log('API: Starting Allure reports scan...');

    // Check for cached data first
    const forceRefresh = req.query.refresh === 'true';
    const cacheKey = 'allure-reports-all';

    if (!forceRefresh) {
      const cachedData = cacheManager.get(cacheKey);
      if (cachedData) {
        console.log('API: Returning cached Allure reports');
        return res.json(cachedData);
      }
    }

    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    const scanDir = path.resolve(parentDir, 'AutomationReports'); // Look specifically in AutomationReports directory

    console.log('API: Current dir:', currentDir);
    console.log('API: Parent dir:', parentDir);
    console.log('API: Scan dir:', scanDir);

    // Get all TestAutomation folders from AutomationReports directory
    let folders: string[] = [];
    let processDir = scanDir;

    if (fs.existsSync(scanDir)) {
      folders = fs.readdirSync(scanDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .filter(folder => folder.includes('TestAutomation') || folder.includes('-TestAutomation-'));
      console.log('API: Found TestAutomation folders in AutomationReports:', folders);
    } else {
      console.log('API: AutomationReports directory not found, trying parent directory');
      processDir = parentDir;
      folders = fs.readdirSync(parentDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .filter(folder => folder.includes('TestAutomation') || folder.includes('-TestAutomation-'));
      console.log('API: Found TestAutomation folders in parent:', folders);
    }

    // Prepare folders for parallel processing
    const foldersToProcess = folders.map(folderName => ({
      path: path.join(processDir, folderName),
      name: folderName
    }));

    console.log(`API: Processing ${foldersToProcess.length} folders in parallel...`);

    // Process all folders in parallel using worker threads
    const startTime = Date.now();
    const processedReports = await parallelProcessor.processFolders(foldersToProcess);
    const processingTime = Date.now() - startTime;

    console.log(`API: Parallel processing completed in ${processingTime}ms`);

    // Filter out null results and format as AllureReport
    const allureReports: AllureReport[] = processedReports.filter(report => report !== null);

    // Read additional metadata files if needed (these are small and quick)
    for (const report of allureReports) {
      const folderPath = path.join(processDir, report.folderName);
      try {
        // Check both allure-results and allure-report/data directories for metadata
        let allureDataPath = path.join(folderPath, 'allure-results');
        let isReportData = false;

        if (!fs.existsSync(allureDataPath)) {
          // Try allure-report/data directory
          allureDataPath = path.join(folderPath, 'allure-report', 'data');
          isReportData = true;
        }

        if (!fs.existsSync(allureDataPath)) {
          continue;
        }
        // Try to read additional metadata files
        let categories: AllureCategory[] = [];
        let packages: AllurePackage[] = [];
        let suites: AllureSuite[] = [];
        let timeline: AllureTimelineItem[] = [];

        try {
          const categoriesPath = path.join(allureDataPath, isReportData ? 'categories.json' : 'categories.json');
          if (fs.existsSync(categoriesPath)) {
            categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'));
          }
        } catch (error) {
          console.log(`API: Could not read categories.json for ${report.folderName}`);
        }

        try {
          const packagesPath = path.join(allureDataPath, isReportData ? 'packages.json' : 'packages.json');
          if (fs.existsSync(packagesPath)) {
            packages = JSON.parse(fs.readFileSync(packagesPath, 'utf-8'));
          }
        } catch (error) {
          console.log(`API: Could not read packages.json for ${report.folderName}`);
        }

        try {
          const suitesPath = path.join(allureDataPath, isReportData ? 'suites.json' : 'suites.json');
          if (fs.existsSync(suitesPath)) {
            suites = JSON.parse(fs.readFileSync(suitesPath, 'utf-8'));
          }
        } catch (error) {
          console.log(`API: Could not read suites.json for ${report.folderName}`);
        }

        try {
          const timelinePath = path.join(allureDataPath, isReportData ? 'timeline.json' : 'timeline.json');
          if (fs.existsSync(timelinePath)) {
            timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf-8'));
          }
        } catch (error) {
          console.log(`API: Could not read timeline.json for ${report.folderName}`);
        }

        // Update the report with additional metadata
        report.categories = categories;
        report.packages = packages;
        report.suites = suites;
        report.timeline = timeline;

      } catch (error) {
        console.error(`API: Error reading metadata for ${report.folderName}:`, error.message);
      }
    }

    // Aggregate data across all reports
    const aggregatedSummary = {
      totalReports: allureReports.length,
      totalTests: allureReports.reduce((sum, report) => sum + report.summary.total, 0),
      totalPassed: allureReports.reduce((sum, report) => sum + report.summary.passed, 0),
      totalFailed: allureReports.reduce((sum, report) => sum + report.summary.failed, 0),
      totalBroken: allureReports.reduce((sum, report) => sum + report.summary.broken, 0),
      totalSkipped: allureReports.reduce((sum, report) => sum + report.summary.skipped, 0),
      totalDuration: allureReports.reduce((sum, report) => sum + report.summary.duration, 0),
      projects: [...new Set(allureReports.map(report => report.projectName))],
      dateRange: {
        earliest: Math.min(...allureReports.map(report => new Date(report.date).getTime())),
        latest: Math.max(...allureReports.map(report => new Date(report.date).getTime()))
      }
    };

    console.log('API: Aggregated summary:', aggregatedSummary);

    const responseData = {
      success: true,
      reports: allureReports,
      summary: aggregatedSummary,
      scannedDirectory: parentDir,
      timestamp: new Date().toISOString(),
      cached: false
    };

    // Cache the results for 5 minutes
    cacheManager.set(cacheKey, responseData, 5 * 60 * 1000);

    res.json(responseData);

  } catch (error) {
    console.error('API: Error scanning Allure reports:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      reports: [],
      summary: null
    });
  }
}
