import { TestBehavior } from '@/types/behaviors';

export interface EnvironmentStats {
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    duration: number; // Avg duration
    failureRate: number;
}

export interface EnvironmentDimension {
    name: string; // e.g., "chromium", "worker-1", "ubuntu"
    stats: EnvironmentStats;
}

export interface EnvironmentAnalysis {
    browsers: EnvironmentDimension[];
    workers: EnvironmentDimension[];
    systems: EnvironmentDimension[];
    heatmap: {
        x: string[]; // e.g., Browsers
        y: string[]; // e.g., Workers or Systems
        data: number[][]; // Failure rates
    };
}

/**
 * Extract browser from tags or test name
 */
const getBrowser = (test: TestBehavior): string => {
    const browserTags = ['chromium', 'firefox', 'webkit', 'chrome', 'edge', 'safari'];
    // Check tags first
    if (test.tags) {
        const found = test.tags.find(tag => browserTags.includes(tag.toLowerCase().replace('@', '')));
        if (found) return found.toLowerCase().replace('@', '');
    }
    // Check parameters
    if (test.parameters) {
        const projParam = test.parameters.find(p => p.name === 'Project');
        if (projParam) return projParam.value.toLowerCase();
    }
    // Check project field
    if (test.project) {
        return test.project.toLowerCase();
    }

    return 'unknown';
};

/**
 * Extract worker/thread ID
 */
const getWorker = (test: TestBehavior): string => {
    return test.threadId || 'main';
};

/**
 * Aggregates statistics for a group of tests
 */
const calculateStats = (tests: TestBehavior[]): EnvironmentStats => {
    const total = tests.length;
    if (total === 0) return { total: 0, passed: 0, failed: 0, broken: 0, skipped: 0, duration: 0, failureRate: 0 };

    const passed = tests.filter(t => t.status === 'passed').length;
    const failed = tests.filter(t => t.status === 'failed').length;
    const broken = tests.filter(t => t.status === 'broken').length;
    const skipped = tests.filter(t => t.status === 'skipped').length;

    const totalDuration = tests.reduce((sum, t) => sum + (t.duration || 0), 0);
    const failureRate = ((failed + broken) / total) * 100;

    return {
        total,
        passed,
        failed,
        broken,
        skipped,
        duration: Math.round(totalDuration / total),
        failureRate: parseFloat(failureRate.toFixed(1))
    };
};

export const analyzeEnvironmentHealth = (tests: TestBehavior[]): EnvironmentAnalysis => {
    const browserMap = new Map<string, TestBehavior[]>();
    const workerMap = new Map<string, TestBehavior[]>();
    const systemMap = new Map<string, TestBehavior[]>();

    tests.forEach(test => {
        // Browser Analysis
        const browser = getBrowser(test);
        if (!browserMap.has(browser)) browserMap.set(browser, []);
        browserMap.get(browser)!.push(test);

        // Worker Analysis
        const worker = getWorker(test);
        if (!workerMap.has(worker)) workerMap.set(worker, []);
        workerMap.get(worker)!.push(test);

        // System Analysis (inferred from tags like @mobile, @desktop or OS tags if available)
        // This assumes custom tags for OS, otherwise defaults to 'desktop'
        let system = 'desktop';
        if (test.tags) {
            if (test.tags.some(t => t.includes('mobile') || t.includes('android') || t.includes('ios'))) system = 'mobile';
            if (test.tags.some(t => t.includes('linux'))) system = 'linux';
            if (test.tags.some(t => t.includes('win'))) system = 'windows';
            if (test.tags.some(t => t.includes('mac'))) system = 'macos';
        }
        if (!systemMap.has(system)) systemMap.set(system, []);
        systemMap.get(system)!.push(test);
    });

    const browsers = Array.from(browserMap.entries()).map(([name, group]) => ({
        name,
        stats: calculateStats(group)
    })).sort((a, b) => b.stats.failureRate - a.stats.failureRate); // Worst first

    const workers = Array.from(workerMap.entries()).map(([name, group]) => ({
        name,
        stats: calculateStats(group)
    })).sort((a, b) => b.stats.failureRate - a.stats.failureRate);

    const systems = Array.from(systemMap.entries()).map(([name, group]) => ({
        name,
        stats: calculateStats(group)
    })).sort((a, b) => b.stats.failureRate - a.stats.failureRate);

    // Generate Matrix/Heatmap (Worker vs Browser)
    // X-axis: Browsers, Y-axis: Workers
    const xLabels = browsers.map(b => b.name);
    const yLabels = workers.slice(0, 10).map(w => w.name); // Limit to top 10 workers to avoid huge matrix

    const heatmapData = yLabels.map(workerName => {
        return xLabels.map(browserName => {
            const cellTests = tests.filter(t =>
                getWorker(t) === workerName && getBrowser(t) === browserName
            );
            const stats = calculateStats(cellTests);
            return stats.failureRate;
        });
    });

    return {
        browsers,
        workers,
        systems,
        heatmap: {
            x: xLabels,
            y: yLabels,
            data: heatmapData
        }
    };
};
