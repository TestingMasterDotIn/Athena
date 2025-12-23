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

interface FailurePatternChartProps {
    tests?: TestBehavior[];
}

const FailurePatternChart: React.FC<FailurePatternChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) {
            // Return mock data for visualization if no real data
            return [
                { reason: "Timeout waiting for element", count: 15 },
                { reason: "Network connection issues", count: 8 },
                { reason: "Race condition detected", count: 6 },
                { reason: "Browser navigation failure", count: 5 },
                { reason: "Data dependency mismatch", count: 3 }
            ];
        }

        // Aggregate failure messages
        const patterns = new Map<string, number>();
        tests.forEach(test => {
            if ((test.status === 'failed' || test.status === 'broken') && test.statusDetails?.message) {
                // Simple clustering by taking first 50 chars of message
                const message = test.statusDetails.message.substring(0, 50) + (test.statusDetails.message.length > 50 ? '...' : '');
                patterns.set(message, (patterns.get(message) || 0) + 1);
            }
        });

        return Array.from(patterns.entries())
            .map(([reason, count]) => ({ reason, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5); // Top 5
    }, [tests]);

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl max-w-[300px]">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1 break-words">{label}</p>
                    <div className="flex items-center gap-2">
                        <span className="text-slate-600 dark:text-slate-400">Occurrences:</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                            {payload[0].value}
                        </span>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    layout="vertical"
                    data={data}
                    margin={{ top: 10, right: 30, left: 10, bottom: 0 }}
                >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis
                        type="number"
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        type="category"
                        dataKey="reason"
                        width={150}
                        stroke="#94a3b8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) => value.length > 20 ? value.substring(0, 20) + '...' : value}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={30}>
                        {data.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? '#ef4444' : index === 1 ? '#f97316' : '#eab308'} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default FailurePatternChart;
