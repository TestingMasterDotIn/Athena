
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Cpu, MessageSquare, Zap, ArrowRight, Shield, CheckCircle2,
    Bot, Brain, Activity, Server, Globe, Layers, RefreshCw, Database
} from 'lucide-react';

const AIHubInfo = () => (
    <div className="space-y-8">
        <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">Module Analysis</Badge>
                <Badge variant="outline">Version 2.0</Badge>
                <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-950 dark:border-emerald-800">Production</Badge>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                AI Hub
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                Production-ready AI-powered test analysis hub backed by GitHub Copilot integration.
                Features 7 sub-pages: Dashboard, Chat, Agents, Insights, History, Usage, and Settings.
                See the <strong>Copilot SDK Integration</strong> guide for the full technical deep-dive.
            </p>
        </div>

        {/* Architecture Flow */}
        <Card className="bg-slate-50 dark:bg-slate-900/50">
            <CardHeader>
                <CardTitle>Architecture Overview</CardTitle>
                <CardDescription>Server-side proxy pattern — the browser never sees the GitHub token</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col lg:flex-row items-center justify-between gap-4 p-4">
                    {[
                        { icon: Globe, label: 'AI Hub UI', sub: '7 Pages', color: 'text-blue-500' },
                        { icon: Layers, label: 'AIHubService', sub: 'Singleton Orchestrator', color: 'text-violet-500' },
                        { icon: Cpu, label: 'CopilotProvider', sub: 'Retry + Stream', color: 'text-fuchsia-500' },
                        { icon: Server, label: 'Express Proxy', sub: 'server.js :3000', color: 'text-amber-500' },
                        { icon: Database, label: 'GitHub Models API', sub: 'models.inference.ai.azure.com', color: 'text-emerald-500' },
                    ].map((step, i, arr) => (
                        <React.Fragment key={i}>
                            <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center min-w-[120px]">
                                <step.icon className={`h-8 w-8 mx-auto mb-2 ${step.color}`} />
                                <div className="font-semibold text-sm">{step.label}</div>
                                <div className="text-xs text-slate-500">{step.sub}</div>
                            </div>
                            {i < arr.length - 1 && <ArrowRight className="h-5 w-5 text-slate-400 rotate-90 lg:rotate-0 flex-shrink-0" />}
                        </React.Fragment>
                    ))}
                </div>
            </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-blue-100 dark:border-blue-900/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                        <Zap className="h-5 w-5" />
                        Key Benefits
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[
                        { title: 'Intelligent Assistance', desc: 'Context-aware AI chat with SSE streaming for real-time responses' },
                        { title: 'Specialized Agents', desc: '4 analysis bots — Failure Doctor, Performance Tuner, Flaky Hunter, Release Gatekeeper' },
                        { title: 'Natural Language Querying', desc: 'Ask questions about test results in plain English with confidence scoring' },
                        { title: 'Multi-Model Support', desc: 'gpt-4o, gpt-4o-mini, gpt-4, gpt-3.5-turbo via GitHub Models API' }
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

            <Card className="border-purple-100 dark:border-purple-900/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                        <Shield className="h-5 w-5" />
                        Architecture Highlights
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    {[
                        { icon: Shield, title: 'Secure Proxy Pattern', desc: 'GITHUB_COPILOT_TOKEN lives server-side only — never exposed to browser' },
                        { icon: Zap, title: 'SSE Streaming', desc: 'Real-time token-by-token chat via Server-Sent Events' },
                        { icon: RefreshCw, title: 'Resilient Retries', desc: '3-attempt exponential backoff (5s→10s→20s) for 429/502 errors' },
                        { icon: Database, title: 'Local-First Persistence', desc: 'Settings, chat sessions, usage records stored in localStorage' },
                    ].map((item, i) => (
                        <div key={i} className="flex items-start gap-3 p-2">
                            <item.icon className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
                            <div>
                                <div className="font-medium text-slate-900 dark:text-white text-sm">{item.title}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>

        {/* Pages Overview */}
        <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">AI Hub Pages</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                    { icon: Activity, title: 'Dashboard', desc: 'AI Command Center — test health overview, quality radar, connection status', color: 'text-blue-500' },
                    { icon: MessageSquare, title: 'Chat', desc: 'Context-aware AI chat with streaming, 10-message history, custom persona', color: 'text-violet-500' },
                    { icon: Bot, title: 'AI Agents', desc: 'Failure Doctor, Performance Tuner, Flaky Hunter, Release Gatekeeper', color: 'text-fuchsia-500' },
                    { icon: Brain, title: 'Insights', desc: 'Natural language query engine, root cause chain explorer', color: 'text-indigo-500' },
                    { icon: Activity, title: 'History', desc: 'Analysis history browser with report detail drill-down', color: 'text-emerald-500' },
                    { icon: Activity, title: 'Usage', desc: 'Token usage tracking, per-feature breakdown, daily limits', color: 'text-amber-500' },
                    { icon: Cpu, title: 'Settings', desc: 'Model selection, temperature, connection config, test connection', color: 'text-slate-500' },
                ].map((page, i) => (
                    <Card key={i} className="hover:shadow-md transition-shadow">
                        <CardContent className="pt-5">
                            <div className="flex items-center gap-2 mb-1">
                                <page.icon className={`h-4 w-4 ${page.color}`} />
                                <span className="font-semibold text-sm text-slate-900 dark:text-white">{page.title}</span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{page.desc}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>

        <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Implementation Roadmap</h2>
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="border-emerald-100 dark:border-emerald-900/50">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Completed
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-emerald-600 dark:text-emerald-400 list-disc list-inside">
                            <li>GitHub Copilot Integration</li>
                            <li>Token Usage Tracking</li>
                            <li>Response Caching</li>
                            <li>SSE Streaming Chat</li>
                            <li>4 Specialized Agents</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">In Progress</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>Multi-Provider Support</li>
                            <li>Prompt Template Library</li>
                            <li>Enhanced Security Audit</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Future</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>Enterprise RBAC</li>
                            <li>Multi-modal AI (images)</li>
                            <li>Custom Agent Builder</li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    </div>
);

export default AIHubInfo;
