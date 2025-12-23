export interface TestExecutionRecord {
  testId: string;
  testName: string;
  suite: string;
  status: 'passed' | 'failed' | 'skipped' | 'broken';
  duration: number;
  timestamp: number;
  errorType?: string;
  errorMessage?: string;
  stackTrace?: string;
  browser?: string;
  os: string;
  filesChanged: string[];
  linesChanged: number;
  cpuUsage: number;
  memoryUsage: number;
  networkLatency: number;
  retryCount: number;
  author: string;
  commit: string;
  branch: string;
}

export class TestDataGenerator {
  private suites = ['Auth', 'Payment', 'UI', 'API', 'Database', 'Integration'];
  private browsers = ['chrome', 'firefox', 'safari', 'edge'];
  private operatingSystems = ['windows', 'mac', 'linux'];
  private errorTypes = ['timeout', 'assertion', 'network', 'null_reference', 'permission'];
  private authors = ['alice', 'bob', 'charlie', 'david', 'emma'];
  private branches = ['main', 'develop', 'feature/auth', 'feature/payment', 'bugfix/ui'];
  
  private testPatterns = [
    { name: 'stable_test', passRate: 0.95, avgDuration: 1000, flakiness: 0.02 },
    { name: 'flaky_test', passRate: 0.7, avgDuration: 2000, flakiness: 0.3 },
    { name: 'slow_test', passRate: 0.85, avgDuration: 5000, flakiness: 0.1 },
    { name: 'failing_test', passRate: 0.2, avgDuration: 1500, flakiness: 0.05 },
    { name: 'performance_test', passRate: 0.9, avgDuration: 3000, flakiness: 0.15 }
  ];

  generateHistoricalData(numTests: number = 100, executionsPerTest: number = 50): TestExecutionRecord[] {
    const records: TestExecutionRecord[] = [];
    const now = Date.now();
    
    for (let t = 0; t < numTests; t++) {
      const pattern = this.testPatterns[t % this.testPatterns.length];
      const suite = this.suites[Math.floor(Math.random() * this.suites.length)];
      const testId = `test-${suite.toLowerCase()}-${t}`;
      const testName = `${pattern.name}_${t}`;
      
      for (let e = 0; e < executionsPerTest; e++) {
        const execution = this.generateExecution(
          testId,
          testName,
          suite,
          pattern,
          now - (executionsPerTest - e) * 3600000 // 1 hour apart
        );
        records.push(execution);
      }
    }
    
    return records;
  }
  
  private generateExecution(
    testId: string,
    testName: string,
    suite: string,
    pattern: any,
    timestamp: number
  ): TestExecutionRecord {
    // Determine if test passes based on pattern
    const passed = Math.random() < pattern.passRate;
    
    // Add some flakiness
    const isFlaky = Math.random() < pattern.flakiness;
    const status = isFlaky && passed ? 'failed' : (passed ? 'passed' : 'failed');
    
    // Generate duration with variance
    const durationVariance = pattern.avgDuration * 0.3;
    const duration = pattern.avgDuration + (Math.random() - 0.5) * durationVariance;
    
    // Time-based patterns (tests fail more during certain hours)
    const hour = new Date(timestamp).getHours();
    const timeBasedFailure = hour >= 0 && hour <= 6; // More failures at night
    
    const record: TestExecutionRecord = {
      testId,
      testName,
      suite,
      status: timeBasedFailure && Math.random() > 0.7 ? 'failed' : status,
      duration: Math.max(100, duration),
      timestamp,
      browser: this.browsers[Math.floor(Math.random() * this.browsers.length)],
      os: this.operatingSystems[Math.floor(Math.random() * this.operatingSystems.length)],
      filesChanged: this.generateFileChanges(),
      linesChanged: Math.floor(Math.random() * 200),
      cpuUsage: this.generateCpuUsage(pattern),
      memoryUsage: this.generateMemoryUsage(pattern),
      networkLatency: Math.floor(Math.random() * 200),
      retryCount: isFlaky ? Math.floor(Math.random() * 3) : 0,
      author: this.authors[Math.floor(Math.random() * this.authors.length)],
      commit: this.generateCommitHash(),
      branch: this.branches[Math.floor(Math.random() * this.branches.length)]
    };
    
    // Add error details for failed tests
    if (record.status === 'failed') {
      const errorType = this.errorTypes[Math.floor(Math.random() * this.errorTypes.length)];
      record.errorType = errorType;
      record.errorMessage = this.generateErrorMessage(errorType);
      record.stackTrace = this.generateStackTrace(errorType, testName);
    }
    
    return record;
  }
  
  private generateFileChanges(): string[] {
    const numFiles = Math.floor(Math.random() * 5) + 1;
    const files: string[] = [];
    const fileNames = [
      'src/auth/login.ts',
      'src/payment/processor.ts',
      'src/components/Dashboard.tsx',
      'src/utils/validation.ts',
      'src/api/endpoints.ts',
      'src/database/queries.ts',
      'tests/integration/auth.test.ts'
    ];
    
    for (let i = 0; i < numFiles; i++) {
      files.push(fileNames[Math.floor(Math.random() * fileNames.length)]);
    }
    
    return [...new Set(files)];
  }
  
  private generateCpuUsage(pattern: any): number {
    // Slower tests use more CPU
    const baseCpu = (pattern.avgDuration / 5000) * 50;
    return Math.min(100, baseCpu + Math.random() * 30);
  }
  
  private generateMemoryUsage(pattern: any): number {
    // Memory usage correlates with test complexity
    const baseMemory = 50 + (pattern.avgDuration / 100);
    return Math.min(500, baseMemory + Math.random() * 100);
  }
  
  private generateCommitHash(): string {
    return Math.random().toString(36).substring(2, 9);
  }
  
