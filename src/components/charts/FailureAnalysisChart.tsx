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

interface FailureAnalysisChartProps {
    tests: TestBehavior[];
}

const FailureAnalysisChart: React.FC<FailureAnalysisChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        const failureMap = new Map<string, { message: string; count: number; tests: string[] }>();

        tests.forEach(test => {
            if (test.status === 'failed' || test.status === 'broken') {
                const rawMessage = test.statusDetails?.message || 'Unknown Error';
                // Normalize message: take first line, limit length
                const message = rawMessage.split('\n')[0].substring(0, 100);

                if (!failureMap.has(message)) {
                    failureMap.set(message, { message, count: 0, tests: [] });
                }

                const entry = failureMap.get(message)!;
                entry.count++;
                if (entry.tests.length < 5) {
                    entry.tests.push(test.name);
                }
            }
        });

        return Array.from(failureMap.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 10); // Top 10 errors
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No failures to analyze</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const error = payload[0].payload;
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl max-w-[400px]">
                    <p className="font-semibold text-red-600 dark:text-red-400 mb-2 break-words text-sm">{error.message}</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                        {error.count} occurrences
                    </p>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                        <p className="font-medium mb-1">Affected tests (sample):</p>
                        <ul className="list-disc pl-4 space-y-1">
                            {error.tests.map((testName: string, idx: number) => (
                                <li key={idx} className="truncate">{testName}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                    barSize={20}
                >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis
                        type="number"
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        dataKey="message"
                        type="category"
                        stroke="#94a3b8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={200}
                        tickFormatter={(value) => value.length > 30 ? `${value.substring(0, 30)}...` : value}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} fill="#ef4444" />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default FailureAnalysisChart;
