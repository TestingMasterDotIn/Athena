import { TestBehavior } from '@/types/behaviors';

export interface EnvironmentStats {
    name: string;
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    avgDuration: number;
    totalDuration: number;
    passRate: number;
    failureRate: number;
    stabilityScore: number; // 0-100: based on pass rate and flakiness
    tests: TestBehavior[]; // Reference to all tests in this environment
}

export interface EnvironmentFailure {
    testName: string;
    error: string;
    occurrences: number;
    lastSeen: number; // timestamp
}

export interface EnvironmentComparison {
    metric: string;
    environments: Record<string, number | string>;
}

export interface EnvironmentAnalysis {
    environments: EnvironmentStats[];
    totalEnvironments: number;
    comparison: EnvironmentComparison[];
    topFailures: Record<string, EnvironmentFailure[]>; // environment name -> failures
}

/**
 * Extract environment from test tags
 * Looks for common environment patterns: @rlsdev, @rlsqa, @staging, @prod, @dev, @qa, etc.
 */
const getEnvironment = (test: TestBehavior): string => {
    if (!test.tags || test.tags.length === 0) return 'untagged';
    
    // Common environment patterns
    const envPatterns = [
        'rlsdev', 'rlsqa', 'rlsstg', 'rlsprod',
        'dev', 'qa', 'staging', 'stg', 'prod', 'production',
        'test', 'uat', 'sit', 'preprod'
    ];
    
    // Check each tag for environment patterns
    for (const tag of test.tags) {
        const cleanTag = tag.toLowerCase().replace('@', '').trim();
        for (const pattern of envPatterns) {
            if (cleanTag.includes(pattern)) {
                // Return the full tag for better readability
                return tag.replace('@', '');
            }
        }
    }
    
    return 'untagged';
};

/**
 * Calculate stability score based on pass rate and flakiness
 */
const calculateStabilityScore = (stats: Omit<EnvironmentStats, 'stabilityScore'>): number => {
    const { passRate, tests } = stats;
    
    // Count flaky tests
    const flakyCount = tests.filter(t => t.flaky || (t.retryCount && t.retryCount > 0)).length;
    const flakinessRate = tests.length > 0 ? (flakyCount / tests.length) * 100 : 0;
    
    // Stability = 70% pass rate + 30% non-flakiness
    const stabilityFromPasses = passRate * 0.7;
    const stabilityFromNonFlaky = (100 - flakinessRate) * 0.3;
    
    return Math.round(stabilityFromPasses + stabilityFromNonFlaky);
};

/**
 * Calculate statistics for an environment
 */
const calculateEnvironmentStats = (name: string, tests: TestBehavior[]): EnvironmentStats => {
    const total = tests.length;
    if (total === 0) {
        return {
            name,
            total: 0,
            passed: 0,
            failed: 0,
            broken: 0,
            skipped: 0,
            avgDuration: 0,
            totalDuration: 0,
            passRate: 0,
            failureRate: 0,
            stabilityScore: 0,
            tests: []
        };
    }
    
    const passed = tests.filter(t => t.status === 'passed').length;
    const failed = tests.filter(t => t.status === 'failed').length;
    const broken = tests.filter(t => t.status === 'broken').length;
    const skipped = tests.filter(t => t.status === 'skipped').length;
    
    const totalDuration = tests.reduce((sum, t) => sum + (t.duration || 0), 0);
    const avgDuration = Math.round(totalDuration / total);
    
    const passRate = parseFloat((passed / total * 100).toFixed(1));
    const failureRate = parseFloat(((failed + broken) / total * 100).toFixed(1));
    
    const baseStats = {
        name,
        total,
        passed,
        failed,
        broken,
        skipped,
        avgDuration,
        totalDuration,
        passRate,
        failureRate,
        tests
    };
    
    return {
        ...baseStats,
        stabilityScore: calculateStabilityScore(baseStats)
    };
};

/**
 * Extract top failures for each environment
 */
const extractTopFailures = (environmentTests: Map<string, TestBehavior[]>): Record<string, EnvironmentFailure[]> => {
    const result: Record<string, EnvironmentFailure[]> = {};
    
    environmentTests.forEach((tests, envName) => {
        const failedTests = tests.filter(t => t.status === 'failed' || t.status === 'broken');
        
        // Group by error signature
        const errorMap = new Map<string, EnvironmentFailure>();
        
        failedTests.forEach(test => {
            const errorMsg = test.statusDetails?.message || 'Unknown error';
            const signature = errorMsg.substring(0, 100); // Use first 100 chars as signature
            
            if (errorMap.has(signature)) {
                const existing = errorMap.get(signature)!;
                existing.occurrences++;
                const testTime = test.time?.stop || Date.now();
                if (testTime > existing.lastSeen) {
                    existing.lastSeen = testTime;
                }
            } else {
                errorMap.set(signature, {
                    testName: test.name,
                    error: errorMsg,
                    occurrences: 1,
                    lastSeen: test.time?.stop || Date.now()
                });
            }
        });
        
        // Sort by occurrences and take top 5
        result[envName] = Array.from(errorMap.values())
            .sort((a, b) => b.occurrences - a.occurrences)
            .slice(0, 5);
    });
    
    return result;
};

/**
 * Create comparison data for environments
 */
const createComparison = (environments: EnvironmentStats[]): EnvironmentComparison[] => {
    if (environments.length === 0) return [];
    
    return [
        {
            metric: 'Pass Rate',
            environments: Object.fromEntries(
                environments.map(env => [env.name, `${env.passRate}%`])
            )
        },
        {
            metric: 'Failure Rate',
            environments: Object.fromEntries(
                environments.map(env => [env.name, `${env.failureRate}%`])
            )
        },
        {
            metric: 'Stability Score',
            environments: Object.fromEntries(
                environments.map(env => [env.name, env.stabilityScore])
            )
        },
        {
            metric: 'Total Tests',
            environments: Object.fromEntries(
                environments.map(env => [env.name, env.total])
            )
        },
        {
            metric: 'Avg Duration',
            environments: Object.fromEntries(
                environments.map(env => [env.name, `${(env.avgDuration / 1000).toFixed(1)}s`])
            )
        },
        {
            metric: 'Failed Tests',
            environments: Object.fromEntries(
                environments.map(env => [env.name, env.failed + env.broken])
            )
        }
    ];
};

/**
 * Analyze test environments
 */
export const analyzeEnvironmentHealth = (tests: TestBehavior[]): EnvironmentAnalysis => {
    // Group tests by environment
    const environmentMap = new Map<string, TestBehavior[]>();
    
    tests.forEach(test => {
        const env = getEnvironment(test);
        if (!environmentMap.has(env)) {
            environmentMap.set(env, []);
        }
        environmentMap.get(env)!.push(test);
    });
    
    // Calculate stats for each environment
    const environments = Array.from(environmentMap.entries())
        .map(([name, envTests]) => calculateEnvironmentStats(name, envTests))
        .sort((a, b) => {
            // Sort by: 1) Has tests, 2) Stability (descending), 3) Name
            if (a.total === 0 && b.total > 0) return 1;
            if (a.total > 0 && b.total === 0) return -1;
            if (b.stabilityScore !== a.stabilityScore) {
                return b.stabilityScore - a.stabilityScore;
            }
            return a.name.localeCompare(b.name);
        });
    
    // Extract top failures per environment
    const topFailures = extractTopFailures(environmentMap);
    
    // Create comparison data
    const comparison = createComparison(environments);
    
    return {
        environments,
        totalEnvironments: environments.length,
        comparison,
        topFailures
    };
};
