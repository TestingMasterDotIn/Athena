import { allureObserveService } from '@/services/allureObserveService';

interface TestFailure {
  name: string;
  count: number;
  lastFailure: Date;
  errorMessage?: string;
  errorType?: string;
  duration?: number;
  suite?: string;
}

interface TestMetrics {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  brokenTests: number;
  passRate: number;
  avgDuration: number;
  totalDuration: number;
}

interface TestPattern {
  pattern: string;
  count: number;
  percentage: number;
  tests: string[];
}

export class TestDataService {
  private cache: Map<string, { data: any; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

  private getCached<T>(key: string): T | null {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.data as T;
    }
    return null;
  }

  private setCache(key: string, data: any): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  async fetchTestData() {
    const cached = this.getCached('testData');
    if (cached) return cached;

    try {
      const data = await allureObserveService.refreshAllureData();
      this.setCache('testData', data);
      return data;
    } catch (error) {
      console.error('Error fetching test data:', error);
      throw error;
    }
  }

  async getRecentReports(hoursAgo: number = 24) {
    const cached = this.getCached(`recentReports_${hoursAgo}`);
    if (cached) return cached;

    try {
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
      const response = await fetch(`${API_BASE_URL}/api/scan-allure-reports`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Failed to scan Allure reports');
      }

      // Filter reports from the last N hours
      const cutoffTime = Date.now() - (hoursAgo * 60 * 60 * 1000);
      let recentReports = data.reports.filter((report: any) => {
        const reportDate = new Date(report.date).getTime();
        return reportDate >= cutoffTime;
      });

      // If no recent reports found within the time range, 
      // return all available reports with a warning
      if (recentReports.length === 0 && data.reports.length > 0) {
        console.warn(`No reports found in the last ${hoursAgo} hours. Using all available reports (${data.reports.length} reports).`);
        recentReports = data.reports;
        
        // Log the date range of available reports
        const dates = data.reports.map((r: any) => new Date(r.date));
        const oldestDate = new Date(Math.min(...dates.map((d: Date) => d.getTime())));
        const newestDate = new Date(Math.max(...dates.map((d: Date) => d.getTime())));
        console.log(`Available reports range from ${oldestDate.toLocaleDateString()} to ${newestDate.toLocaleDateString()}`);
      }

      this.setCache(`recentReports_${hoursAgo}`, recentReports);
      return recentReports;
    } catch (error) {
      console.error('Error fetching recent reports, using mock data:', error);
      // Return mock data for testing when API is not available
      const mockReports = this.generateMockReports(hoursAgo);
      this.setCache(`recentReports_${hoursAgo}`, mockReports);
      return mockReports;
    }
  }

  private generateMockReports(hoursAgo: number) {
    const reports = [];
    const now = Date.now();
    const hoursInMs = 60 * 60 * 1000;
    
    // Generate mock reports for the specified time range
    for (let i = 0; i < Math.min(hoursAgo / 6, 10); i++) {
      const reportTime = now - (i * 6 * hoursInMs);
      reports.push({
        date: new Date(reportTime).toISOString(),
        summary: {
          total: 100,
          passed: 85,
          failed: 10,
          skipped: 5,
          duration: 180000
        },
        tests: [
          { name: 'Login Test', status: 'passed', duration: 2500 },
          { name: 'Dashboard Load Test', status: 'passed', duration: 3500 },
          { name: 'API Integration Test', status: 'failed', duration: 45000, statusMessage: 'Timeout waiting for response' },
          { name: 'Database Connection Test', status: 'passed', duration: 1200 },
          { name: 'E2E User Flow Test', status: 'passed', duration: 38000 },
          { name: 'Payment Processing Test', status: 'failed', duration: 15000, statusMessage: 'Gateway connection failed' },
          { name: 'Search Functionality Test', status: 'passed', duration: 8000 },
          { name: 'File Upload Test', status: 'passed', duration: 12000 },
          { name: 'Report Generation Test', status: 'passed', duration: 22000 },
          { name: 'Notification Service Test', status: 'passed', duration: 5000 }
        ]
      });
    }
    
    return reports;
  }

