import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle, Clock, BarChart3, ArrowRight, Minus, Plus, TrendingUp, TrendingDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import { pwHistoryService } from '@/services/pwHistoryService';

// Define types (reusing from Dashboard for consistency, ideally should be in a types file)
interface Report {
    project: string;
    name: string;
    relativePath?: string;
    date: string;
    runIndex: number;
    status: 'passed' | 'failed' | 'warning';
    tests: { total: number; passed: number; failed: number; skipped: number };
    duration: string;
    suites: any[];
}

export const ComparePage = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [report1, setReport1] = useState<Report | null>(null);
    const [report2, setReport2] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // State for test comparison
    const [failedTestsComparison, setFailedTestsComparison] = useState<{
        newFailures: any[];
        fixedTests: any[];
        persistentFailures: any[];
    } | null>(null);
    const [loadingTests, setLoadingTests] = useState(false);

    // Helper to extract tests from suites.json
    const extractTests = (node: any, tests: any[] = []) => {
        if (node.children) {
            node.children.forEach((child: any) => extractTests(child, tests));
        } else if (node.uid) {
            tests.push(node);
        }
        return tests;
    };

    useEffect(() => {
        const fetchReports = async () => {
            try {
                const r1Name = searchParams.get('r1');
                const r2Name = searchParams.get('r2');

                if (!r1Name || !r2Name) {
                    setError('Two reports must be selected for comparison.');
                    setLoading(false);
                    return;
                }

                // In a real app, we might fetch specific reports by ID. 
                // Here we'll fetch all and filter, similar to Dashboard.
                // Use pwHistoryService to get reports
                const reportsList = await pwHistoryService.getReportsList();
                const rawReports = reportsList || [];

                // Map the new API response format to the Report interface
                const reports: Report[] = rawReports.map((r) => {
                    // Calculate status
                    let status: 'passed' | 'failed' | 'warning' = 'warning';
                    const failedCount = (r.summary.failed || 0) + (r.summary.broken || 0);
                    if (failedCount > 0) {
                        status = 'failed';
                    } else if (r.summary.passed > 0) {
                        status = 'passed';
                    }

                    // Format duration
                    const durationMs = r.summary.duration || 0;
                    const hours = Math.floor(durationMs / 3600000);
                    const minutes = Math.floor((durationMs % 3600000) / 60000);
                    const seconds = Math.floor((durationMs % 60000) / 1000);
                    let durationStr = `${seconds}s`;
                    if (hours > 0) {
                        durationStr = `${hours}hr ${minutes}min`;
                    } else if (minutes > 0) {
                        durationStr = `${minutes}min ${seconds}s`;
                    }

                    return {
                        project: r.projectName,
                        name: r.folderName,
                        relativePath: r.relativePath,
                        date: r.date,
                        runIndex: r.runIndex,
                        status: status,
                        tests: {
                            total: r.summary.total || 0,
                            passed: r.summary.passed || 0,
                            failed: failedCount,
                            skipped: r.summary.skipped || 0
                        },
                        duration: durationStr,
                        suites: r.suites || []
                    };
                });

                const r1 = reports.find(r => (r.relativePath || r.name) === r1Name || r.name === r1Name);
                const r2 = reports.find(r => (r.relativePath || r.name) === r2Name || r.name === r2Name);

                if (!r1 || !r2) {
                    setError('One or both selected reports could not be found.');
                } else {
                    // Sort so older report is left (Report A) and newer is right (Report B)
                    // Assuming name contains date or we parse date
                    const date1 = new Date(r1.date).getTime();
                    const date2 = new Date(r2.date).getTime();

                    if (date1 > date2) {
                        setReport1(r2);
                        setReport2(r1);
                    } else {
                        setReport1(r1);
                        setReport2(r2);
                    }
                }
            } catch (err) {
                setError('Failed to load reports for comparison.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchReports();
    }, [searchParams]);

    useEffect(() => {
        if (!report1 || !report2) return;

        const compareTests = async () => {
            setLoadingTests(true);
            try {
                // Use suites directly from the report object
                const suites1 = report1.suites;
                const suites2 = report2.suites;

                if (suites1 && suites2) {
                    // Handle array of suites (API returns array of suites)
                    // extractTests expects a node, so we iterate if it's an array
                    let tests1: any[] = [];
                    if (Array.isArray(suites1)) {
                        suites1.forEach(suite => extractTests(suite, tests1));
                    } else {
                        extractTests(suites1, tests1);
                    }

                    let tests2: any[] = [];
                    if (Array.isArray(suites2)) {
                        suites2.forEach(suite => extractTests(suite, tests2));
                    } else {
                        extractTests(suites2, tests2);
                    }

                    // Create maps for easier lookup by name
                    const map1 = new Map(tests1.map((t: any) => [t.name, t]));
                    const map2 = new Map(tests2.map((t: any) => [t.name, t]));

                    const newFailures: any[] = [];
                    const fixedTests: any[] = [];
                    const persistentFailures: any[] = [];

                    // Check for new failures and persistent failures
                    tests2.forEach((t2: any) => {
                        if (t2.status === 'failed' || t2.status === 'broken') {
                            const t1 = map1.get(t2.name);
                            if (!t1 || (t1.status !== 'failed' && t1.status !== 'broken')) {
                                newFailures.push(t2);
                            } else {
                                persistentFailures.push({ prev: t1, curr: t2 });
                            }
                        }
                    });

                    // Check for fixed tests
                    tests1.forEach((t1: any) => {
                        if (t1.status === 'failed' || t1.status === 'broken') {
                            const t2 = map2.get(t1.name);
                            if (t2 && (t2.status === 'passed')) {
                                fixedTests.push(t2);
                            }
                        }
                    });

                    setFailedTestsComparison({
                        newFailures,
                        fixedTests,
                        persistentFailures
                    });
                }
            } catch (err) {
                console.error("Failed to compare tests", err);
            } finally {
                setLoadingTests(false);
            }
        };

        compareTests();
    }, [report1, report2]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-600 dark:text-slate-400">Loading comparison...</p>
                </div>
            </div>
        );
    }

    if (error || !report1 || !report2) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                <Card className="max-w-md w-full">
                    <CardHeader>
                        <CardTitle className="text-red-500 flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5" />
                            Error
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p>{error || 'Unknown error occurred'}</p>
                        <Button onClick={() => navigate('/Hub')} className="w-full">
                            Return to Reports Hub
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Calculate differences
    const diffTests = report2.tests.total - report1.tests.total;
    const diffPassed = report2.tests.passed - report1.tests.passed;
    const diffFailed = report2.tests.failed - report1.tests.failed;
    const diffSkipped = report2.tests.skipped - report1.tests.skipped;

    // Helper to parse duration string "XXm YYs" to seconds
    const parseDuration = (dur: string) => {
        const parts = dur.match(/(\d+)m\s*(\d+)s/);
        if (parts) return parseInt(parts[1]) * 60 + parseInt(parts[2]);
        const partsSec = dur.match(/(\d+)s/);
        if (partsSec) return parseInt(partsSec[1]);
        return 0;
    };

    const dur1 = parseDuration(report1.duration);
    const dur2 = parseDuration(report2.duration);
    const diffDur = dur2 - dur1;
    const diffDurStr = `${Math.floor(Math.abs(diffDur) / 60)}m ${Math.abs(diffDur) % 60}s`;

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'passed': return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30';
            case 'failed': return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30';
            default: return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30';
        }
    };

    const renderDiffBadge = (val: number, inverse = false) => {
        if (val === 0) return <Badge variant="outline" className="text-slate-500">-</Badge>;

        const isPositiveGood = !inverse;
        const isGood = (val > 0 && isPositiveGood) || (val < 0 && !isPositiveGood);

        return (
            <Badge className={`${isGood ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'} border-0`}>
                {val > 0 ? '+' : ''}{val}
            </Badge>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20">
            <ScrollingNavigation />

            <div className="container mx-auto px-4 py-8 pt-24 max-w-7xl">
                <div className="mb-8 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => navigate('/Hub')}>
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Report Comparison</h1>
                            <p className="text-slate-500 dark:text-slate-400">Comparing execution results side-by-side</p>
                        </div>
                    </div>
                </div>

                {/* Header Comparison Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {/* Report A */}
                    <GlowingCard glowColor="blue" className="relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                        <CardHeader className="pb-2">
                            <Badge variant="outline" className="w-fit mb-2">Base Report</Badge>
                            <CardTitle className="text-lg truncate" title={report1.name}>{report1.name}</CardTitle>
                            <p className="text-sm text-slate-500">{report1.date}</p>
                        </CardHeader>
                        <CardContent>
                            <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(report1.status)}`}>
                                {report1.status === 'passed' ? <CheckCircle className="w-4 h-4 mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
                                {report1.status.toUpperCase()}
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Duration</p>
                                    <p className="font-mono font-medium">{report1.duration}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Total Tests</p>
                                    <p className="font-mono font-medium">{report1.tests.total}</p>
                                </div>
                            </div>
                        </CardContent>
                    </GlowingCard>

                    {/* Diff Center */}
                    <div className="flex flex-col items-center justify-center space-y-4 py-4">
                        <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-full">
                            <ArrowRight className="h-6 w-6 text-slate-400" />
                        </div>
                        <div className="text-center">
                            <p className="text-sm font-medium text-slate-500">Comparison Delta</p>
                            <div className="flex items-center justify-center gap-2 mt-2">
                                {diffFailed < 0 ? (
                                    <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                        <TrendingDown className="h-3 w-3 mr-1" /> {Math.abs(diffFailed)} Fewer Failures
                                    </Badge>
                                ) : diffFailed > 0 ? (
                                    <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                                        <TrendingUp className="h-3 w-3 mr-1" /> {diffFailed} More Failures
                                    </Badge>
                                ) : (
                                    <Badge variant="outline" className="text-slate-500">No Change in Failures</Badge>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Report B */}
                    <GlowingCard glowColor="purple" className="relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-1 h-full bg-purple-500"></div>
                        <CardHeader className="pb-2">
                            <Badge variant="outline" className="w-fit mb-2">Comparison Report</Badge>
                            <CardTitle className="text-lg truncate" title={report2.name}>{report2.name}</CardTitle>
                            <p className="text-sm text-slate-500">{report2.date}</p>
                        </CardHeader>
                        <CardContent>
                            <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(report2.status)}`}>
                                {report2.status === 'passed' ? <CheckCircle className="w-4 h-4 mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
                                {report2.status.toUpperCase()}
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Duration</p>
                                    <p className="font-mono font-medium">{report2.duration}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Total Tests</p>
                                    <p className="font-mono font-medium">{report2.tests.total}</p>
                                </div>
                            </div>
                        </CardContent>
                    </GlowingCard>
                </div>

                {/* Detailed Metrics Table */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5" />
                            Detailed Metrics
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="relative overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900">
                                    <tr>
                                        <th className="px-6 py-3">Metric</th>
                                        <th className="px-6 py-3">{report1.name}</th>
                                        <th className="px-6 py-3">{report2.name}</th>
                                        <th className="px-6 py-3">Difference</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr className="bg-white dark:bg-slate-950 border-b dark:border-slate-800">
                                        <td className="px-6 py-4 font-medium">Total Tests</td>
                                        <td className="px-6 py-4">{report1.tests.total}</td>
                                        <td className="px-6 py-4">{report2.tests.total}</td>
                                        <td className="px-6 py-4">{renderDiffBadge(diffTests)}</td>
                                    </tr>
                                    <tr className="bg-white dark:bg-slate-950 border-b dark:border-slate-800">
                                        <td className="px-6 py-4 font-medium text-green-600 dark:text-green-400">Passed</td>
                                        <td className="px-6 py-4">{report1.tests.passed}</td>
                                        <td className="px-6 py-4">{report2.tests.passed}</td>
                                        <td className="px-6 py-4">{renderDiffBadge(diffPassed)}</td>
                                    </tr>
                                    <tr className="bg-white dark:bg-slate-950 border-b dark:border-slate-800">
                                        <td className="px-6 py-4 font-medium text-red-600 dark:text-red-400">Failed</td>
                                        <td className="px-6 py-4">{report1.tests.failed}</td>
                                        <td className="px-6 py-4">{report2.tests.failed}</td>
                                        <td className="px-6 py-4">{renderDiffBadge(diffFailed, true)}</td>
                                    </tr>
                                    <tr className="bg-white dark:bg-slate-950 border-b dark:border-slate-800">
                                        <td className="px-6 py-4 font-medium text-yellow-600 dark:text-yellow-400">Skipped</td>
                                        <td className="px-6 py-4">{report1.tests.skipped}</td>
                                        <td className="px-6 py-4">{report2.tests.skipped}</td>
                                        <td className="px-6 py-4">{renderDiffBadge(diffSkipped, true)}</td>
                                    </tr>
                                    <tr className="bg-white dark:bg-slate-950">
                                        <td className="px-6 py-4 font-medium flex items-center gap-2">
                                            <Clock className="h-4 w-4" /> Duration
                                        </td>
                                        <td className="px-6 py-4">{report1.duration}</td>
                                        <td className="px-6 py-4">{report2.duration}</td>
                                        <td className="px-6 py-4">
                                            {diffDur !== 0 ? (
                                                <Badge variant={diffDur > 0 ? "destructive" : "default"} className={diffDur < 0 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200" : ""}>
                                                    {diffDur > 0 ? '+' : '-'}{diffDurStr}
                                                </Badge>
                                            ) : <span className="text-slate-500">-</span>}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                {/* Failed Tests Analysis */}
                {loadingTests ? (
                    <div className="flex justify-center py-8">
                        <div className="flex items-center gap-2 text-slate-500">
                            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            Analyzing test failures...
                        </div>
                    </div>
                ) : failedTestsComparison && (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <AlertTriangle className="h-6 w-6 text-red-500" />
                            Failed Tests Analysis
                        </h2>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* New Failures */}
                            <Card className="border-red-200 dark:border-red-900/50">
                                <CardHeader className="bg-red-50 dark:bg-red-900/20 pb-3">
                                    <CardTitle className="text-red-700 dark:text-red-400 text-lg flex items-center justify-between">
                                        New Failures
                                        <Badge variant="destructive" className="ml-2">{failedTestsComparison.newFailures.length}</Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 max-h-96 overflow-y-auto">
                                    {failedTestsComparison.newFailures.length > 0 ? (
                                        <div className="space-y-3">
                                            {failedTestsComparison.newFailures.map((test, i) => (
                                                <div key={i} className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-red-100 dark:border-red-900/30 text-sm">
                                                    <div className="font-medium text-slate-900 dark:text-slate-100 mb-1 break-words">{test.name}</div>
                                                    <div className="text-xs text-red-500">Failed in {report2.name}</div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 text-slate-500 text-sm">
                                            <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                                            No new failures introduced!
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Fixed Tests */}
                            <Card className="border-green-200 dark:border-green-900/50">
                                <CardHeader className="bg-green-50 dark:bg-green-900/20 pb-3">
                                    <CardTitle className="text-green-700 dark:text-green-400 text-lg flex items-center justify-between">
                                        Fixed Tests
                                        <Badge className="ml-2 bg-green-600 hover:bg-green-700">{failedTestsComparison.fixedTests.length}</Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 max-h-96 overflow-y-auto">
                                    {failedTestsComparison.fixedTests.length > 0 ? (
                                        <div className="space-y-3">
                                            {failedTestsComparison.fixedTests.map((test, i) => (
                                                <div key={i} className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-green-100 dark:border-green-900/30 text-sm">
                                                    <div className="font-medium text-slate-900 dark:text-slate-100 mb-1 break-words">{test.name}</div>
                                                    <div className="text-xs text-green-600">Passed in {report2.name}</div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 text-slate-500 text-sm">
                                            No tests were fixed in this run.
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Persistent Failures */}
                            <Card className="border-orange-200 dark:border-orange-900/50">
                                <CardHeader className="bg-orange-50 dark:bg-orange-900/20 pb-3">
                                    <CardTitle className="text-orange-700 dark:text-orange-400 text-lg flex items-center justify-between">
                                        Persistent Failures
                                        <Badge variant="outline" className="ml-2 border-orange-500 text-orange-600">{failedTestsComparison.persistentFailures.length}</Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 max-h-96 overflow-y-auto">
                                    {failedTestsComparison.persistentFailures.length > 0 ? (
                                        <div className="space-y-3">
                                            {failedTestsComparison.persistentFailures.map((item, i) => (
                                                <div key={i} className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-orange-100 dark:border-orange-900/30 text-sm">
                                                    <div className="font-medium text-slate-900 dark:text-slate-100 mb-1 break-words">{item.curr.name}</div>
                                                    <div className="text-xs text-orange-500">Failed in both reports</div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 text-slate-500 text-sm">
                                            No persistent failures.
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
};

export default ComparePage;
