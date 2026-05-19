
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, Server, Database, ArrowRight, AlertTriangle, XCircle, CheckCircle2, BarChart3, Clock } from 'lucide-react';

const ObservabilityHubInfo = () => (
    <div className="space-y-8">
        <div>
            <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-purple-600 border-purple-200 bg-purple-50">Module Analysis</Badge>
                <Badge variant="outline">Version 2.0</Badge>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                Observability Hub
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                Provides test report analysis and visualization based on Playwright execution history.
                Features 7 sub-pages (Home, Dashboard, Test Explorer, Failures, Flaky Insights, Timeline, History)
                and 7 reusable sub-components. Previously known as AllureHub.
            </p>
        </div>

        {/* Architecture Flow */}
        <Card className="bg-slate-50 dark:bg-slate-900/50">
            <CardHeader>
                <CardTitle>Architecture Overview</CardTitle>
                <CardDescription>Data flow from Playwright reports to visualization</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4">
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <Database className="h-8 w-8 mx-auto mb-2 text-orange-500" />
                        <div className="font-semibold">Playwright Data</div>
                        <div className="text-xs text-slate-500">Raw Test Data</div>
                    </div>
                    <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <Server className="h-8 w-8 mx-auto mb-2 text-purple-500" />
                        <div className="font-semibold">Service Layer</div>
                        <div className="text-xs text-slate-500">Data Transformation</div>
                    </div>
                    <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <BarChart3 className="h-8 w-8 mx-auto mb-2 text-blue-500" />
                        <div className="font-semibold">Frontend</div>
                        <div className="text-xs text-slate-500">Recharts Visualization</div>
                    </div>
                </div>
            </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-blue-100 dark:border-blue-900/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                        <CheckCircle2 className="h-5 w-5" />
                        Key Benefits
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[
                        { title: 'Rich Visualization', desc: 'Interactive charts and graphs for test results' },
                        { title: 'Historical Trends', desc: 'Track test stability and execution time over runs' },
                        { title: 'Detailed Error Reporting', desc: 'Deep dive into failure stacks and clean error messages' },
                        { title: 'Seamless Integration', desc: 'Native support for Playwright JSON reports via pw-history' }
                    ].map((item, i) => (
                        <div key={i} className="flex items-start gap-3">
                            <CheckCircle2 className="h-5 w-5 text-blue-500 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-slate-900 dark:text-white">{item.title}</div>
                                <div className="text-sm text-slate-600 dark:text-slate-400">{item.desc}</div>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>

            <Card className="border-green-100 dark:border-green-900/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-green-600 dark:text-green-400">
                        <CheckCircle2 className="h-5 w-5" />
                        Recent Improvements
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[
                        { title: 'Horizontal Tab Navigation', desc: 'Consistent sub-navigation across all hubs' },
                        { title: 'Filter Persistence', desc: 'Filters saved to localStorage via useFilterPersistence hook' },
                        { title: 'Virtual Scrolling', desc: 'Large test lists rendered with @tanstack/react-virtual' },
                        { title: 'Keyboard Shortcuts', desc: 'Power-user shortcuts via useKeyboardShortcuts hook' }
                    ].map((item, i) => (
                        <div key={i} className="flex items-start gap-3">
                            <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-slate-900 dark:text-white">{item.title}</div>
                                <div className="text-sm text-slate-600 dark:text-slate-400">{item.desc}</div>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>

        <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Missing Observability Features</h2>
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Clock className="h-4 w-4 text-blue-500" />
                            Real-time
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>No WebSocket integration</li>
                            <li>No live dashboard updates</li>
                            <li>No real-time alerts</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Activity className="h-4 w-4 text-purple-500" />
                            Analytics
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>No anomaly detection</li>
                            <li>Limited trend analysis</li>
                            <li>No predictive analytics</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-orange-500" />
                            Alerts
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>No configurable thresholds</li>
                            <li>No notification system</li>
                            <li>No escalation policies</li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    </div>
);

export default ObservabilityHubInfo;
