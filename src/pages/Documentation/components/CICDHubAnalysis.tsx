
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, Server, Box, ArrowRight, AlertTriangle, XCircle, CheckCircle2, Cloud } from 'lucide-react';

const CICDHubAnalysis = () => (
    <div className="space-y-8">
        <div>
            <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">Documentation</Badge>
                <Badge variant="outline">v1.0.0</Badge>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                CICD Hub
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed">
                Centralized monitoring and management for Multi-provider CI/CD pipelines.
                Provides a unified interface for GitHub Actions and Azure DevOps workflows.
            </p>
        </div>

        {/* Architecture Flow */}
        <Card className="bg-slate-50 dark:bg-slate-900/50">
            <CardHeader>
                <CardTitle>Architecture Overview</CardTitle>
                <CardDescription>Provider abstraction and data flow</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4">
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <Cloud className="h-8 w-8 mx-auto mb-2 text-blue-500" />
                        <div className="font-semibold">Providers</div>
                        <div className="text-xs text-slate-500">GitHub / Azure DevOps</div>
                    </div>
                    <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <Box className="h-8 w-8 mx-auto mb-2 text-purple-500" />
                        <div className="font-semibold">Provider Registry</div>
                        <div className="text-xs text-slate-500">Factory Pattern</div>
                    </div>
                    <ArrowRight className="h-6 w-6 text-slate-400 rotate-90 md:rotate-0" />
                    <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center">
                        <GitBranch className="h-8 w-8 mx-auto mb-2 text-green-500" />
                        <div className="font-semibold">Unified UI</div>
                        <div className="text-xs text-slate-500">Pipelines / Workflows</div>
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
                        { title: 'Unified Interface', desc: 'Single pane of glass for all CI/CD providers' },
                        { title: 'Provider Abstraction', desc: 'Easily extensible architecture for new providers' },
                        { title: 'Artifact Management', desc: 'Direct access to build artifacts and logs' },
                        { title: 'Cross-Platform Support', desc: 'Seamlessly handle GitHub Actions and Azure DevOps' }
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
                        <GitBranch className="h-5 w-5" />
                        Supported Providers
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[
                        { title: 'GitHub Actions', desc: 'Full support for Workflows, Jobs, and Artifacts' },
                        { title: 'Azure DevOps', desc: 'Integration with Pipelines, Releases, and Builds' },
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
            <h2 className="text-2xl font-semibold tracking-tight">Future Roadmap</h2>
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Expanded Support</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>Full Jenkins Integration</li>
                            <li>GitLab CI Support</li>
                            <li>CircleCI & Travis CI</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Advanced Analytics</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>Historical Build Trends</li>
                            <li>Failure Categorization</li>
                            <li>Resource Utilization Metrics</li>
                        </ul>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Enterprise Features</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-sm space-y-2 text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li>RBAC & Audit Logging</li>
                            <li>Approval Workflows</li>
                            <li>Centralized Secrets Mgmt</li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    </div>
);

export default CICDHubAnalysis;
