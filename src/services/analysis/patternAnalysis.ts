import { TestBehavior } from '@/types/behaviors';

export type PatternLifecycle = 'new' | 'recurring' | 'chronic';
export type ImpactLevel = 'critical' | 'high' | 'medium' | 'low';
export type FlakinessLevel = 'stable' | 'intermittent' | 'flaky' | 'highly-flaky';

export interface RootCauseSuggestion {
    category: string;
    suggestion: string;
    confidence: 'high' | 'medium' | 'low';
    actions: string[];
}

export interface FlakinessMetrics {
    level: FlakinessLevel;
    failureRate: number; // 0-100
    totalRuns: number;
    consecutiveFailures: number;
    passFailPattern: string; // e.g., "FFFPFFPF" - last 10 runs
}

export interface FailurePattern {
    id: string;
    signature: string; // The sanitized error message (pattern)
    count: number;
    tests: TestBehavior[];
    commonFeatures: {
        browser?: string;
        platform?: string;
        specFile?: string;
    };
    // Smart Analysis enhancements
    lifecycle?: PatternLifecycle;
    impactLevel?: ImpactLevel;
    impactScore?: number;
    flakiness?: FlakinessMetrics;
    rootCause?: RootCauseSuggestion;
    firstSeen?: Date;
    lastSeen?: Date;
    affectedEnvironments?: string[];
}

/**
 * Extracts the error type from the first line of a stack trace.
 * e.g. "TimeoutError: waiting for locator" → "TimeoutError"
 */
const extractErrorType = (firstLine: string): string | null => {
    const match = firstLine.match(/^([A-Za-z][A-Za-z0-9]*(?:Error|Exception|Failure))\b/);
    return match ? match[1] : null;
};

/** Frame origins considered internal — not user test code */
const INTERNAL_FRAME_PATTERNS = [
    'node:internal/',
    'node_modules/',
    'playwright-core',
    '@playwright/test',
    'node_modules/@playwright',
    'internal/process',
];

const isUserFrame = (frame: string): boolean =>
    !INTERNAL_FRAME_PATTERNS.some(p => frame.includes(p));

/**
 * Normalizes a stack frame location to "filename.ts:line" by stripping the
 * absolute path prefix that varies per machine/CI runner.
 */
const normalizeFrameLocation = (frame: string): string => {
    // Match "at Something (path/to/file.ts:12:34)" or "at path/to/file.ts:12:34"
    const locMatch = frame.match(/\(([^)]+)\)$/) || frame.match(/at\s+(.+)$/);
    if (!locMatch) return frame.trim();

    let loc = locMatch[1].trim();
    // Remove column number — keep only file:line
    loc = loc.replace(/(:\d+):\d+$/, '$1');
    // Strip everything up to and including the last path separator before the filename
    // Keep at most the last two path segments for readability (dir/file.ts:12)
    const segments = loc.replace(/\\/g, '/').split('/');
    return segments.slice(-2).join('/');
};

/**
 * Derives a stable, meaningful pattern signature from a stack trace.
 * Clusters tests that fail at the same source location with the same error type.
 *
 * Falls back to sanitizing the plain error message when no trace is available.
 */
