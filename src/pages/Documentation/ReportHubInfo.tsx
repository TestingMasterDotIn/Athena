
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Globe, Server, Database, ArrowRight, AlertTriangle, CheckCircle2, Code, Layers, Cpu, Layout } from 'lucide-react';

const ReportHubInfo = () => (
    <div className="space-y-8">
        <div>
            <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">Documentation</Badge>
                <Badge variant="outline">v2.0</Badge>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                ReportHub
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                The central hub for test report visualization and analysis within the Playwright Clarity Platform.
                It provides real-time insights into test execution results through a modern, responsive dashboard.
            </p>
        </div>

        {/* Architecture Section */}
        <section className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">System Architecture</h2>
            <Card className="bg-slate-50 dark:bg-slate-900/50">
                <CardHeader>
                    <CardTitle className="text-base font-medium">Data Flow</CardTitle>
                    <CardDescription>How test reports are processed and displayed</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4">
                        <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                            <Database className="h-8 w-8 mx-auto mb-2 text-orange-500" />
                            <div className="font-semibold">File System</div>
                            <div className="text-xs text-slate-500">Azure App Service Disk</div>
                        </div>
                        <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                        <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                            <Server className="h-8 w-8 mx-auto mb-2 text-purple-500" />
                            <div className="font-semibold">API Layer</div>
                            <div className="text-xs text-slate-500">Express /api/pw-history</div>
                        </div>
                        <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                        <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                            <Globe className="h-8 w-8 mx-auto mb-2 text-blue-500" />
                            <div className="font-semibold">Dashboard</div>
                            <div className="text-xs text-slate-500">React Visualization</div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </section>

        {/* Features Section */}
        <section className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Core Capabilities</h2>
            <div className="grid md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Layout className="h-5 w-5 text-blue-500" />
                            Visualization
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                        <p>• <strong>Real-time Scanning:</strong> Instant updates via the new pw-history service.</p>
                        <p>• <strong>Responsive Design:</strong> Glassmorphism UI built with Tailwind CSS.</p>
                        <p>• <strong>Advanced Filtering:</strong> Filter by date ranges, project names, and status.</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Code className="h-5 w-5 text-purple-500" />
                            Technical Stack
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                        <p>• <strong>Frontend:</strong> React 18.3, TypeScript, Radix UI</p>
                        <p>• <strong>Backend:</strong> Node.js, Express 5</p>
                        <p>• <strong>Charting:</strong> Recharts</p>
                        <p>• <strong>State Management:</strong> React Hooks + Context API</p>
                    </CardContent>
                </Card>
            </div>
        </section>

        {/* Limitations / Constraints */}
        <section className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">System Constraints</h2>
            <Card className="border-orange-100 dark:border-orange-900/50">
                <CardContent className="pt-6">
                    <ul className="space-y-3">
                        {[
                            { title: 'Data Persistence', desc: 'Currently relies on direct file system access. Database migration is planned.' },
                            // { title: 'Pagination', desc: 'Large datasets are currently loaded in full. Pagination implementation is in progress.' },
                            { title: 'State Management', desc: 'Monolithic state logic is being refactored into modular hooks.' }
                        ].map((item, i) => (
                            <li key={i} className="flex items-start gap-3 text-sm">
                                <AlertTriangle className="h-5 w-5 text-orange-500 flex-shrink-0" />
                                <div>
                                    <span className="font-semibold text-slate-900 dark:text-white">{item.title}:</span>
                                    <span className="text-slate-600 dark:text-slate-400 ml-1">{item.desc}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>
        </section>

        {/* Roadmap / Future */}
        <section className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Development Roadmap</h2>
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium uppercase tracking-wider text-slate-500">Short Term</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 list-disc list-inside text-slate-600 dark:text-slate-400">
                            <li>Component Refactoring</li>
                            <li>Performance Optimization</li>
                            <li>Loading States</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium uppercase tracking-wider text-slate-500">Mid Term</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 list-disc list-inside text-slate-600 dark:text-slate-400">
                            <li>TanStack React Query Migration</li>
                            <li>Redis Caching Layer</li>
                            <li>Virtual Scrolling for Large Datasets</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium uppercase tracking-wider text-slate-500">Long Term</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 list-disc list-inside text-slate-600 dark:text-slate-400">
                            {/* <li>User Authentication</li> */}
                            {/* <li>ML-based Analysis</li> */}
                            <li>Third-party Integrations</li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </section>
    </div>
);

export default ReportHubInfo;
