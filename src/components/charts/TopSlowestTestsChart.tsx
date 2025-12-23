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

interface TopSlowestTestsChartProps {
    tests: TestBehavior[];
}

const TopSlowestTestsChart: React.FC<TopSlowestTestsChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        return [...tests]
            .sort((a, b) => (b.duration || 0) - (a.duration || 0))
            .slice(0, 10)
            .map(test => ({
                name: test.name,
                duration: test.duration || 0,
                status: test.status
            }));
    }, [tests]);

    if (data.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No test data available</p>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const test = payload[0].payload;
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl max-w-[300px]">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1 truncate">{test.name}</p>
                    <div className="flex items-center justify-between gap-4">
                        <span className="text-sm text-slate-600 dark:text-slate-400">Duration</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {(test.duration / 1000).toFixed(2)}s
                        </span>
                    </div>
                </div>
            );
        }
        return null;
    };

    const getBarColor = (status: string) => {
        switch (status) {
            case 'passed': return '#10b981';
            case 'failed': return '#ef4444';
            case 'broken': return '#f97316';
            case 'skipped': return '#6b7280';
            default: return '#3b82f6';
        }
    };

    return (
        <div className="h-[300px] w-full">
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
                        tickFormatter={(value) => `${(value / 1000).toFixed(1)}s`}
                    />
                    <YAxis
                        dataKey="name"
                        type="category"
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        width={150}
                        tickFormatter={(value) => value.length > 20 ? `${value.substring(0, 20)}...` : value}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                    <Bar dataKey="duration" radius={[0, 4, 4, 0]}>
                        {data.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={getBarColor(entry.status)} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default TopSlowestTestsChart;