export const getErrorSignature = (trace: string, message?: string): string => {
    if (trace) {
        const lines = trace.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

        // Identify the error type from the leading line
        const errorType = lines.length > 0 ? (extractErrorType(lines[0]) ?? 'Error') : 'Error';

        // Find first user-code frame
        const userFrame = lines.find(l => l.startsWith('at ') && isUserFrame(l));
        if (userFrame) {
            const location = normalizeFrameLocation(userFrame);
            return `${errorType} @ ${location}`;
        }

        // No user frame found — derive a short signature from the first line of the trace
        const firstLine = lines[0] || '';
        const truncated = firstLine.length > 120 ? firstLine.substring(0, 120) + '…' : firstLine;
        return truncated || 'Unknown Error';
    }

    // --- Fallback: sanitize plain error message ---
    if (!message) return 'Unknown Error';

    let pattern = message.length > 500 ? message.substring(0, 500) + '...' : message;
    pattern = pattern.replace(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '<GUID>');
    pattern = pattern.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g, '<TIMESTAMP>');
    pattern = pattern.replace(/0x[0-9a-fA-F]+/g, '<MEM_ADDR>');
    pattern = pattern.replace(/([#._\-/])\d{3,}/g, '$1<ID>');
    return pattern.replace(/\s+/g, ' ').trim();
};

/**
 * Calculates flakiness metrics for a pattern based on all test occurrences
 */
export const calculatePatternFlakiness = (allTests: TestBehavior[], uniqueTestCount: number): FlakinessMetrics => {
    // Group tests by test name to build per-test history
    const testHistories = new Map<string, TestBehavior[]>();
    
    allTests.forEach(test => {
        const key = test.fullName || test.name;
        if (!testHistories.has(key)) {
            testHistories.set(key, []);
        }
        testHistories.get(key)!.push(test);
    });

    // Calculate metrics across all unique tests
    let totalFailures = 0;
    let totalRuns = 0;
    let maxConsecutiveFailures = 0;

    testHistories.forEach((runs) => {
        // Sort by time
        const sortedRuns = runs.sort((a, b) => (a.time?.start || 0) - (b.time?.start || 0));
        totalRuns += sortedRuns.length;
        
        const failures = sortedRuns.filter(r => ['failed', 'broken'].includes(r.status)).length;
        totalFailures += failures;

        // Calculate consecutive failures from most recent
        let consecutive = 0;
        for (let i = sortedRuns.length - 1; i >= 0; i--) {
            if (['failed', 'broken'].includes(sortedRuns[i].status)) {
                consecutive++;
            } else {
                break;
            }
        }
        maxConsecutiveFailures = Math.max(maxConsecutiveFailures, consecutive);
    });

    const failureRate = totalRuns > 0 ? (totalFailures / totalRuns) * 100 : 0;

    // Create aggregated pattern from all test runs chronologically
    let passFailPattern = '';
    if (totalRuns > 0) {
        // Collect all test runs with timestamps
        const allRuns: Array<{ status: string; time: number }> = [];
        testHistories.forEach((runs) => {
            runs.forEach(run => {
                allRuns.push({
                    status: run.status,
                    time: run.time?.start || 0
                });
            });
        });
        
        // Sort by time and take last 10
        const sortedAllRuns = allRuns
            .sort((a, b) => a.time - b.time)
            .slice(-10);
        
        passFailPattern = sortedAllRuns
            .map(r => {
                if (r.status === 'passed') return 'P';
                if (r.status === 'failed' || r.status === 'broken') return 'F';
                if (r.status === 'skipped') return 'S';
                return '?';
            })
            .join('');
    }

    // Determine flakiness level
    let level: FlakinessLevel;
    if (failureRate >= 80 || maxConsecutiveFailures >= 5) {
        level = 'stable'; // Consistently failing (not flaky, just broken)
    } else if (failureRate >= 30 && failureRate < 80) {
        level = 'highly-flaky';
    } else if (failureRate >= 10 && failureRate < 30) {
        level = 'flaky';
    } else if (failureRate > 0 && failureRate < 10) {
        level = 'intermittent';
    } else {
        level = 'stable';
    }

    return {
        level,
        failureRate: Math.round(failureRate),
        totalRuns,
        consecutiveFailures: maxConsecutiveFailures,
        passFailPattern
    };
};

/**
 * Suggests root cause based on error signature patterns
 */
export const suggestRootCause = (signature: string, tests: TestBehavior[]): RootCauseSuggestion | undefined => {
    const lowerSig = signature.toLowerCase();

    // Stack-trace-derived signatures start with the error type name — match those explicitly
    if (/^timeouterror\b/i.test(signature)) {
        return {
            category: 'Timeout',
            suggestion: 'Tests are exceeding time limits. This could indicate slow operations, network latency, or insufficient timeout values.',
            confidence: 'high',
            actions: [
                'Increase timeout values if operations are legitimately slow',
                'Check for network latency issues',
                'Optimize slow operations (API calls, database queries)',
                'Review waitFor conditions and polling intervals'
            ]
        };
    }

    if (/^assertionerror\b/i.test(signature)) {
        return {
            category: 'Assertion Failure',
            suggestion: 'Test expectations do not match actual results. This could indicate business logic changes or incorrect test assumptions.',
            confidence: 'high',
            actions: [
                'Review recent code changes affecting tested functionality',
                'Verify test expectations are still valid',
                'Check if test data has changed',
                'Update test assertions if requirements changed'
            ]
        };
    }

    // Timeout patterns
    if (lowerSig.includes('timeout') || lowerSig.includes('timed out')) {
        return {
            category: 'Timeout',
            suggestion: 'Tests are exceeding time limits. This could indicate slow operations, network latency, or insufficient timeout values.',
            confidence: 'high',
            actions: [
                'Increase timeout values if operations are legitimately slow',
                'Check for network latency issues',
                'Optimize slow operations (API calls, database queries)',
                'Review waitFor conditions and polling intervals'
            ]
        };
    }

    // Element not found / locator issues
    if (lowerSig.includes('element not found') || lowerSig.includes('locator') || lowerSig.includes('selector')) {
        return {
            category: 'Element Not Found',
            suggestion: 'UI elements are not being found. This often indicates timing issues, incorrect selectors, or UI changes.',
            confidence: 'high',
            actions: [
                'Add proper wait conditions before interacting with elements',
                'Verify selectors are still valid after recent UI changes',
                'Use more resilient locators (test IDs, aria labels)',
                'Check if elements are dynamically loaded'
            ]
        };
    }

    // Network/API errors
    if (lowerSig.includes('network') || lowerSig.includes('fetch') || lowerSig.includes('econnrefused') || 
        lowerSig.includes('502') || lowerSig.includes('503') || lowerSig.includes('504')) {
        return {
            category: 'Network/API',
            suggestion: 'Network or API communication failures detected. Services may be unavailable or experiencing issues.',
            confidence: 'high',
            actions: [
                'Check if backend services are running',
                'Verify network connectivity and firewall rules',
                'Review recent API changes or deployments',
                'Implement retry logic for transient failures',
                'Check API rate limiting'
            ]
        };
    }

    // Assertion failures
    if (lowerSig.includes('expected') || lowerSig.includes('assert') || lowerSig.includes('toBe')) {
        return {
            category: 'Assertion Failure',
            suggestion: 'Test expectations do not match actual results. This could indicate business logic changes or incorrect test assumptions.',
            confidence: 'medium',
            actions: [
                'Review recent code changes affecting tested functionality',
                'Verify test expectations are still valid',
                'Check if test data has changed',
                'Update test assertions if requirements changed'
            ]
        };
    }

    // Authentication/Authorization
    if (lowerSig.includes('unauthorized') || lowerSig.includes('forbidden') || lowerSig.includes('401') || lowerSig.includes('403')) {
        return {
            category: 'Authentication',
            suggestion: 'Authentication or authorization failures. Credentials may be invalid or permissions changed.',
            confidence: 'high',
            actions: [
                'Verify test credentials are still valid',
                'Check if authentication tokens have expired',
                'Review recent permission or role changes',
                'Ensure test accounts have required access'
            ]
        };
    }

    // Uncategorized errors
    if (lowerSig.includes('uncategorizederror') || lowerSig.includes('uncategorized error')) {
        return {
            category: 'Uncategorized',
            suggestion: 'Generic error without specific details. This may indicate unexpected application state or infrastructure issues.',
            confidence: 'low',
            actions: [
                'Check recent deployments or infrastructure changes',
                'Review application logs for more details',
                'Verify test environment stability',
                'Add more detailed error logging'
            ]
        };
    }

    return undefined;
};

/**
 * Determines pattern lifecycle based on occurrence timestamps
 */
export const determineLifecycle = (tests: TestBehavior[]): { lifecycle: PatternLifecycle; firstSeen: Date; lastSeen: Date } => {
    const timestamps = tests
        .map(t => t.time?.start)
        .filter((t): t is number => t !== undefined)
        .sort((a, b) => a - b);

    if (timestamps.length === 0) {
        return {
            lifecycle: 'new',
            firstSeen: new Date(),
            lastSeen: new Date()
        };
    }

    const firstSeen = new Date(timestamps[0]);
    const lastSeen = new Date(timestamps[timestamps.length - 1]);
    const now = new Date();

    const ageInDays = (now.getTime() - firstSeen.getTime()) / (1000 * 60 * 60 * 24);

    let lifecycle: PatternLifecycle;
    if (ageInDays < 1) {
        lifecycle = 'new'; // Less than 24 hours
    } else if (ageInDays < 7) {
        lifecycle = 'recurring'; // 1-7 days
    } else {
        lifecycle = 'chronic'; // More than 7 days
    }

    return { lifecycle, firstSeen, lastSeen };
};

/**
 * Calculates impact score and level for a pattern
 */
export const calculateImpactScore = (
    affectedTests: number,
    totalOccurrences: number,
    flakiness: FlakinessMetrics
): { score: number; level: ImpactLevel } => {
    // Factors:
    // 1. Number of affected tests (weight: 40%)
    // 2. Total occurrences (weight: 30%)
    // 3. Failure rate consistency (weight: 30%)

    const testScore = Math.min(affectedTests / 10, 1) * 40; // Max at 10+ tests
    const occurrenceScore = Math.min(totalOccurrences / 50, 1) * 30; // Max at 50+ occurrences
    const consistencyScore = (flakiness.failureRate / 100) * 30; // Higher failure rate = higher impact

    const totalScore = testScore + occurrenceScore + consistencyScore;

    let level: ImpactLevel;
    if (totalScore >= 70) {
        level = 'critical';
    } else if (totalScore >= 50) {
        level = 'high';
    } else if (totalScore >= 30) {
        level = 'medium';
    } else {
        level = 'low';
    }

    return { score: Math.round(totalScore), level };
};

/**
 * Groups tests by their error message pattern.
 */
export const analyzeFailurePatterns = (tests: TestBehavior[]): FailurePattern[] => {
    const patterns = new Map<string, { signature: string; allTests: TestBehavior[] }>();

    tests.forEach(test => {
        // Only analyze failed or broken tests with error details
        if (!['failed', 'broken'].includes(test.status) || (!test.statusDetails?.trace && !test.statusDetails?.message)) {
            return;
        }

        const signature = getErrorSignature(test.statusDetails.trace || '', test.statusDetails.message);

        if (!patterns.has(signature)) {
            patterns.set(signature, {
                signature,
                allTests: []
            });
        }

        patterns.get(signature)!.allTests.push(test);
    });

    // Process patterns and deduplicate tests with smart analysis
    const result: FailurePattern[] = Array.from(patterns.values()).map(pattern => {
        const uniqueTestsMap = new Map<string, TestBehavior>();
        const testCounts = new Map<string, number>();

        pattern.allTests.forEach(test => {
            // Count frequency
            testCounts.set(test.name, (testCounts.get(test.name) || 0) + 1);

            // Keep the latest execution for each test name
            if (!uniqueTestsMap.has(test.name) || (test.time?.start || 0) > (uniqueTestsMap.get(test.name)?.time?.start || 0)) {
                uniqueTestsMap.set(test.name, test);
            }
        });

        const uniqueTests = Array.from(uniqueTestsMap.values())
            .map(test => ({
                ...test,
                occurrenceCount: testCounts.get(test.name) || 1
            }))
            .sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));

        // Calculate pattern-level flakiness using all test occurrences
        const aggregatedFlakiness = calculatePatternFlakiness(pattern.allTests, uniqueTests.length);

        // Determine lifecycle
        const { lifecycle, firstSeen, lastSeen } = determineLifecycle(pattern.allTests);

        // Calculate impact
        const { score: impactScore, level: impactLevel } = calculateImpactScore(
            uniqueTests.length,
            pattern.allTests.length,
            aggregatedFlakiness
        );

        // Get root cause suggestion
        const rootCause = suggestRootCause(pattern.signature, uniqueTests);

        // Extract affected environments from tags (if available)
        const environments = new Set<string>();
        pattern.allTests.forEach(test => {
            if (test.tags) {
                // Look for environment-related tags
                test.tags.forEach(tag => {
                    if (tag.toLowerCase().includes('env') || tag.toLowerCase().includes('environment')) {
                        environments.add(tag);
                    }
                });
            }
        });

        return {
            id: Math.random().toString(36).substring(2, 15),
            signature: pattern.signature,
            count: pattern.allTests.length, // Total occurrences
            tests: uniqueTests, // Unique tests only
            commonFeatures: {},
            // Smart analysis enhancements
            lifecycle,
            impactLevel,
            impactScore,
            flakiness: aggregatedFlakiness,
            rootCause,
            firstSeen,
            lastSeen,
            affectedEnvironments: environments.size > 0 ? Array.from(environments) : undefined
        };
    });

    // Sort by impact score (highest first), then by frequency
    return result.sort((a, b) => {
        const scoreDiff = (b.impactScore || 0) - (a.impactScore || 0);
        return scoreDiff !== 0 ? scoreDiff : b.count - a.count;
    });
};
