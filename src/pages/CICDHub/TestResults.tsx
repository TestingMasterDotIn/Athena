import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, XCircle, AlertCircle, Clock, Search, Filter } from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { TestRun, Repository, WorkflowRun } from '@/services/cicd/providers/base';

const TestResults = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [repositories, setRepositories] = useState<Repository[]>([]);
    const [selectedRepo, setSelectedRepo] = useState<string>('');
    const [runs, setRuns] = useState<WorkflowRun[]>([]);
    const [selectedRun, setSelectedRun] = useState<string>('');
    const [testRuns, setTestRuns] = useState<TestRun[]>([]);

    const loadRepositories = useCallback(async () => {
        try {
            const repos = await cicdService.getRepositories();
            setRepositories(repos);
            if (repos.length > 0) {
                setSelectedRepo(repos[0].full_name);
            }
        } catch (err) {
            console.error('Failed to load repositories:', err);
            setError('Failed to load repositories');
        }
    }, []);

    const loadRuns = useCallback(async () => {
        if (!selectedRepo) return;
        try {
            setLoading(true);
            const workflowRuns = await cicdService.getWorkflowRuns(selectedRepo);
            setRuns(workflowRuns);
            if (workflowRuns.length > 0) {
                setSelectedRun(workflowRuns[0].id.toString());
            } else {
                setTestRuns([]);
                setLoading(false);
            }
        } catch (err) {
            console.error('Failed to load workflow runs:', err);
            setError('Failed to load workflow runs');
            setLoading(false);
        }
    }, [selectedRepo]);

    const loadTestResults = useCallback(async () => {
        if (!selectedRepo || !selectedRun) return;
        try {
            setLoading(true);
            const results = await cicdService.getTestRuns(selectedRepo, selectedRun);
            setTestRuns(results);
        } catch (err) {
            console.error('Failed to load test results:', err);
            setError('Failed to load test results');
        } finally {
            setLoading(false);
        }
    }, [selectedRepo, selectedRun]);

    useEffect(() => {
        loadRepositories();
    }, [loadRepositories]);

    useEffect(() => {
        loadRuns();
    }, [loadRuns]);

    useEffect(() => {
        loadTestResults();
    }, [loadTestResults]);

    const getStatusIcon = (status: string) => {
        switch (status.toLowerCase()) {
            case 'passed':
            case 'success':
                return <CheckCircle2 className="h-5 w-5 text-green-500" />;
            case 'failed':
            case 'failure':
                return <XCircle className="h-5 w-5 text-red-500" />;
            case 'skipped':
                return <AlertCircle className="h-5 w-5 text-yellow-500" />;
            default:
                return <Clock className="h-5 w-5 text-gray-500" />;
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Test Results</h2>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        View detailed test execution results and failures
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <select
                        value={selectedRepo}
                        onChange={(e) => setSelectedRepo(e.target.value)}
                        className="px-3 py-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-lg text-sm"
                    >
                        {repositories.map((repo) => (
                            <option key={repo.full_name} value={repo.full_name}>{repo.full_name}</option>
                        ))}
                    </select>

                    <select
                        value={selectedRun}
                        onChange={(e) => setSelectedRun(e.target.value)}
                        className="px-3 py-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-lg text-sm max-w-[200px]"
                    >
                        {runs.map((run) => (
                            <option key={run.id} value={run.id}>
                                #{run.id} - {run.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 gap-4">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
                            <CardContent className="p-6">
                                <div className="animate-pulse flex space-x-4">
                                    <div className="rounded-full bg-gray-200 dark:bg-gray-700 h-10 w-10"></div>
                                    <div className="flex-1 space-y-4 py-1">
                                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                                        <div className="space-y-2">
                                            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                                            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : error ? (
                <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
                    <CardContent className="p-12 text-center">
                        <XCircle className="h-16 w-16 mx-auto mb-4 text-red-400" />
                        <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                            Failed to Load Results
                        </h3>
                        <p className="text-gray-600 dark:text-gray-400">
                            {error}
                        </p>
                    </CardContent>
                </Card>
            ) : testRuns.length === 0 ? (
                <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
                    <CardContent className="p-12 text-center">
                        <CheckCircle2 className="h-16 w-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                        <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                            No Test Results Found
                        </h3>
                        <p className="text-gray-600 dark:text-gray-400">
                            No test runs were found for this workflow execution.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {testRuns.map((run) => (
                        <Card key={run.id} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 hover:shadow-lg transition-all duration-200">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <div className="flex items-center gap-3">
                                    {getStatusIcon(run.result)}
                                    <div>
                                        <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                                            {run.name}
                                        </CardTitle>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                            Duration: {Math.round(run.duration / 1000)}s
                                        </p>
                                    </div>
                                </div>
                                <a
                                    href={run.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm text-blue-500 hover:text-blue-600 hover:underline"
                                >
                                    View Details
                                </a>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-2">
                                    <div className="bg-gray-50 dark:bg-slate-800/50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-medium">Total Tests</p>
                                        <p className="text-xl font-bold text-gray-900 dark:text-white">{run.totalTests}</p>
                                    </div>
                                    <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                                        <p className="text-xs text-green-600 dark:text-green-400 uppercase font-medium">Passed</p>
                                        <p className="text-xl font-bold text-green-700 dark:text-green-400">{run.passedTests}</p>
                                    </div>
                                    <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">
                                        <p className="text-xs text-red-600 dark:text-red-400 uppercase font-medium">Failed</p>
                                        <p className="text-xl font-bold text-red-700 dark:text-red-400">{run.failedTests}</p>
                                    </div>
                                    <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg">
                                        <p className="text-xs text-yellow-600 dark:text-yellow-400 uppercase font-medium">Skipped</p>
                                        <p className="text-xl font-bold text-yellow-700 dark:text-yellow-400">{run.skippedTests}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TestResults;