  async getTopFailedTests(limit: number = 5, hoursAgo: number = 24): Promise<TestFailure[]> {
    const cacheKey = `topFailed_${limit}_${hoursAgo}`;
    const cached = this.getCached<TestFailure[]>(cacheKey);
    if (cached) return cached;

    try {
      const reports = await this.getRecentReports(hoursAgo);
      const failureMap = new Map<string, TestFailure>();

      // Aggregate failures across all reports
      reports.forEach((report: any) => {
        if (report.tests) {
          report.tests.forEach((test: any) => {
            if (test.status === 'failed' || test.status === 'broken') {
              const existing = failureMap.get(test.name) || {
                name: test.name,
                count: 0,
                lastFailure: new Date(report.date),
                errorMessage: test.statusMessage,
                errorType: test.status,
                duration: test.duration,
                suite: test.suite
              };
              
              existing.count++;
              if (new Date(report.date) > existing.lastFailure) {
                existing.lastFailure = new Date(report.date);
                existing.errorMessage = test.statusMessage || existing.errorMessage;
              }
              
              failureMap.set(test.name, existing);
            }
          });
        }
      });

      // Sort by failure count and take top N
      const topFailures = Array.from(failureMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);

      this.setCache(cacheKey, topFailures);
      return topFailures;
    } catch (error) {
      console.error('Error getting top failed tests:', error);
      return [];
    }
  }

  async getFailurePatterns(): Promise<TestPattern[]> {
    const cached = this.getCached<TestPattern[]>('failurePatterns');
    if (cached) return cached;

    try {
      const reports = await this.getRecentReports(168); // Last 7 days
      const patternMap = new Map<string, Set<string>>();
      let totalFailures = 0;

      reports.forEach((report: any) => {
        if (report.tests) {
          report.tests.forEach((test: any) => {
            if (test.status === 'failed' || test.status === 'broken') {
              totalFailures++;
              const errorMessage = test.statusMessage || 'Unknown error';
              
              // Categorize failures
              let category = 'Other';
              if (errorMessage.toLowerCase().includes('timeout')) {
                category = 'Timeout Issues';
              } else if (errorMessage.toLowerCase().includes('element not found') || 
                         errorMessage.toLowerCase().includes('no such element')) {
                category = 'Selector Issues';
              } else if (errorMessage.toLowerCase().includes('network') || 
                         errorMessage.toLowerCase().includes('connection')) {
                category = 'Network Failures';
              } else if (errorMessage.toLowerCase().includes('assertion') || 
                         errorMessage.toLowerCase().includes('expected')) {
                category = 'Assertion Failures';
              }

              if (!patternMap.has(category)) {
                patternMap.set(category, new Set());
              }
              patternMap.get(category)!.add(test.name);
            }
          });
        }
      });

      const patterns: TestPattern[] = Array.from(patternMap.entries()).map(([pattern, tests]) => ({
        pattern,
        count: tests.size,
        percentage: totalFailures > 0 ? (tests.size / totalFailures) * 100 : 0,
        tests: Array.from(tests).slice(0, 3) // Include sample test names
      })).sort((a, b) => b.count - a.count);

      this.setCache('failurePatterns', patterns);
      return patterns;
    } catch (error) {
      console.error('Error analyzing failure patterns:', error);
      return [];
    }
  }

