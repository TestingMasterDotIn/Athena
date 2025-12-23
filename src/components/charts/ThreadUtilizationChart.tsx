import React, { useMemo } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell
} from 'recharts';
import { TestBehavior } from '../../types/behaviors';

interface ThreadUtilizationChartProps {
    tests: TestBehavior[];
}

const ThreadUtilizationChart: React.FC<ThreadUtilizationChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        const threadMap = new Map<string, { name: string; totalDuration: number; testCount: number }>();
        let maxDuration = 0;

        // 1. Group by thread and calculate total active duration per thread
        tests.forEach(test => {
            const threadId = test.threadId || 'main';
            // Normalize thread names for display
            const displayName = threadId.replace(/^.*-/, '');

            if (!threadMap.has(displayName)) {
                threadMap.set(displayName, { name: displayName, totalDuration: 0, testCount: 0 });
            }

            const thread = threadMap.get(displayName)!;
            thread.testCount++;

            // Use test duration
            if (test.duration) {
                thread.totalDuration += test.duration;
            } else if (test.time?.start && test.time?.stop) {
                const start = test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start;
                const stop = test.time.stop < 10000000000 ? test.time.stop * 1000 : test.time.stop;
                thread.totalDuration += (stop - start);
            }
        });

        const threads = Array.from(threadMap.values());

        // Find the thread with the longest duration (this defines 100% utilization relative to the busiest thread)
        // Alternatively, we could use the total wall-clock time of the suite if available, but relative comparison is often more useful for load balancing.
        maxDuration = Math.max(...threads.map(t => t.totalDuration));

        return threads.map(t => ({
            name: t.name,
            utilization: maxDuration > 0 ? (t.totalDuration / maxDuration) * 100 : 0,
            duration: t.totalDuration,
            testCount: t.testCount
        })).sort((a, b) => b.utilization - a.utilization); // Sort by busiest
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No thread data available</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const thread = payload[0].payload;
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">Thread: {label}</p>
                    <div className="space-y-1 text-sm">
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Utilization:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{thread.utilization.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Total Time:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{(thread.duration / 1000).toFixed(1)}s</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Tests Executed:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{thread.testCount}</span>
                        </div>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="w-full flex flex-col">
            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={data}
                        margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                        barSize={40}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                        <XAxis
                            dataKey="name"
                            stroke="#94a3b8"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            interval={0}
                        />
                        <YAxis
                            stroke="#94a3b8"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            unit="%"
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                        <Bar dataKey="utilization" radius={[4, 4, 0, 0]}>
                            {data.map((entry, index) => (
                                <Cell
                                    key={`cell-${index}`}
                                    fill={entry.utilization > 90 ? '#ef4444' : entry.utilization > 50 ? '#3b82f6' : '#10b981'}
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-center gap-4 mt-4 text-xs">
                <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                    <span className="text-slate-600 dark:text-slate-400">Optimal (≤ 50%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
                    <span className="text-slate-600 dark:text-slate-400">Moderate ({'>'} 50%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
                    <span className="text-slate-600 dark:text-slate-400">Heavy ({'>'} 90%)</span>
                </div>
            </div>
        </div>
    );
};

export default ThreadUtilizationChart;
