import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FlaskConical, Server, FolderKanban, ArrowRight, Bug, FileText, Play, PackageOpen, BarChart3, Settings } from 'lucide-react';

const QTestHubInfo = () => (
    <div className="space-y-8">
        <div>
            <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-violet-600 border-violet-200 bg-violet-50">Documentation</Badge>
                <Badge variant="outline">v1.1</Badge>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                QTest Hub
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                Centralized view for QTest Manager test management data with 8 feature areas.
                Browse projects, test cases, execution results, releases, requirements, defects, analytics, and connection settings.
            </p>
        </div>

        {/* Architecture Flow */}
        <Card className="bg-slate-50 dark:bg-slate-900/50">
            <CardHeader>
                <CardTitle>Architecture Overview</CardTitle>
                <CardDescription>API proxy and data flow</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4">
                    <div className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-lg border">
                        <FlaskConical className="w-5 h-5 text-violet-500" />
                        <span className="font-medium text-sm">QTest API</span>
                    </div>
                    <ArrowRight className="w-5 h-5 text-gray-400 rotate-90 md:rotate-0" />
                    <div className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-lg border">
                        <Server className="w-5 h-5 text-blue-500" />
                        <span className="font-medium text-sm">Server Proxy</span>
                    </div>
                    <ArrowRight className="w-5 h-5 text-gray-400 rotate-90 md:rotate-0" />
                    <div className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-lg border">
                        <FolderKanban className="w-5 h-5 text-emerald-500" />
                        <span className="font-medium text-sm">QTest Hub UI</span>
                    </div>
                </div>
            </CardContent>
        </Card>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <FolderKanban className="w-5 h-5 text-violet-500" /> Projects
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Browse and select QTest projects. The active project determines which test cases, cycles, and defects are displayed.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <FlaskConical className="w-5 h-5 text-violet-500" /> Test Cases
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Module tree navigation with paginated test case tables. Drill into individual test cases to view steps, preconditions, and metadata.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Play className="w-5 h-5 text-violet-500" /> Executions
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Three-level drill-down: Test Cycles → Test Suites → Test Runs. View execution logs with step-level pass/fail status.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <PackageOpen className="w-5 h-5 text-indigo-500" /> Releases
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    View release milestones with date ranges and linked test cycles for release-level tracking.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <FileText className="w-5 h-5 text-indigo-500" /> Requirements
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Hierarchical requirement browsing with traceability links to test cases for coverage analysis.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Bug className="w-5 h-5 text-red-500" /> Defects
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Track defects with severity and priority badges, linked test runs, and full detail drill-down.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <BarChart3 className="w-5 h-5 text-emerald-500" /> Analytics
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    Test case analytics dashboard with execution trends, pass/fail distribution, and module-level coverage metrics.
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Settings className="w-5 h-5 text-slate-500" /> Settings
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600 dark:text-slate-400">
                    QTest connection configuration — host URL, bearer token management, and connection testing.
                </CardContent>
            </Card>
        </div>

        {/* API Reference */}
        <Card>
            <CardHeader>
                <CardTitle>QTest API Reference</CardTitle>
                <CardDescription>Endpoints consumed by the QTest Hub</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-2 text-sm font-mono">
                    {[
                        'GET /api/v3/projects',
                        'GET /api/v3/projects/{id}/modules',
                        'GET /api/v3/projects/{id}/test-cases',
                        'GET /api/v3/projects/{id}/test-cycles',
                        'GET /api/v3/projects/{id}/test-suites',
                        'GET /api/v3/projects/{id}/test-runs',
                        'GET /api/v3/projects/{id}/test-runs/{id}/test-logs',
                        'GET /api/v3/projects/{id}/releases',
                        'GET /api/v3/projects/{id}/requirements',
                        'GET /api/v3/projects/{id}/defects/last-change',
                        'POST /api/v3/projects/{id}/search',
                    ].map((endpoint, i) => (
                        <div key={i} className="flex items-center gap-2 p-2 rounded bg-slate-50 dark:bg-slate-800/50">
                            <Badge variant="outline" className="text-xs">{endpoint.split(' ')[0]}</Badge>
                            <span className="text-slate-600 dark:text-slate-400">{endpoint.split(' ')[1]}</span>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>

        {/* Configuration */}
        <Card>
            <CardHeader>
                <CardTitle>Configuration</CardTitle>
                <CardDescription>Settings required for QTest connection</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
                <p><strong>QTest Host:</strong> The hostname of your QTest instance (e.g., <code>apttus.qtestnet.com</code>).</p>
                <p><strong>Bearer Token:</strong> A permanent bearer token obtained from QTest → Project → Resources page. Stored in <code>localStorage</code>.</p>
                <p><strong>Server Proxy:</strong> All API calls are proxied through the Express server at <code>/api/qtest/*</code> to avoid CORS restrictions.</p>
            </CardContent>
        </Card>
    </div>
);

export default QTestHubInfo;
