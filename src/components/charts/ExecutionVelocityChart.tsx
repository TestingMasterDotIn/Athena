import React, { useMemo } from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts';
import { TestBehavior } from '../../types/behaviors';

interface ExecutionVelocityChartProps {
    tests: TestBehavior[];
}

const ExecutionVelocityChart: React.FC<ExecutionVelocityChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        // Filter valid tests with timestamps
        const validTests = tests.filter(t => t.time?.stop);
        if (validTests.length === 0) return [];

        // Find time range
        const timestamps = validTests.map(t => {
            const stop = t.time!.stop;
            return stop < 10000000000 ? stop * 1000 : stop;
        });
        const minTime = Math.min(...timestamps);
        const maxTime = Math.max(...timestamps);
        const totalDuration = maxTime - minTime;

        // Determine bucket size (aim for ~20-30 buckets)
        // Minimum bucket size of 1 second, max of 1 minute depending on total duration
        let bucketSizeMs = 1000; // 1 second default
        if (totalDuration > 30 * 60 * 1000) bucketSizeMs = 60 * 1000; // 1 minute
        else if (totalDuration > 5 * 60 * 1000) bucketSizeMs = 10 * 1000; // 10 seconds
        else if (totalDuration > 60 * 1000) bucketSizeMs = 5 * 1000; // 5 seconds

        const bucketCount = Math.ceil(totalDuration / bucketSizeMs) + 1;
        const buckets = new Array(bucketCount).fill(0).map((_, i) => ({
            time: minTime + (i * bucketSizeMs),
            count: 0,
            passed: 0,
            failed: 0
        }));

        validTests.forEach(test => {
            const stop = test.time!.stop < 10000000000 ? test.time!.stop * 1000 : test.time!.stop;
            const bucketIndex = Math.floor((stop - minTime) / bucketSizeMs);
            if (bucketIndex >= 0 && bucketIndex < buckets.length) {
                buckets[bucketIndex].count++;
                if (test.status === 'passed') buckets[bucketIndex].passed++;
                else buckets[bucketIndex].failed++;
            }
        });

        // Calculate moving average for smoother line? Optional. 
        // For now, raw counts per bucket is good.
        return buckets;
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No velocity data available</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const timeStr = new Date(label).toLocaleTimeString();
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{timeStr}</p>
                    <div className="space-y-1 text-sm">
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Tests Completed:</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">{payload[0].value}</span>
                        </div>
                        <div className="flex justify-between gap-4 text-xs">
                            <span className="text-emerald-600 dark:text-emerald-400">{payload[0].payload.passed} Passed</span>
                            <span className="text-red-600 dark:text-red-400">{payload[0].payload.failed} Failed</span>
                        </div>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={data}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="colorVelocity" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis
                        dataKey="time"
                        tickFormatter={(tick) => new Date(tick).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={50}
                    />
                    <YAxis
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }} />
                    <Area
                        type="monotone"
                        dataKey="count"
                        stroke="#8b5cf6"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorVelocity)"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ExecutionVelocityChart;
