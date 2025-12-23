import { TestBehavior } from '@/types/behaviors';


export interface PerformanceMetric {
    testName: string;
    suiteName: string;
    project: string;
    currentDuration: number;
    baselineDuration: number; // Avg of previous runs
    percentageChange: number; // +ve = slower, -ve = faster
    history: { date: number; duration: number; runId: string }[];
    status: 'regression' | 'improvement' | 'stable';
    severity: 'high' | 'medium' | 'low' | 'none';
}

export interface PerformanceAnalysis {
    topRegressions: PerformanceMetric[];
    topImprovements: PerformanceMetric[];
    slowestTests: PerformanceMetric[];
}

export const analyzePerformance = (tests: TestBehavior[], currentRunId?: string): PerformanceAnalysis => {
    // 1. Group tests by signature (fullName + project + parameters) to track same test over time
    // We use a key like: "Project|Suite|TestName"
    const groups = new Map<string, TestBehavior[]>();

    tests.forEach(test => {
        // Use parameters to distinguish (e.g. Chrome vs Firefox)
        const browser = test.parameters?.find(p => p.name === 'Project')?.value || test.project || 'default';
        const key = `${browser}|${test.fullName}`;

        if (!groups.has(key)) {
            groups.set(key, []);
        }
        groups.get(key)!.push(test);
    });

    const metrics: PerformanceMetric[] = [];

    groups.forEach((groupTests, key) => {
        // 2. Sort by time asc
        groupTests.sort((a, b) => (a.time?.start || 0) - (b.time?.start || 0));

        const lastExecution = groupTests[groupTests.length - 1];
        const currentDuration = lastExecution.duration || 0;

        let baselineDuration = currentDuration;
        let percentageChange = 0;
        let status: 'regression' | 'improvement' | 'stable' = 'stable';
        let severity: 'high' | 'medium' | 'low' | 'none' = 'none';

        if (groupTests.length >= 2) {
            const historyData = groupTests.slice(0, groupTests.length - 1);
            const baselineWindow = historyData.slice(-5);

            if (baselineWindow.length > 0) {
                baselineDuration = baselineWindow.reduce((sum, t) => sum + (t.duration || 0), 0) / baselineWindow.length;

                // Skip if tests are super fast (flaky duration noise < 100ms)
                // But don't skip the whole test metric, just keeping status as stable
                if (!(baselineDuration < 100 && currentDuration < 100)) {
                    const diff = currentDuration - baselineDuration;
                    percentageChange = baselineDuration > 0 ? (diff / baselineDuration) * 100 : 0;

                    if (percentageChange > 10) { // 10% threshold
                        status = 'regression';
                        if (percentageChange > 50 || diff > 2000) severity = 'high';
                        else if (percentageChange > 20) severity = 'medium';
                        else severity = 'low';
                    } else if (percentageChange < -10) {
                        status = 'improvement';
                    }
                }
            }
        }

        const [browserName] = key.split('|');

        metrics.push({
            testName: lastExecution.name,
            suiteName: lastExecution.suiteName || '',
            project: browserName,
            currentDuration,
            baselineDuration,
            percentageChange,
            history: groupTests.map(t => ({
                date: t.time?.start || 0,
                duration: t.duration || 0,
                runId: t.runId || ''
            })),
            status,
            severity
        });
    });

    // Sort accordingly
    const topRegressions = metrics
        .filter(m => m.status === 'regression')
        .sort((a, b) => b.percentageChange - a.percentageChange)
        .slice(0, 10);

    const topImprovements = metrics
        .filter(m => m.status === 'improvement')
        .sort((a, b) => a.percentageChange - b.percentageChange) // most negative first
        .slice(0, 10);

    // Absolute slowest tests in the latest run
    const slowestTests = metrics
        .sort((a, b) => b.currentDuration - a.currentDuration)
        .slice(0, 10);

    return {
        topRegressions,
        topImprovements,
        slowestTests
    };
};
