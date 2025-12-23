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

interface RetryDistributionChartProps {
    tests: TestBehavior[];
}

const RetryDistributionChart: React.FC<RetryDistributionChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        const distribution = new Map<number, number>();
        let totalRetried = 0;

        tests.forEach(test => {
            const retries = test.retryCount || 0;
            if (retries > 0) {
                distribution.set(retries, (distribution.get(retries) || 0) + 1);
                totalRetried++;
            }
        });

        // Add 0 retries (first run pass/fail)
        const zeroRetries = tests.length - totalRetried;
        distribution.set(0, zeroRetries);

        return Array.from(distribution.entries())
            .map(([retries, count]) => ({
                name: retries === 0 ? 'No Retries' : `${retries} Retr${retries === 1 ? 'y' : 'ies'}`,
                retries,
                count
            }))
            .sort((a, b) => a.retries - b.retries);
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No retry data available</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{label}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        {payload[0].value} tests
                    </p>
                </div>
            );
        }
        return null;
    };

    return (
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
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {data.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={entry.retries === 0 ? '#10b981' : entry.retries === 1 ? '#f59e0b' : '#ef4444'}
                            />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default RetryDistributionChart;
