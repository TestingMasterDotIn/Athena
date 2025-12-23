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

interface TestSuiteGrowthChartProps {
    tests: TestBehavior[];
}

const TestSuiteGrowthChart: React.FC<TestSuiteGrowthChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        // Group by runId or date
        const groupedData = tests.reduce((acc, test) => {
            if (!test.time?.start) return acc;

            let key = test.runId;
            let timestamp = test.time.start;

            if (!key) {
                const date = new Date(test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start);
                if (isNaN(date.getTime())) return acc;
                key = date.toISOString().split('T')[0];
                timestamp = date.getTime();
            }

            if (!acc[key]) {
                acc[key] = {
                    timestamp: timestamp,
                    date: new Date(timestamp).toLocaleDateString(),
                    total: 0,
                    passed: 0
                };
            }

            // Keep earliest timestamp for the run
            if (timestamp < acc[key].timestamp) {
                acc[key].timestamp = timestamp;
            }

            acc[key].total++;
            if (test.status === 'passed') acc[key].passed++;

            return acc;
        }, {} as Record<string, { timestamp: number; date: string; total: number; passed: number }>);

        return Object.values(groupedData).sort((a, b) => a.timestamp - b.timestamp);
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No growth data available</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const dateStr = new Date(payload[0].payload.timestamp).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric'
            });
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{dateStr}</p>
                    <div className="space-y-1">
                        <div className="flex items-center justify-between gap-4">
                            <span className="text-sm text-slate-600 dark:text-slate-400">Total Tests</span>
                            <span className="text-sm font-bold text-blue-600 dark:text-blue-400">{payload[0].value}</span>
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
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis
                        dataKey="timestamp"
                        tickFormatter={(tick) => new Date(tick).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={30}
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
                        dataKey="total"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorTotal)"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default TestSuiteGrowthChart;