  async getSlowestTests(limit: number = 5): Promise<any[]> {
    const cached = this.getCached(`slowestTests_${limit}`);
    if (cached) return cached;

    try {
      const reports = await this.getRecentReports(168); // Last 7 days
      console.log(`Fetched ${reports.length} reports for slowest tests analysis`);
      
      const testDurations = new Map<string, { totalDuration: number; count: number; maxDuration: number }>();

      reports.forEach((report: any) => {
        if (report.tests) {
          report.tests.forEach((test: any) => {
            if (test.duration && test.status !== 'skipped') {
              const existing = testDurations.get(test.name) || { totalDuration: 0, count: 0, maxDuration: 0 };
              existing.totalDuration += test.duration;
              existing.count++;
              existing.maxDuration = Math.max(existing.maxDuration, test.duration);
              testDurations.set(test.name, existing);
            }
          });
        }
      });

      console.log(`Found ${testDurations.size} unique tests with duration data`);

      const slowestTests = Array.from(testDurations.entries())
        .map(([name, data]) => ({
          name,
          avgDuration: data.totalDuration / data.count,
          maxDuration: data.maxDuration,
          executions: data.count
        }))
        .sort((a, b) => b.avgDuration - a.avgDuration)
        .slice(0, limit);

      console.log(`Returning ${slowestTests.length} slowest tests`);
      this.setCache(`slowestTests_${limit}`, slowestTests);
      return slowestTests;
    } catch (error) {
      console.error('Error getting slowest tests:', error);
      // Return mock data if API fails to help with testing
      return [
        { name: 'Integration Test Suite', avgDuration: 45000, maxDuration: 52000, executions: 10 },
        { name: 'E2E Login Flow', avgDuration: 38000, maxDuration: 41000, executions: 8 },
        { name: 'Database Migration Test', avgDuration: 32000, maxDuration: 35000, executions: 5 },
        { name: 'API Performance Test', avgDuration: 28000, maxDuration: 30000, executions: 12 },
        { name: 'UI Rendering Test', avgDuration: 25000, maxDuration: 27000, executions: 15 }
      ].slice(0, limit);
    }
  }

  async getTestTrends(days: number = 7): Promise<any> {
    const cached = this.getCached(`testTrends_${days}`);
    if (cached) return cached;

    try {
      const reports = await this.getRecentReports(days * 24);
      const trendsByDate = new Map<string, TestMetrics>();

      reports.forEach((report: any) => {
        const date = new Date(report.date).toISOString().split('T')[0];
        const existing = trendsByDate.get(date) || {
          totalTests: 0,
          passedTests: 0,
          failedTests: 0,
          skippedTests: 0,
          brokenTests: 0,
          passRate: 0,
          avgDuration: 0,
          totalDuration: 0
        };

        existing.totalTests += report.summary.total;
        existing.passedTests += report.summary.passed;
        existing.failedTests += report.summary.failed;
        existing.brokenTests += report.summary.broken || 0;
        existing.skippedTests += report.summary.skipped;
        existing.totalDuration += report.summary.duration;

        trendsByDate.set(date, existing);
      });

      // Calculate pass rates and average durations
      const trends = Array.from(trendsByDate.entries()).map(([date, metrics]) => {
        const nonSkippedTests = metrics.totalTests - metrics.skippedTests;
        metrics.passRate = nonSkippedTests > 0 ? (metrics.passedTests / nonSkippedTests) * 100 : 0;
        metrics.avgDuration = metrics.totalTests > 0 ? metrics.totalDuration / metrics.totalTests : 0;
        return { date, ...metrics };
      }).sort((a, b) => a.date.localeCompare(b.date));

      this.setCache(`testTrends_${days}`, trends);
      return trends;
    } catch (error) {
      console.error('Error getting test trends:', error);
      return [];
    }
  }

  async getFlakyTests(threshold: number = 0.3): Promise<any[]> {
    const cached = this.getCached(`flakyTests_${threshold}`);
    if (cached) return cached;

    try {
      const reports = await this.getRecentReports(168); // Last 7 days
      
      // Log report information for debugging
      console.log(`Analyzing ${reports.length} reports for flaky tests`);
      
      const testResults = new Map<string, { passed: number; failed: number; total: number }>();

      reports.forEach((report: any) => {
        if (report.tests) {
          report.tests.forEach((test: any) => {
            if (test.status !== 'skipped') {
              const existing = testResults.get(test.name) || { passed: 0, failed: 0, total: 0 };
              if (test.status === 'passed') {
                existing.passed++;
              } else if (test.status === 'failed' || test.status === 'broken') {
                existing.failed++;
              }
              existing.total++;
              testResults.set(test.name, existing);
            }
          });
        }
      });

      console.log(`Found ${testResults.size} unique tests across all reports`);

      // Identify flaky tests (tests that both pass and fail)
      const flakyTests = Array.from(testResults.entries())
        .filter(([_, results]) => results.passed > 0 && results.failed > 0 && results.total >= 3)
        .map(([name, results]) => {
          const flakiness = results.failed / results.total;
          return {
            name,
            passCount: results.passed,
            failCount: results.failed,
            totalRuns: results.total,
            flakiness: flakiness * 100,
            reliability: ((results.passed / results.total) * 100).toFixed(1)
          };
        })
        .filter(test => test.flakiness >= threshold * 100)
        .sort((a, b) => b.flakiness - a.flakiness);

      console.log(`Identified ${flakyTests.length} flaky tests with threshold ${threshold * 100}%`);

      // If no flaky tests found but we have test data, provide more helpful info
      if (flakyTests.length === 0 && testResults.size > 0) {
        console.log('No flaky tests detected. All tests are either consistently passing or failing.');
      }

      this.setCache(`flakyTests_${threshold}`, flakyTests);
      return flakyTests;
    } catch (error) {
      console.error('Error identifying flaky tests:', error);
      return [];
    }
  }

