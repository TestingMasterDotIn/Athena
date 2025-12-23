
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Layers, Zap, CheckCircle2 } from 'lucide-react';

const ExecutiveSummary = () => (
    <div className="space-y-8">
        <div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                Executive Summary
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                Athena Testing Platform is a comprehensive React-based web application for test management,
                report visualization, and AI-powered test automation.
            </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
            <Card className="bg-gradient-to-br from-purple-50 to-white dark:from-purple-900/20 dark:to-slate-900 border-purple-100 dark:border-purple-900/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Layers className="h-5 w-5 text-purple-600" />
                        Platform Architecture
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-400">Frontend</span>
                            <span className="font-medium">React 18.3 + TypeScript + Vite</span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-400">UI Framework</span>
                            <span className="font-medium">Radix UI + Tailwind CSS</span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-400">Backend</span>
                            <span className="font-medium">Node.js + Express</span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-400">AI Integration</span>
                            <span className="font-medium">OpenAI, Gemini, Anthropic</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Zap className="h-5 w-5 text-yellow-500" />
                        Hub Ecosystem
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <ul className="space-y-3">
                        {[
                            { name: 'ReportHub', desc: 'Test report visualization' },
                            { name: 'Observability Hub', desc: 'Metrics and insights' },
                            { name: 'AI Hub', desc: 'Chat-based assistance' },
                            { name: 'TestCase Hub', desc: 'AI test generation' },
                            { name: 'Agent Hub', desc: 'Distributed execution' },
                            { name: 'CICD Hub', desc: 'Pipeline monitoring' }
                        ].map((hub, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm">
                                <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
                                <div>
                                    <span className="font-semibold text-slate-900 dark:text-white">{hub.name}:</span>
                                    <span className="text-slate-600 dark:text-slate-400 ml-1">{hub.desc}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>
        </div>

        <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Market Readiness Gap Analysis</h2>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 uppercase text-xs">
                        <tr>
                            <th className="px-6 py-3">Feature Category</th>
                            <th className="px-6 py-3">Athena Current State</th>
                            <th className="px-6 py-3">Market Standard</th>
                            <th className="px-6 py-3">Gap</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
                        {[
                            { cat: 'Data Persistence', curr: 'File/localStorage', std: 'Database with backup', gap: 'Critical', color: 'text-red-600' },
                            { cat: 'User Management', curr: 'None', std: 'SSO, RBAC, Teams', gap: 'Critical', color: 'text-red-600' },
                            { cat: 'Scalability', curr: 'Single instance', std: 'Cloud, distributed', gap: 'Critical', color: 'text-red-600' },
                            { cat: 'API Maturity', curr: 'Basic REST', std: 'Full REST/GraphQL', gap: 'High', color: 'text-orange-600' },
                            { cat: 'Analytics', curr: 'Basic metrics', std: 'ML-powered insights', gap: 'Medium', color: 'text-yellow-600' },
                        ].map((row, i) => (
                            <tr key={i}>
                                <td className="px-6 py-4 font-medium">{row.cat}</td>
                                <td className="px-6 py-4 text-slate-600 dark:text-slate-400">{row.curr}</td>
                                <td className="px-6 py-4 text-slate-600 dark:text-slate-400">{row.std}</td>
                                <td className={`px-6 py-4 font-bold ${row.color}`}>{row.gap}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
);

export default ExecutiveSummary;
