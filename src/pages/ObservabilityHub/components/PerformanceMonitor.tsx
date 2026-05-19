import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { analyzePerformance, PerformanceMetric } from '@/services/analysis/performanceAnalysis';
import { TestBehavior } from '@/types/behaviors';
import { cn } from '@/lib/utils';
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIPerformanceInsight } from '@/services/ai/observabilityAIService';
import {
    TrendingUp,
    TrendingDown,
    Clock,
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    Activity
} from "lucide-react";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine
} from 'recharts';
import { format } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";

interface PerformanceMonitorProps {
    tests: TestBehavior[];
}

const DurationChart = ({ history, baseline }: { history: PerformanceMetric['history'], baseline: number }) => {
    const data = history.map(h => ({
        date: format(new Date(h.date), 'MMM dd HH:mm'),
        duration: h.duration,
        runId: h.runId
    }));

    return (
        <div className="h-[200px] w-full mt-4 bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} unit="ms" />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: 'rgba(255, 255, 255, 0.9)',
                            borderRadius: '8px',
                            fontSize: '12px'
                        }}
                    />
                    <ReferenceLine y={baseline} stroke="orange" strokeDasharray="3 3" label={{ value: 'Baseline', fontSize: 10, fill: 'orange' }} />
                    <Line type="monotone" dataKey="duration" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

