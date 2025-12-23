import { TestData, TestBehavior } from '@/types/behaviors';
import { parsePlaywrightData } from '@/utils/playwrightParser';
import { PlaywrightReport } from '@/types/playwright';

// Define interface for the new PW History API response
interface PWHistoryEntry {
  id: string;
  sourcePath: string;
  importedAt: string; // ISO Date string
  data: PlaywrightReport;
}

interface ReportSummary {
  projectName: string;
  project?: string;
  category?: string;
  folderName: string;
  relativePath: string;
  date: string;
  runIndex: number;
  suites?: any[];
  tests?: any[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    duration: number;
  };
}

export const pwHistoryService = {
  async refreshAllureData(): Promise<TestData | null> {
    try {
      // Use the new PW History endpoint
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
      const response = await fetch(`${API_BASE_URL}/api/pw-history`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const history: PWHistoryEntry[] = await response.json();

      if (!Array.isArray(history)) {
        throw new Error('Invalid response format: expected array of history entries');
      }

      // Transform the PW History response to match our TestData interface
      const allTests: TestBehavior[] = [];

      // Iterate through history validation and parsing
      history.forEach((entry) => {
        if (entry.data) {
          const reportTests = parsePlaywrightData(entry.data);
          // Ensure runId/history context is preserved if parser didn't set it fully based on folder naming
          // The parser extracts 'Project' from test.projectName. 
          // We might want to inject the folder name or date as runId if not present.
          // But parsePlaywrightData logic (viewed previously) generates uid.
          // We need to ensure we don't have ID collisions if we load multiple runs.
          // The parser uses spec.id + index. If multiple runs have same spec.id, we might have collisions?
          // Actually, spec.id is usually static per test file content. 
          // We should append the history entry ID or timestamp to the test UID to make it unique across runs.


          // Parse path for Project/Category extraction
          const parts = entry.sourcePath.split(/[\\/]/).filter(p => p.length > 0);
          const category = parts.length >= 3 ? parts[parts.length - 3] : 'Unknown';
          const project = parts.length >= 4 ? parts[parts.length - 4] : 'Default Project';

          reportTests.forEach(t => {
            t.runId = entry.id; // Use history entry ID as runId
            // Append run ID to UID to ensure uniqueness across history
            t.uid = `${t.uid}-${entry.id}`;
            t.project = project;
            t.category = category;

            // If the parser didn't extract a date (it tries result.startTime), fallback to importedAt
            if (!t.time?.start) {
              const dateTime = new Date(entry.importedAt).getTime();
              t.time = {
                start: dateTime,
                stop: dateTime + (t.duration || 0),
                duration: t.duration || 0
              };
            }
            allTests.push(t);
          });
        }
      });

      // Calculate stats
      const totalTests = allTests.length;
      const passedTests = allTests.filter(t => t.status === 'passed').length;
      const failedTests = allTests.filter(t => t.status === 'failed').length;
      const brokenTests = allTests.filter(t => t.status === 'broken').length;
      const skippedTests = allTests.filter(t => t.status === 'skipped').length;
      const totalDuration = allTests.reduce((sum, test) => sum + (test.duration || 0), 0);

      // Extract dates from actual test results for accurate range
      const validTestTimes = allTests
        .map(t => t.time?.start)
        .filter((t): t is number => typeof t === 'number' && !isNaN(t));

      const dateRange = {
        earliest: validTestTimes.length > 0 ? new Date(Math.min(...validTestTimes)) : new Date(),
        latest: validTestTimes.length > 0 ? new Date(Math.max(...validTestTimes)) : new Date()
      };

      const reportDates = new Set<string>();
      history.forEach(h => {
        const d = new Date(h.importedAt);
        if (!isNaN(d.getTime())) {
          reportDates.add(d.toISOString().split('T')[0]);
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
        flakyTests: allTests.filter(t => t.flaky).length, // Parser needs to populate this if possible, or we calc later
        retriedTests: allTests.filter(t => t.retryCount && t.retryCount > 0).length,
        retryAnalysis: {
          totalRetries: allTests.reduce((sum, t) => sum + (t.retryCount || 0), 0),
          retriedTests: allTests.filter(t => t.retryCount && t.retryCount > 0).length,
          successfulRetries: allTests.filter(t => t.retryCount && t.retryCount > 0 && t.status === 'passed').length,
          mostRetriedTests: allTests
            .filter(t => t.retryCount && t.retryCount > 0)
            .sort((a, b) => (b.retryCount || 0) - (a.retryCount || 0))
            .slice(0, 5)
            .map(t => ({
              testName: t.name,
              retryCount: t.retryCount || 0
            }))
        },
        threadCount: history.length, // Rough proxy
        performanceMetrics: {
          averageDuration: totalTests > 0 ? totalDuration / totalTests : 0
        },
        dateRange,
        reportDates: Array.from(reportDates)
      };

      return aggregatedData;

    } catch (error) {
      console.error('Error fetching/parsing PW History details:', error);
      throw error;
    }
  },

  async getReportsList(): Promise<ReportSummary[]> {
    try {
      // Also fetch from PW History to get list of runs
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
      const response = await fetch(`${API_BASE_URL}/api/pw-history`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

      const history: PWHistoryEntry[] = await response.json();

      return history.map(entry => {
        // We need to derive summary stats from the raw data since it's not pre-calculated in the root entry
        const tests = parsePlaywrightData(entry.data);
        const passed = tests.filter(t => t.status === 'passed').length;
        const failed = tests.filter(t => t.status === 'failed').length;
        const broken = tests.filter(t => t.status === 'broken').length;
        const skipped = tests.filter(t => t.status === 'skipped').length;
        const duration = tests.reduce((sum, t) => sum + (t.duration || 0), 0);

        const parts = entry.sourcePath.split(/[\\/]/).filter(p => p.length > 0);
        // Assuming path ends with test-results.json: .../Project/Category/Report/test-results.json
        // parts[len-1] = test-results.json
        // parts[len-2] = Report Name
        // parts[len-3] = Category
        // parts[len-4] = Project

        const folderName = parts[parts.length - 2] || 'Unknown';
        const category = parts.length >= 3 ? parts[parts.length - 3] : 'Unknown';
        // If depth is shallow, project might be unknown or same as category?
        // Let's assume standard structure. If not available, fallback to 'Default'.
        const project = parts.length >= 4 ? parts[parts.length - 4] : 'Default Project';

        // Construct relative path: Project/Category/FolderName
        const relativePath = [project, category, folderName].join('/');

        return {
          projectName: project, // Use extracted project name as main projectName
          project: project,
          category: category,
          folderName: folderName,
          relativePath: relativePath,
          date: entry.importedAt,
          runIndex: 0, // Not explicitly tracked in simple history yet
          suites: entry.data.suites,
          tests: tests,
          summary: {
            total: tests.length,
            passed,
            failed,
            broken,
            skipped,
            duration
          }
        };
      });

    } catch (error) {
      console.error('Error fetching reports list:', error);
      throw error;
    }
  }
};
