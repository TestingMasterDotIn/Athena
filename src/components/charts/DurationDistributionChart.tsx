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

interface DurationDistributionChartProps {
    tests: TestBehavior[];
}

const DurationDistributionChart: React.FC<DurationDistributionChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        const bins = [
            { name: '< 100ms', min: 0, max: 100, count: 0 },
            { name: '100ms - 500ms', min: 100, max: 500, count: 0 },
            { name: '500ms - 1s', min: 500, max: 1000, count: 0 },
            { name: '1s - 5s', min: 1000, max: 5000, count: 0 },
            { name: '5s - 10s', min: 5000, max: 10000, count: 0 },
            { name: '> 10s', min: 10000, max: Infinity, count: 0 },
        ];

        tests.forEach(test => {
            const duration = test.duration || 0;
            const bin = bins.find(b => duration >= b.min && duration < b.max);
            if (bin) {
                bin.count++;
            }
        });

        return bins;
    }, [tests]);

    if (data.every(d => d.count === 0)) {
        return (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No duration data available</p>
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
                        angle={-15}
                        textAnchor="end"
                        height={50}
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
                            <Cell key={`cell-${index}`} fill={index > 3 ? '#f97316' : '#3b82f6'} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default DurationDistributionChart;
