import { PlaywrightReport, PWR_Suite, PWR_Spec, PWR_TestResult } from '@/types/playwright';
import { TestBehavior } from '@/types/behaviors';
import { stripAnsi } from '@/lib/utils';

export const parsePlaywrightData = (data: PlaywrightReport): TestBehavior[] => {
    const tests: TestBehavior[] = [];

    const traverseSuites = (suites: PWR_Suite[], parentTitle = '') => {
        suites.forEach(suite => {
            const fullTitle = parentTitle ? `${parentTitle} > ${suite.title}` : suite.title;

            if (suite.specs) {
                suite.specs.forEach((spec: PWR_Spec) => {
                    spec.tests.forEach((test, index) => {
                        // Handle retries: Playwright provides an array of results for each attempt
                        const results = test.results;
                        if (!results || results.length === 0) return;

                        // The last result is typically the final outcome
                        const result = results[results.length - 1];
                        const mappedStatus = mapStatus(result.status);

                        const behavior: TestBehavior = {
                            uid: spec.id + '-' + index,
                            testId: (test as any).id || spec.id, // Extract the exact test.id from JSON for deep linking
                            name: spec.title,
                            fullName: `${fullTitle} > ${spec.title}`,
                            status: mappedStatus,
                            duration: result.duration,
                            time: {
                                start: new Date(result.startTime).getTime(),
                                stop: new Date(result.startTime).getTime() + result.duration,
                                duration: result.duration
                            },
                            statusDetails: {
                                message: stripAnsi(result.error?.message || ''),
                                trace: stripAnsi(result.error?.stack || ''),
                                codeframe: stripAnsi(result.errors?.[0]?.codeframe || ''),
                                steps: result.steps?.map((s: any) => ({
                                    title: s.title,
                                    snippet: s.snippet,
                                    duration: s.duration,
                                    error: s.error
                                })) || []
                            },
                            suiteName: parentTitle || suite.title,
                            tags: spec.tags || [],
                            threadId: `worker-${result.workerIndex}`,
                            parameters: [
                                { name: 'Project', value: test.projectName },
                                { name: 'Browser', value: test.projectName }
                            ],
                            // Retry information
                            retryCount: Math.max(0, results.length - 1),
                            retryAttempts: results.map(r => ({
                                status: mapStatus(r.status),
                                time: {
                                    start: new Date(r.startTime).getTime(),
                                    stop: new Date(r.startTime).getTime() + (r.duration || 0),
                                    duration: r.duration || 0
                                },
                                attachments: r.attachments || []
                            })),
                            flaky: test.status === 'flaky', // Playwright often marks the test itself as flaky if it passed on retry
                            attachments: result.attachments || [],
                            annotations: test.annotations || [],
                            location: {
                                file: data.config && data.config.rootDir && spec.file.startsWith(data.config.rootDir)
                                    ? spec.file.replace(data.config.rootDir, '').replace(/^[/\\]+/, '')
                                    : spec.file,
                                line: spec.line,
                                column: spec.column
                            }
                        };

                        tests.push(behavior);
                    });
                });
            }

            if (suite.suites) {
                traverseSuites(suite.suites, fullTitle);
            }
        });
    };

    if (data.suites) {
        traverseSuites(data.suites);
    }

    return tests;
};

const mapStatus = (status: string): 'passed' | 'failed' | 'broken' | 'skipped' => {
    switch (status) {
        case 'passed': return 'passed';
        case 'failed': return 'failed';
        case 'timedOut': return 'broken';
        case 'skipped': return 'skipped';
        case 'interrupted': return 'broken';
        default: return 'broken';
    }
};
