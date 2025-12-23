
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowLeft,
    Server,
    Database,
    FileText,
    Code,
    Layers,
    Zap,
    Shield,
    Activity,
    GitBranch,
    Box,
    Cpu,
    Globe,
    CheckCircle2,
    XCircle,
    Clock,
    AlertTriangle
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import ShinyText from '../../components/ShinyText';

const ApiReference = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('reporthub');

    const containerVariants: any = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const itemVariants: any = {
        hidden: { y: 20, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: { type: 'spring', stiffness: 100 }
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-purple-900/20 relative overflow-hidden">
            {/* Background Elements */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.1),_transparent_50%)]" />
            <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-purple-100/40 via-transparent to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />

            <div className="container mx-auto px-4 py-8 relative z-10 max-w-7xl">
                <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={containerVariants}
                    className="space-y-8"
                >
                    {/* Header */}
                    <div className="flex flex-col space-y-4">
                        <motion.div variants={itemVariants}>
                            <Button
                                variant="ghost"
                                className="group mb-4 pl-0 hover:bg-transparent hover:text-purple-600 dark:hover:text-purple-400"
                                onClick={() => navigate('/')}
                            >
                                <ArrowLeft className="mr-2 h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                                Back to Home
                            </Button>
                        </motion.div>

                        <motion.div variants={itemVariants} className="space-y-2">
                            <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
                                <ShinyText
                                    text="API Reference & Architecture"
                                    disabled={false}
                                    speed={3}
                                    className="text-gray-900 dark:text-white"
                                />
                            </h1>
                            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl">
                                Comprehensive documentation of the Athena Platform's API dependencies,
                                architectural patterns, and data models.
                            </p>
                        </motion.div>
                    </div>

                    {/* Main Content */}
                    <motion.div variants={itemVariants}>
                        <Tabs defaultValue="reporthub" className="w-full" onValueChange={setActiveTab}>
                            <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-8">
                                <TabsTrigger value="reporthub">ReportHub API</TabsTrigger>
                                <TabsTrigger value="allureobserve">AllureObserve API</TabsTrigger>
                            </TabsList>

                            {/* ReportHub Content */}
                            <TabsContent value="reporthub" className="space-y-8">
                                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                    {/* Executive Summary Card */}
                                    <Card className="col-span-full bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border-purple-100 dark:border-purple-900/50">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Activity className="h-5 w-5 text-purple-500" />
                                                Executive Summary
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <p className="text-gray-700 dark:text-gray-300">
                                                <strong>ReportHub</strong> is a file-system-based test report visualization dashboard that scans directories for Allure test reports.
                                                It features a single primary API endpoint with an optional advanced scanning endpoint. The architecture is
                                                <strong> server-driven with direct file system access</strong>, making it fundamentally different from typical REST API-based architectures.
                                            </p>
                                            <div className="flex gap-4 pt-2">
                                                <Badge variant="outline" className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200">
                                                    Zero Database Dependency
                                                </Badge>
                                                <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200">
                                                    Single Fetch Call
                                                </Badge>
                                                <Badge variant="outline" className="bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 border-purple-200">
                                                    Pattern-Based Discovery
                                                </Badge>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* API Endpoints */}
                                    <Card className="col-span-full lg:col-span-2">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Server className="h-5 w-5 text-blue-500" />
                                                Primary API Endpoints
                                            </CardTitle>
                                            <CardDescription>Core endpoints used by ReportHub</CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-6">
                                                <div className="space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <Badge className="font-mono">GET /api/scan-allure-reports</Badge>
                                                        <Badge variant="default" className="bg-green-500">Active</Badge>
                                                    </div>
                                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                                        Unified report directory scanner. Scans the file system for report folders and extracts detailed Allure metadata including test suites and execution statistics.
                                                    </p>
                                                    <div className="bg-slate-100 dark:bg-slate-950 p-3 rounded-md font-mono text-xs overflow-x-auto">
                                                        <span className="text-blue-600 dark:text-blue-400">server.js:271</span> / <span className="text-blue-600 dark:text-blue-400">server-production.js:256</span>
                                                    </div>
                                                </div>

                                                <Separator />

                                                <div className="space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <Badge className="font-mono" variant="secondary">GET /api/scan-reports</Badge>
                                                        <Badge variant="outline" className="text-red-600 border-red-200">Deprecated</Badge>
                                                    </div>
                                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                                        Legacy scanner endpoint. Replaced by the unified scanner for better performance and richer data.
                                                    </p>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Architecture Diagram */}
                                    <Card className="col-span-full lg:col-span-1">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Layers className="h-5 w-5 text-indigo-500" />
                                                Architecture
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-4 text-sm">
                                                <div className="p-3 border rounded-lg bg-slate-50 dark:bg-slate-900/50">
                                                    <div className="font-semibold mb-1 flex items-center gap-2">
                                                        <Globe className="h-4 w-4" /> Browser (React)
                                                    </div>
                                                    <div className="text-xs text-gray-500 pl-6">
                                                        Dashboard.tsx / ComparePage.tsx<br />
                                                        Direct fetch() calls
                                                    </div>
                                                </div>
                                                <div className="flex justify-center text-gray-400">↓ fetch('/api/scan-allure-reports')</div>
                                                <div className="p-3 border rounded-lg bg-slate-50 dark:bg-slate-900/50">
                                                    <div className="font-semibold mb-1 flex items-center gap-2">
                                                        <Server className="h-4 w-4" /> Express Server
                                                    </div>
                                                    <div className="text-xs text-gray-500 pl-6">
                                                        Worker Threads<br />
                                                        Parallel Processing<br />
                                                        JSON Parsing
                                                    </div>
                                                </div>
                                                <div className="flex justify-center text-gray-400">↓ fs module</div>
                                                <div className="p-3 border rounded-lg bg-slate-50 dark:bg-slate-900/50">
                                                    <div className="font-semibold mb-1 flex items-center gap-2">
                                                        <Database className="h-4 w-4" /> File System
                                                    </div>
                                                    <div className="text-xs text-gray-500 pl-6">
                                                        AutomationReports/<br />
                                                        suites.json / summary.json
                                                    </div>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Response Schema */}
                                    <Card className="col-span-full">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Code className="h-5 w-5 text-pink-500" />
                                                Response Schema
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <ScrollArea className="h-[300px] w-full rounded-md border bg-slate-950 p-4">
                                                <pre className="text-xs text-slate-50 font-mono">
                                                    {`{
  "success": boolean,
  "scannedDirectory": string,
  "reports": [
    {
      "projectName": string,
      "folderName": string,
      "date": string,
      "runIndex": number,
      "summary": {
        "total": number,
        "passed": number,
        "failed": number,
        "skipped": number,
        "duration": number
      },
      "suites": [ ... ]  // Detailed test suite data
    }
  ]
}`}
                                                </pre>
                                            </ScrollArea>
                                        </CardContent>
                                    </Card>
                                </div>
                            </TabsContent>

                            {/* AllureObserve Content */}
                            <TabsContent value="allureobserve" className="space-y-8">
                                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                    {/* Executive Summary */}
                                    <Card className="col-span-full bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border-purple-100 dark:border-purple-900/50">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Zap className="h-5 w-5 text-yellow-500" />
                                                Executive Summary
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <p className="text-gray-700 dark:text-gray-300">
                                                <strong>AllureObserve</strong> uses the <strong>SAME backend API</strong> as ReportHub (`/api/scan-allure-reports`) but implements a
                                                <strong> dramatically different architectural pattern</strong>. While ReportHub is monolithic, AllureObserve uses a
                                                <strong> service layer + Context API architecture</strong> with global state management and sophisticated data transformation.
                                            </p>
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                                                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-100 dark:border-purple-800">
                                                    <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold uppercase">Architecture</div>
                                                    <div className="font-medium">Service + Context</div>
                                                </div>
                                                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                                                    <div className="text-xs text-blue-600 dark:text-blue-400 font-semibold uppercase">State</div>
                                                    <div className="font-medium">Global (Context)</div>
                                                </div>
                                                <div className="p-3 bg-pink-50 dark:bg-pink-900/20 rounded-lg border border-pink-100 dark:border-pink-800">
                                                    <div className="text-xs text-pink-600 dark:text-pink-400 font-semibold uppercase">Data Depth</div>
                                                    <div className="font-medium">Full Test Details</div>
                                                </div>
                                                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-100 dark:border-green-800">
                                                    <div className="text-xs text-green-600 dark:text-green-400 font-semibold uppercase">Performance</div>
                                                    <div className="font-medium">Background Preload</div>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Service Layer Pattern */}
                                    <Card className="col-span-full lg:col-span-2">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Box className="h-5 w-5 text-orange-500" />
                                                Service Layer Pattern
                                            </CardTitle>
                                            <CardDescription>allureObserveService.ts</CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-4">
                                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                                    Abstracts API calls and transforms data before it reaches components.
                                                </p>
                                                <div className="relative">
                                                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-800"></div>
                                                    <div className="space-y-6 pl-10">
                                                        <div className="relative">
                                                            <div className="absolute -left-[2.15rem] top-1 h-4 w-4 rounded-full bg-blue-500 border-4 border-white dark:border-slate-900"></div>
                                                            <h4 className="font-semibold text-sm">Backend API Response</h4>
                                                            <p className="text-xs text-gray-500">Raw JSON data from /api/scan-allure-reports</p>
                                                        </div>
                                                        <div className="relative">
                                                            <div className="absolute -left-[2.15rem] top-1 h-4 w-4 rounded-full bg-purple-500 border-4 border-white dark:border-slate-900"></div>
                                                            <h4 className="font-semibold text-sm">allureObserveService.refreshAllureData()</h4>
                                                            <p className="text-xs text-gray-500">Fetches and initiates transformation</p>
                                                        </div>
                                                        <div className="relative">
                                                            <div className="absolute -left-[2.15rem] top-1 h-4 w-4 rounded-full bg-pink-500 border-4 border-white dark:border-slate-900"></div>
                                                            <h4 className="font-semibold text-sm">Data Transformation</h4>
                                                            <p className="text-xs text-gray-500">AllureTestResult[] → TestBehavior[]</p>
                                                        </div>
                                                        <div className="relative">
                                                            <div className="absolute -left-[2.15rem] top-1 h-4 w-4 rounded-full bg-green-500 border-4 border-white dark:border-slate-900"></div>
                                                            <h4 className="font-semibold text-sm">DataContext (Global State)</h4>
                                                            <p className="text-xs text-gray-500">Consumed by 10+ components via useData()</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Component Architecture */}
                                    <Card className="col-span-full lg:col-span-1">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Cpu className="h-5 w-5 text-cyan-500" />
                                                Modular Components
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <ScrollArea className="h-[300px] pr-4">
                                                <div className="space-y-3">
                                                    {[
                                                        { name: 'Home.tsx', lines: '1,146', desc: 'Main dashboard with filters' },
                                                        { name: 'Dashboard.tsx', lines: '368', desc: 'Analytics overview' },
                                                        { name: 'TestExplorer.tsx', lines: '508', desc: 'Searchable test list' },
                                                        { name: 'Failures.tsx', lines: '610', desc: 'Failure analysis' },
                                                        { name: 'FlakyInsights.tsx', lines: '~400', desc: 'Flaky test detection' },
                                                        { name: 'Timeline.tsx', lines: '~400', desc: 'Gantt chart view' },
                                                        { name: 'History.tsx', lines: '599', desc: 'Historical trends' },
                                                        { name: 'Layout.tsx', lines: '134', desc: 'Navigation wrapper' },
                                                    ].map((comp, i) => (
                                                        <div key={i} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/50 border">
                                                            <div>
                                                                <div className="font-medium text-sm">{comp.name}</div>
                                                                <div className="text-xs text-gray-500">{comp.desc}</div>
                                                            </div>
                                                            <Badge variant="secondary" className="text-xs">{comp.lines} lines</Badge>
                                                        </div>
                                                    ))}
                                                </div>
                                            </ScrollArea>
                                        </CardContent>
                                    </Card>

                                    {/* Features Comparison */}
                                    <Card className="col-span-full">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Shield className="h-5 w-5 text-emerald-500" />
                                                Feature Comparison
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm text-left">
                                                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-800 dark:text-gray-400">
                                                        <tr>
                                                            <th className="px-6 py-3">Feature</th>
                                                            <th className="px-6 py-3">ReportHub</th>
                                                            <th className="px-6 py-3">AllureObserve</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr className="bg-white border-b dark:bg-gray-900 dark:border-gray-700">
                                                            <td className="px-6 py-4 font-medium">State Management</td>
                                                            <td className="px-6 py-4">Component (useState)</td>
                                                            <td className="px-6 py-4 text-green-600 dark:text-green-400 font-medium">Global (Context API)</td>
                                                        </tr>
                                                        <tr className="bg-white border-b dark:bg-gray-900 dark:border-gray-700">
                                                            <td className="px-6 py-4 font-medium">Data Preloading</td>
                                                            <td className="px-6 py-4 text-red-500">❌ None</td>
                                                            <td className="px-6 py-4 text-green-600 dark:text-green-400">✅ Background (1.5s delay)</td>
                                                        </tr>
                                                        <tr className="bg-white border-b dark:bg-gray-900 dark:border-gray-700">
                                                            <td className="px-6 py-4 font-medium">Filter Persistence</td>
                                                            <td className="px-6 py-4 text-red-500">❌ None</td>
                                                            <td className="px-6 py-4 text-green-600 dark:text-green-400">✅ localStorage</td>
                                                        </tr>
                                                        <tr className="bg-white border-b dark:bg-gray-900 dark:border-gray-700">
                                                            <td className="px-6 py-4 font-medium">Pagination</td>
                                                            <td className="px-6 py-4 text-red-500">❌ None</td>
                                                            <td className="px-6 py-4 text-green-600 dark:text-green-400">✅ Yes</td>
                                                        </tr>
                                                        <tr className="bg-white dark:bg-gray-900">
                                                            <td className="px-6 py-4 font-medium">Data Depth</td>
                                                            <td className="px-6 py-4">Summary Only</td>
                                                            <td className="px-6 py-4 text-purple-600 dark:text-purple-400">Full Test Details (Steps, Traces)</td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </motion.div>
                </motion.div>
            </div>
        </div>
    );
};

export default ApiReference;
