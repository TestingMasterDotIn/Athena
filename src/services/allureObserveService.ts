import { TestData, TestBehavior } from '@/types/behaviors';

// Define interface for scan-reports API response
interface ScanReportData {
  project: string;
  name: string;
  date: string;
  duration: string;
  tests: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
  };
}

// Define interfaces for the proper Allure API response
interface AllureLabel {
  name: string;
  value: string;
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
  steps?: Array<{ name: string; status: string; time: { start: number; stop: number; duration: number } }>;
  retry: boolean;
  retryCount: number;
  flaky: boolean;
  retryAttempts?: Array<{ status: string; time: { start: number; stop: number; duration: number } }>;
}

interface AllureReportData {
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
  categories?: Array<{ name: string; total: number }>;
  packages?: Array<{ name: string; total: number }>;
  suites?: Array<{ name: string; total: number }>;
  timeline?: Array<{ timestamp: number; passed: number; failed: number }>;
}

interface AllureAPIResponse {
  success: boolean;
  reports: AllureReportData[];
  summary: {
    totalReports: number;
    totalTests: number;
    totalPassed: number;
    totalFailed: number;
    totalBroken: number;
    totalSkipped: number;
    totalDuration: number;
    projects: string[];
    dateRange: {
      earliest: number;
      latest: number;
    };
  };
  scannedDirectory: string;
  timestamp: string;
  error?: string;
}

interface ReportSummary {
  projectName: string;
  folderName: string;
  date: string;
  runIndex: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    duration: number;
  };
}

export const allureObserveService = {
  async refreshAllureData(): Promise<TestData | null> {
    try {
      // Use the proper scan-allure-reports endpoint that reads actual Allure JSON data
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
      const response = await fetch(`${API_BASE_URL}/api/scan-allure-reports`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: AllureAPIResponse = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to scan Allure reports');
      }

      // Transform the real Allure API response to match our TestData interface
      const allTests: TestBehavior[] = [];
      let totalTests = 0;
      let passedTests = 0;
      let failedTests = 0;
      let brokenTests = 0;
      let skippedTests = 0;
      let totalDuration = 0;

      // Convert each Allure report to test behaviors using real test data
      data.reports.forEach((report: AllureReportData) => {
        // Use the actual test data from Allure JSON files
        if (report.tests && Array.isArray(report.tests)) {
          report.tests.forEach((test: AllureTestResult) => {
            const testBehavior: TestBehavior = {
              name: test.name,
              fullName: test.fullName,
              historyId: test.historyId,
              status: test.status,
              time: (test.start && test.stop) ? {
                start: test.start,
                stop: test.stop,
                duration: test.duration
              } : undefined,
              duration: test.duration,
              threadId: test.thread,
              suiteName: test.suite,
              statusDetails: {
                message: test.statusMessage,
                trace: test.statusTrace
              },
              parameters: test.parameters?.map((p: AllureParameter) => ({ name: p.name, value: p.value })) || [],
              tags: test.labels?.map((l: AllureLabel) => l.value) || [],
              uid: `${report.projectName}-${report.folderName}-${test.name}-${test.start}`,
              packageName: report.projectName,
              retryCount: test.retryCount || 0,
              flaky: test.flaky || false,
              retryAttempts: test.retryAttempts || [],
              runId: report.folderName
            };

            allTests.push(testBehavior);
          });
        }
      });

      // Calculate stats from the actual parsed test array for consistency
      totalTests = allTests.length;
      passedTests = allTests.filter(t => t.status === 'passed').length;
      failedTests = allTests.filter(t => t.status === 'failed').length;
      brokenTests = allTests.filter(t => t.status === 'broken').length;
      skippedTests = allTests.filter(t => t.status === 'skipped').length;
      totalDuration = allTests.reduce((sum, test) => sum + (test.duration || 0), 0);

      // Calculate date range from Allure data
      const dates = data.reports.map((r: AllureReportData) => new Date(r.date).getTime()).filter(d => !isNaN(d));
      const dateRange = {
        earliest: dates.length > 0 ? new Date(Math.min(...dates)) : new Date(),
        latest: dates.length > 0 ? new Date(Math.max(...dates)) : new Date()
      };

      // Create a set of unique dates from reports
      const reportDates = new Set<string>();
      data.reports.forEach((report: AllureReportData) => {
        if (report.date) {
          // Parse the date and format it consistently
          const reportDate = new Date(report.date);
          if (!isNaN(reportDate.getTime())) {
            const dateStr = reportDate.toISOString().split('T')[0]; // Format as YYYY-MM-DD
            reportDates.add(dateStr);
          }
        }
      });

      const aggregatedData: TestData = {
        tests: allTests,
        totalTests,
        passedTests,
        failedTests,
        brokenTests,
        skippedTests,
        totalDuration,
        flakyTests: allTests.filter(t => t.flaky).length,
        retriedTests: allTests.filter(t => t.retryCount && t.retryCount > 0).length,
        threadCount: data.reports.length, // Use number of reports as thread count
        performanceMetrics: {
          averageDuration: totalTests > 0 ? totalDuration / totalTests : 0
        },
        dateRange,
        reportDates: Array.from(reportDates) // Add report dates for calendar highlighting
      };

      return aggregatedData;

    } catch (error) {
      console.error('Error fetching Allure data:', error);
      throw error;
    }
  },

  async getReportsList(): Promise<ReportSummary[]> {
    try {
      // In production (Azure App Service), use the current domain, otherwise use localhost:3001
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3001';
      const response = await fetch(`${API_BASE_URL}/api/scan-allure-reports`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: AllureAPIResponse = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to scan Allure reports');
      }

      return data.reports.map(report => ({
        projectName: report.projectName,
        folderName: report.folderName,
        date: report.date,
        runIndex: report.runIndex,
        summary: report.summary
      }));

    } catch (error) {
      console.error('Error fetching reports list:', error);
      throw error;
    }
  }
};