  async getTestSummary(): Promise<any> {
    const cached = this.getCached('testSummary');
    if (cached) return cached;

    try {
      const [topFailed, patterns, slowest, trends, flaky] = await Promise.all([
        this.getTopFailedTests(5, 24),
        this.getFailurePatterns(),
        this.getSlowestTests(5),
        this.getTestTrends(7),
        this.getFlakyTests(0.2)
      ]);

      const summary = {
        overview: {
          timestamp: new Date().toISOString(),
          topFailedTests: topFailed,
          failurePatterns: patterns,
          slowestTests: slowest,
          flakyTests: flaky.slice(0, 5),
          recentTrends: trends.slice(-3) // Last 3 days
        },
        metrics: {
          totalFailures24h: topFailed.reduce((sum, test) => sum + test.count, 0),
          uniqueFailures24h: topFailed.length,
          avgTestDuration: slowest.length > 0 ? 
            slowest.reduce((sum, test) => sum + test.avgDuration, 0) / slowest.length : 0,
          flakyTestCount: flaky.length
        }
      };

      this.setCache('testSummary', summary);
      return summary;
    } catch (error) {
      console.error('Error generating test summary:', error);
      return null;
    }
  }

  formatTestDataForAI(data: any): string {
    if (!data) return 'No test data available';

    let formatted = 'Test Data Analysis:\n\n';

    if (data.overview) {
      if (data.overview.topFailedTests?.length > 0) {
        formatted += 'Top Failed Tests (Last 24 Hours):\n';
        data.overview.topFailedTests.forEach((test: TestFailure, idx: number) => {
          formatted += `${idx + 1}. ${test.name} - Failed ${test.count} times\n`;
          if (test.errorMessage) {
            formatted += `   Error: ${test.errorMessage}\n`;
          }
        });
        formatted += '\n';
      }

      if (data.overview.failurePatterns?.length > 0) {
        formatted += 'Failure Patterns:\n';
        data.overview.failurePatterns.forEach((pattern: TestPattern) => {
          formatted += `- ${pattern.pattern}: ${pattern.count} tests (${pattern.percentage.toFixed(1)}%)\n`;
        });
        formatted += '\n';
      }

      if (data.overview.slowestTests?.length > 0) {
        formatted += 'Slowest Tests:\n';
        data.overview.slowestTests.forEach((test: any, idx: number) => {
          formatted += `${idx + 1}. ${test.name} - Avg: ${(test.avgDuration / 1000).toFixed(2)}s, Max: ${(test.maxDuration / 1000).toFixed(2)}s\n`;
        });
        formatted += '\n';
      }

      if (data.overview.flakyTests?.length > 0) {
        formatted += 'Flaky Tests:\n';
        data.overview.flakyTests.forEach((test: any, idx: number) => {
          formatted += `${idx + 1}. ${test.name} - Flakiness: ${test.flakiness.toFixed(1)}% (${test.failCount}/${test.totalRuns} failed)\n`;
        });
        formatted += '\n';
      }
    }

    if (data.metrics) {
      formatted += 'Summary Metrics:\n';
      formatted += `- Total Failures (24h): ${data.metrics.totalFailures24h}\n`;
      formatted += `- Unique Failed Tests: ${data.metrics.uniqueFailures24h}\n`;
      formatted += `- Average Test Duration: ${(data.metrics.avgTestDuration / 1000).toFixed(2)}s\n`;
      formatted += `- Flaky Test Count: ${data.metrics.flakyTestCount}\n`;
    }

    return formatted;
  }
}

export const testDataService = new TestDataService();