  private generateErrorMessage(errorType: string): string {
    const messages: Record<string, string[]> = {
      timeout: [
        'Test exceeded timeout of 5000ms',
        'Operation timed out after 3000ms',
        'Async callback was not invoked within timeout'
      ],
      assertion: [
        'Expected value to be true, received false',
        'Element not found with selector #submit-btn',
        'Expected 200, received 404'
      ],
      network: [
        'ECONNREFUSED: Connection refused',
        'Network request failed',
        'Unable to reach server at localhost:3000'
      ],
      null_reference: [
        'Cannot read property "id" of undefined',
        'TypeError: null is not an object',
        'Cannot invoke method on null reference'
      ],
      permission: [
        'Permission denied: cannot access file',
        'Insufficient privileges',
        'Access denied to resource'
      ]
    };
    
    const errorMessages = messages[errorType] || ['Unknown error'];
    return errorMessages[Math.floor(Math.random() * errorMessages.length)];
  }
  
  private generateStackTrace(errorType: string, testName: string): string {
    return `Error: ${this.generateErrorMessage(errorType)}
    at ${testName} (test/suite.spec.ts:42:15)
    at Suite.describe (node_modules/mocha/lib/suite.js:123:5)
    at Object.exports.describe (node_modules/mocha/lib/mocha.js:234:10)
    at Module._compile (module.js:456:26)
    at Object.Module._extensions..js (module.js:474:10)`;
  }
  
  generateRealtimeData(numExecutions: number = 10): TestExecutionRecord[] {
    const records: TestExecutionRecord[] = [];
    const now = Date.now();
    
    for (let i = 0; i < numExecutions; i++) {
      const pattern = this.testPatterns[Math.floor(Math.random() * this.testPatterns.length)];
      const suite = this.suites[Math.floor(Math.random() * this.suites.length)];
      const testId = `test-realtime-${i}`;
      const testName = `realtime_${pattern.name}_${i}`;
      
      const execution = this.generateExecution(
        testId,
        testName,
        suite,
        pattern,
        now - i * 60000 // 1 minute apart
      );
      
      records.push(execution);
    }
    
    return records;
  }
  
  // Generate specific patterns for testing
  generatePatternedData(pattern: 'failing' | 'flaky' | 'slow' | 'improving', count: number = 20): TestExecutionRecord[] {
    const records: TestExecutionRecord[] = [];
    const now = Date.now();
    
    for (let i = 0; i < count; i++) {
      let status: 'passed' | 'failed';
      let duration: number;
      
      switch (pattern) {
        case 'failing':
          // Mostly failures
          status = Math.random() > 0.8 ? 'passed' : 'failed';
          duration = 1500;
          break;
          
        case 'flaky':
          // Alternating pass/fail
          status = i % 2 === 0 ? 'passed' : 'failed';
          duration = 2000 + Math.random() * 1000;
          break;
          
        case 'slow':
          // Slow but passing
          status = 'passed';
          duration = 8000 + Math.random() * 2000;
          break;
          
        case 'improving':
          // Gradually improving pass rate
          status = Math.random() < (0.3 + (i / count) * 0.6) ? 'passed' : 'failed';
          duration = 3000 - (i / count) * 1500;
          break;
          
        default:
          status = 'passed';
          duration = 1000;
      }
      
      const record: TestExecutionRecord = {
        testId: `pattern-${pattern}-test`,
        testName: `${pattern}_pattern_test`,
        suite: 'Patterns',
        status,
        duration,
        timestamp: now - (count - i) * 3600000,
        os: 'linux',
        filesChanged: [],
        linesChanged: 10,
        cpuUsage: 50,
        memoryUsage: 100,
        networkLatency: 50,
        retryCount: pattern === 'flaky' ? 1 : 0,
        author: 'system',
        commit: this.generateCommitHash(),
        branch: 'main'
      };
      
      if (status === 'failed') {
        record.errorType = 'assertion';
        record.errorMessage = `Test failed with pattern: ${pattern}`;
        record.stackTrace = 'Stack trace for pattern test';
      }
      
      records.push(record);
    }
    
    return records;
  }
  
  // Generate correlated data (tests that fail together)
  generateCorrelatedFailures(numGroups: number = 3, testsPerGroup: number = 5): TestExecutionRecord[] {
    const records: TestExecutionRecord[] = [];
    const now = Date.now();
    
    for (let g = 0; g < numGroups; g++) {
      const groupFailure = Math.random() > 0.5;
      const suite = this.suites[g % this.suites.length];
      
      for (let t = 0; t < testsPerGroup; t++) {
        const record: TestExecutionRecord = {
          testId: `correlated-${g}-${t}`,
          testName: `correlated_test_${g}_${t}`,
          suite,
          status: groupFailure ? 'failed' : 'passed',
          duration: 1000 + Math.random() * 1000,
          timestamp: now,
          os: 'linux',
          filesChanged: [`src/${suite.toLowerCase()}/component.ts`],
          linesChanged: 50,
          cpuUsage: 60,
          memoryUsage: 150,
          networkLatency: 100,
          retryCount: 0,
          author: 'developer',
          commit: this.generateCommitHash(),
          branch: 'develop'
        };
        
        if (groupFailure) {
          record.errorType = 'dependency';
          record.errorMessage = `Dependency failure in ${suite}`;
          record.stackTrace = `Correlated failure in group ${g}`;
        }
        
        records.push(record);
      }
    }
    
    return records;
  }
}

// Singleton instance
let instance: TestDataGenerator | null = null;

export const getTestDataGenerator = (): TestDataGenerator => {
  if (!instance) {
    instance = new TestDataGenerator();
  }
  return instance;
};

export default TestDataGenerator;