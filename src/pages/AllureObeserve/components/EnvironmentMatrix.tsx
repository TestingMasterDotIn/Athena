import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';
import { analyzeEnvironmentHealth, EnvironmentDimension } from '@/services/analysis/envAnalysis';
import { TestBehavior } from '@/types/behaviors';
import { cn } from '@/lib/utils';
import {
    Laptop,
    Smartphone,
    Monitor,
    Server,
    Globe,
    Cpu,
    AlertTriangle
} from "lucide-react";

interface EnvironmentMatrixProps {
    tests: TestBehavior[];
}

const HealthBar = ({ value, label }: { value: number, label: string }) => (
    <div className="space-y-1">
        <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">{label}</span>
            <span className={cn(
                "font-medium",
                value > 10 ? "text-red-500" : value > 5 ? "text-orange-500" : "text-green-500"
            )}>{value}% Fail</span>
        </div>
        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
                className={cn(
                    "h-full rounded-full transition-all duration-500",
                    value > 20 ? "bg-red-500" : value > 5 ? "bg-orange-500" : "bg-green-500"
                )}
                style={{ width: `${Math.min(value, 100)}%` }}
            />
        </div>
    </div>
);

const DimensionCard = ({ title, icon: Icon, data, type }: { title: string, icon: any, data: EnvironmentDimension[], type: 'browser' | 'worker' }) => (
    <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="blue">
        <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                    <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
            </div>
        </CardHeader>
        <CardContent>
            <ScrollArea className="h-[200px] pr-4">
                <div className="space-y-4">
                    {data.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                            <div className="w-24 shrink-0 text-sm font-medium truncate" title={item.name}>
                                {item.name === 'unknown' ? 'N/A' : item.name}
                            </div>
                            <div className="flex-1">
                                <HealthBar value={item.stats.failureRate} label={`${item.stats.total} tests`} />
                            </div>
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </CardContent>
    </GlowingCard>
);

export const EnvironmentMatrix: React.FC<EnvironmentMatrixProps> = ({ tests }) => {
    const analysis = useMemo(() => {
        return analyzeEnvironmentHealth(tests);
    }, [tests]);

    if (tests.length === 0) {
        return <div className="text-center p-8 text-muted-foreground">No test data available for analysis.</div>;
    }

    // Determine critical infrastructure issues
    const criticalBrowsers = analysis.browsers.filter(b => b.stats.failureRate > 20);
    const criticalWorkers = analysis.workers.filter(w => w.stats.failureRate > 20 && w.stats.total > 5);

    return (
        <div className="space-y-6">

            {/* Alerts Section */}
            {(criticalBrowsers.length > 0 || criticalWorkers.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {criticalBrowsers.length > 0 && (
                        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 rounded-xl p-4 flex items-start gap-3">
                            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="font-semibold text-red-900 dark:text-red-300 text-sm">Browser Compatibility Issue</h4>
                                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                                    High failure rates detected on: {criticalBrowsers.map(b => b.name).join(', ')}.
                                    Check for browser-specific regressions.
                                </p>
                            </div>
                        </div>
                    )}
                    {criticalWorkers.length > 0 && (
                        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-900/50 rounded-xl p-4 flex items-start gap-3">
                            <Server className="h-5 w-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="font-semibold text-orange-900 dark:text-orange-300 text-sm">Infrastructure Anomaly</h4>
                                <p className="text-xs text-orange-700 dark:text-orange-400 mt-1">
                                    Specific workers ({criticalWorkers.map(w => w.name).join(', ')}) are reporting unusually high failure rates.
                                    Possible bad node or environment configuration.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Main Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <DimensionCard
                    title="Browser Health"
                    icon={Globe}
                    data={analysis.browsers}
                    type="browser"
                />
                <DimensionCard
                    title="Worker Health"
                    icon={Cpu}
                    data={analysis.workers}
                    type="worker"
                />
                <DimensionCard
                    title="OS/System Health"
                    icon={Monitor}
                    data={analysis.systems}
                    type="browser" // reusing layout
                />
            </div>

            {/* Heatmap Section */}
            <GlowingCard className="bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 backdrop-blur-sm" glowColor="purple">
                <CardHeader>
                    <CardTitle>Environment Correlation Matrix</CardTitle>
                    <CardDescription>Failure intensity map (Browsers vs Workers)</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr>
                                    <th className="p-2 text-left text-muted-foreground font-normal">Workers \ Browsers</th>
                                    {analysis.heatmap.x.map(browser => (
                                        <th key={browser} className="p-2 text-center font-medium capitalize">{browser}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {analysis.heatmap.y.map((worker, yIdx) => (
                                    <tr key={worker} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="p-2 font-medium text-slate-700 dark:text-slate-300">{worker}</td>
                                        {analysis.heatmap.x.map((_, xIdx) => {
                                            const rate = analysis.heatmap.data[yIdx][xIdx];
                                            // Should handle NaN if no data
                                            const safeRate = isNaN(rate) ? 0 : rate;
                                            let bgClass = "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300";
                                            if (safeRate > 0) bgClass = "bg-green-100 dark:bg-green-900/40 text-green-800";
                                            if (safeRate > 10) bgClass = "bg-orange-100 dark:bg-orange-900/40 text-orange-800";
                                            if (safeRate > 30) bgClass = "bg-red-100 dark:bg-red-900/40 text-red-800";
                                            if (rate === undefined || isNaN(rate)) bgClass = "bg-slate-50 dark:bg-slate-900/20 text-slate-300";

                                            return (
                                                <td key={xIdx} className="p-1">
                                                    <div className={cn("text-center py-2 rounded-md font-mono text-xs transition-transform hover:scale-105 cursor-default", bgClass)}>
                                                        {isNaN(rate) ? '-' : `${Math.round(rate)}%`}
                                                    </div>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </GlowingCard>
        </div>
    );
};
