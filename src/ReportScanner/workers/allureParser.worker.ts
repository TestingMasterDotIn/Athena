import { parentPort, workerData } from 'worker_threads';
import * as fs from 'fs';
import * as path from 'path';

interface WorkerTask {
  type: 'parseFolder' | 'parseFile';
  folderPath?: string;
  filePath?: string;
  folderName?: string;
  isReportData?: boolean;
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
  labels: Array<{ name: string; value: string }>;
  statusMessage?: string;
  statusTrace?: string;
  parameters?: Array<{ name: string; value: string }>;
  steps?: Array<{ name: string; status: string }>;
  retry: boolean;
  retryCount: number;
  flaky: boolean;
  retryAttempts?: Array<{ status: string; time: { start: number; stop: number; duration: number } }>;
}

function parseAllureFile(filePath: string, isReportData: boolean): AllureTestResult | null {
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const testResult = JSON.parse(fileContent);

    let duration = 0;
    let start = 0;
    let stop = 0;

    if (isReportData) {
      // Handle allure-report data format
      start = testResult.time?.start || 0;
      stop = testResult.time?.stop || 0;
      duration = testResult.time?.duration || (stop - start);
    } else {
      // Handle allure-results format
      start = testResult.start || 0;
      stop = testResult.stop || 0;
      duration = stop - start;
    }

    // Extract thread info from labels
    const threadLabel = testResult.labels?.find((label: any) => label.name === 'thread');
    const suiteLabel = testResult.labels?.find((label: any) => label.name === 'suite');

    return {
      name: testResult.name || 'Unknown Test',
      fullName: testResult.fullName || testResult.name || 'Unknown Test',
      historyId: testResult.historyId || '',
      status: testResult.status,
      start: start,
      stop: stop,
      duration: duration,
      suite: suiteLabel?.value || 'Unknown Suite',
      thread: threadLabel?.value || 'main-thread',
      labels: testResult.labels || [],
      statusMessage: testResult.statusDetails?.message,
      statusTrace: testResult.statusDetails?.trace,
      parameters: testResult.parameters || [],
      steps: testResult.steps || [],
      retry: testResult.retry || false,
      retryCount: 0, // Will be calculated during grouping
      flaky: testResult.flaky || false,
      retryAttempts: []
    };
  } catch (error: any) {
    console.error(`Worker: Error parsing ${path.basename(filePath)}:`, error.message);
    return null;
  }
}

function processFolder(folderPath: string, folderName: string): any {
  try {
    // Check both allure-results and allure-report/data directories
    let allureDataPath = path.join(folderPath, 'allure-results');
    let isReportData = false;

    if (!fs.existsSync(allureDataPath)) {
      // Try allure-report/data directory
      allureDataPath = path.join(folderPath, 'allure-report', 'data');
      isReportData = true;
    }

    // Check if any allure data directory exists
    if (!fs.existsSync(allureDataPath)) {
      return null;
    }

    // Parse folder name for metadata
    const parts = folderName.split('-');
    let projectName = 'Unknown';
    let date = new Date().toISOString().split('T')[0];
    let runIndex = 1;

    if (parts.length >= 3) {
      projectName = parts[0];
      const lastPart = parts[parts.length - 1];
      const dateMatch = lastPart.match(/(\d{8})\.(\d+)/);
      if (dateMatch) {
        const dateStr = dateMatch[1];
        runIndex = parseInt(dateMatch[2]);
        date = `${dateStr.substr(0, 4)}-${dateStr.substr(4, 2)}-${dateStr.substr(6, 2)}`;
      }
    }

    // Read Allure JSON files
    let allureFiles: string[] = [];

    if (isReportData) {
      // For allure-report/data, look in test-cases directory
      const testCasesPath = path.join(allureDataPath, 'test-cases');
      if (fs.existsSync(testCasesPath)) {
        allureFiles = fs.readdirSync(testCasesPath)
          .filter(file => file.endsWith('.json'))
          .map(file => path.join(testCasesPath, file));
      }
    } else {
      // For allure-results, look for result files
      allureFiles = fs.readdirSync(allureDataPath)
        .filter(file => file.endsWith('-result.json'))
        .map(file => path.join(allureDataPath, file));
    }

    // Parse files in parallel batches
    const rawTests: AllureTestResult[] = [];
    const batchSize = 10;

    for (let i = 0; i < allureFiles.length; i += batchSize) {
      const batch = allureFiles.slice(i, i + batchSize);
      const batchResults = batch.map(filePath => parseAllureFile(filePath, isReportData));
      rawTests.push(...batchResults.filter(result => result !== null) as AllureTestResult[]);
    }

    // Group tests by historyId to handle retries
    const groupedByHistory = new Map<string, AllureTestResult[]>();

    rawTests.forEach(test => {
      // Use historyId if available, otherwise fallback to fullName + parameters
      let key = test.historyId;
      if (!key) {
        const params = test.parameters?.map(p => p.value).join(',') || '';
        key = `${test.fullName}|${params}`;
      }

      if (!groupedByHistory.has(key)) {
        groupedByHistory.set(key, []);
      }
      groupedByHistory.get(key)!.push(test);
    });

    // Process groups to determine final status and retries
    const consolidatedTests: AllureTestResult[] = [];

    groupedByHistory.forEach((group) => {
      // Sort by start time ascending
      group.sort((a, b) => a.start - b.start);

      // The last item is the final result
      const finalResult = { ...group[group.length - 1] };

      // All previous items are retries
      const retries = group.slice(0, group.length - 1);

      finalResult.retryCount = retries.length;
      finalResult.retryAttempts = retries.map(r => ({
        status: r.status,
        time: {
          start: r.start,
          stop: r.stop,
          duration: r.duration
        }
      }));

      // Determine if flaky: if any retry failed/broken but final passed (or different status)
      // Or if the test itself is marked flaky in JSON
      const hasFailedRetries = retries.some(r => r.status === 'failed' || r.status === 'broken');
      if (finalResult.flaky || (hasFailedRetries && finalResult.status === 'passed')) {
        finalResult.flaky = true;
      }

      consolidatedTests.push(finalResult);
    });

    // Calculate summary based on consolidated tests
    const summary = {
      total: consolidatedTests.length,
      passed: consolidatedTests.filter(t => t.status === 'passed').length,
      failed: consolidatedTests.filter(t => t.status === 'failed').length,
      broken: consolidatedTests.filter(t => t.status === 'broken').length,
      skipped: consolidatedTests.filter(t => t.status === 'skipped').length,
      duration: consolidatedTests.reduce((sum, test) => sum + test.duration, 0)
    };

    return {
      projectName,
      folderName,
      date,
      runIndex,
      tests: consolidatedTests,
      summary
    };

  } catch (error: any) {
    console.error(`Worker: Error processing folder ${folderName}:`, error.message);
    return null;
  }
}

// Main worker message handler
if (parentPort) {
  parentPort.on('message', (task: WorkerTask) => {
    try {
      let result = null;

      if (task.type === 'parseFolder' && task.folderPath && task.folderName) {
        result = processFolder(task.folderPath, task.folderName);
      } else if (task.type === 'parseFile' && task.filePath) {
        result = parseAllureFile(task.filePath, task.isReportData || false);
      }

      parentPort!.postMessage({ success: true, result });
    } catch (error: any) {
      parentPort!.postMessage({ success: false, error: error.message });
    }
  });
}