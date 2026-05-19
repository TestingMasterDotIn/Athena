export interface PWR_Config {
    configFile: string;
    rootDir: string;
    forbidOnly: boolean;
    fullyParallel: boolean;
    globalSetup: string | null;
    globalTeardown: string | null;
    globalTimeout: number;
    grep: any;
    grepInvert: any;
    maxFailures: number;
    metadata: {
        actualWorkers: number;
    };
    preserveOutput: string;
    reporter: any[];
    reportSlowTests: {
        max: number;
        threshold: number;
    };
    quiet: boolean;
    projects: PWR_Project[];
    shard: any;
    updateSnapshots: string;
    updateSourceMethod: string;
    version: string;
    workers: number;
    webServer: any;
}

export interface PWR_Project {
    outputDir: string;
    repeatEach: number;
    retries: number;
    metadata: any;
    id: string;
    name: string;
    testDir: string;
    testIgnore: any[];
    testMatch: string[];
    timeout: number;
}

export interface PWR_TestResult {
    workerIndex: number;
    parallelIndex: number;
    status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
    duration: number;
    errors: any[];
    error?: {
        message: string;
        stack: string;
        location: {
            file: string;
            column: number;
            line: number;
        }
    };
    stdout: any[];
    stderr: any[];
    retry: number;
    steps: any[];
    startTime: string;
    annotations: any[];
    attachments: {
        name: string;
        contentType: string;
        path: string;
    }[];
}

export interface PWR_Test {
    timeout: number;
    annotations: any[];
    expectedStatus: string;
    projectId: string;
    projectName: string;
    results: PWR_TestResult[];
    status: 'expected' | 'unexpected' | 'flaky' | 'skipped';
}

export interface PWR_Spec {
    title: string;
    ok: boolean;
    tags: any[];
    tests: PWR_Test[];
    id: string;
    file: string;
    line: number;
    column: number;
}

export interface PWR_Suite {
    title: string;
    file: string;
    column: number;
    line: number;
    specs: PWR_Spec[];
    suites?: PWR_Suite[];
}

export interface PlaywrightReport {
    config: PWR_Config;
    suites: PWR_Suite[];
    errors?: any[];
}