const TestMetricRow = ({ metric }: { metric: PerformanceMetric }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isRegression = metric.status === 'regression';
    const isImprovement = metric.status === 'improvement';

    return (
        <Collapsible open={isOpen} onOpenChange={setIsOpen} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
            <CollapsibleTrigger asChild>
                <div className="flex items-center gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <div className={cn(
                        "p-2 rounded-lg shrink-0",
                        isRegression ? "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400" :
                            isImprovement ? "bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400" :
                                "bg-slate-100 text-slate-600"
                    )}>
                        {isRegression ? <TrendingUp className="h-4 w-4" /> :
                            isImprovement ? <TrendingDown className="h-4 w-4" /> :
                                <Activity className="h-4 w-4" />}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <h4 className="font-medium text-sm truncate" title={metric.testName}>{metric.testName}</h4>
                            <Badge variant="outline" className="text-[10px] h-5">{metric.project}</Badge>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                            <span>{metric.suiteName}</span>
                        </div>
                    </div>

                    <div className="text-right shrink-0">
                        <div className="font-mono font-medium text-sm">
                            {metric.currentDuration.toFixed(0)} ms
                        </div>
                        <div className={cn(
                            "text-xs font-medium",
                            isRegression ? "text-red-600" : isImprovement ? "text-green-600" : "text-slate-500"
                        )}>
                            {metric.percentageChange > 0 ? '+' : ''}{metric.percentageChange.toFixed(1)}%
                        </div>
                    </div>

                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <div className="p-4 pt-0">
                    <div className="grid grid-cols-2 gap-4 text-xs mb-2">
                        <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded">
                            <span className="text-muted-foreground">Baseline (Avg prev 5 runs):</span>
                            <span className="ml-2 font-mono">{metric.baselineDuration.toFixed(0)} ms</span>
                        </div>
                        <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded">
                            <span className="text-muted-foreground">Deviation:</span>
                            <span className="ml-2 font-mono">{(metric.currentDuration - metric.baselineDuration).toFixed(0)} ms</span>
                        </div>
                    </div>
                    <DurationChart history={metric.history} baseline={metric.baselineDuration} />
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const PerformanceMonitor: React.FC<PerformanceMonitorProps> = ({ tests }) => {
    const [debugError, setDebugError] = useState<string | null>(null);
    const { configured: copilotReady } = useCopilotStatus();
    const [aiPerformanceInsight, setAiPerformanceInsight] = useState<AIPerformanceInsight | null>(null);

    const analysis = useMemo(() => {
        try {
            return analyzePerformance(tests);
        } catch (e: any) {
            console.error(e);
            setDebugError(e.message || String(e));
            return { topRegressions: [], topImprovements: [], slowestTests: [] };
        }
    }, [tests]);

    if (tests.length === 0) {
        return <div className="text-center p-8 text-muted-foreground">No historical test data available for analysis.</div>;
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="red">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Regressions Detected</CardTitle>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-red-600 dark:text-red-400">
                                {analysis.topRegressions.length}
                            </span>
                            <span className="text-xs text-muted-foreground">tests slower than baseline</span>
                        </div>
                    </CardHeader>
                </GlowingCard>
                <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="green">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Improvements</CardTitle>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-green-600 dark:text-green-400">
                                {analysis.topImprovements.length}
                            </span>
                            <span className="text-xs text-muted-foreground">tests faster than baseline</span>
                        </div>
                    </CardHeader>
                </GlowingCard>
                <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="orange">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Slowest Tests</CardTitle>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-orange-600 dark:text-orange-400">
                                {analysis.slowestTests.length}
                            </span>
                            <span className="text-xs text-muted-foreground">top duration outliers</span>
                        </div>
                    </CardHeader>
                </GlowingCard>
            </div>

            {/* AI Performance Analysis */}
            {copilotReady && (
            <Card className="border-purple-200/50 dark:border-purple-800/30 bg-gradient-to-r from-purple-50/50 to-indigo-50/50 dark:from-purple-950/20 dark:to-indigo-950/20">
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-sm font-medium flex items-center gap-2">
                                <span className="text-purple-600 dark:text-purple-400">AI Performance Insight</span>
                            </CardTitle>
                            <AIAnalyzeButton
                                label="Analyze Regressions"
                                disabled={!copilotReady}
                                onAnalyze={async () => {
                                    const ai = getObservabilityAI();
                                    const result = await ai.analyzePerformanceRegression(
                                        analysis.topRegressions.map(r => ({ name: r.testName, currentDuration: r.currentDuration, previousDuration: r.baselineDuration })),
                                        analysis.topImprovements.map(imp => ({ name: imp.testName, currentDuration: imp.currentDuration, previousDuration: imp.baselineDuration })),
                                        analysis.slowestTests.map(s => ({ name: s.testName, duration: s.currentDuration }))
                                    );
                                    setAiPerformanceInsight(result);
                                }}
                                size="sm"
                            />
                        </div>
                    </CardHeader>
                    {aiPerformanceInsight && (
                        <CardContent className="pt-0">
                            <AIInsightPanel
                                title="Performance Regression Analysis"
                                content={aiPerformanceInsight.analysis}
                                items={[
                                    ...(aiPerformanceInsight.regressions || []).map((r, i) => ({ label: r.test || `Regression ${i + 1}`, value: `${r.delta} — ${r.possibleCause}` })),
                                    ...(aiPerformanceInsight.bottlenecks || []).map((b, i) => ({ label: `Bottleneck ${i + 1}`, value: b }))
                                ]}
                                secondaryItems={(aiPerformanceInsight.optimizationSuggestions || []).map((s, i) => ({ label: `Suggestion ${i + 1}`, value: s }))}
                                onDismiss={() => setAiPerformanceInsight(null)}
                            />
                        </CardContent>
                    )}
                </Card>
            )}

            <Tabs defaultValue="regressions" className="w-full">
                <TabsList className="grid w-full grid-cols-3 max-w-[600px] mb-4">
                    <TabsTrigger value="regressions">Regressions ({analysis.topRegressions.length})</TabsTrigger>
                    <TabsTrigger value="improvements">Improvements ({analysis.topImprovements.length})</TabsTrigger>
                    <TabsTrigger value="slowest">Slowest Tests</TabsTrigger>
                </TabsList>

                <TabsContent value="regressions">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-red-500" />
                                Performance Regressions
                            </CardTitle>
                            <CardDescription>
                                Tests that have significantly slowed down compared to their 5-run baseline.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            {analysis.topRegressions.length > 0 ? (
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {analysis.topRegressions.map((metric, i) => (
                                        <TestMetricRow key={i} metric={metric} />
                                    ))}
                                </div>
                            ) : (
                                <div className="p-8 text-center text-muted-foreground">
                                    No regressions detected. Good job!
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="improvements">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <TrendingDown className="h-5 w-5 text-green-500" />
                                Performance Improvements
                            </CardTitle>
                            <CardDescription>
                                Tests that are running faster than their baseline.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            {analysis.topImprovements.length > 0 ? (
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {analysis.topImprovements.map((metric, i) => (
                                        <TestMetricRow key={i} metric={metric} />
                                    ))}
                                </div>
                            ) : (
                                <div className="p-8 text-center text-muted-foreground">
                                    No improvements detected yet.
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="slowest">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Clock className="h-5 w-5 text-orange-500" />
                                Slowest Tests (Absolute Execution Time)
                            </CardTitle>
                            <CardDescription>
                                The tests taking the longest time to execute in the latest run.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {analysis.slowestTests.map((metric, i) => (
                                    <TestMetricRow key={i} metric={metric} />
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
};
