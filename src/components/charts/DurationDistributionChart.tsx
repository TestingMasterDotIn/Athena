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

        // Define buckets
        const buckets = [
            { label: '< 1s', min: 0, max: 1000, count: 0 },
            { label: '1s - 5s', min: 1000, max: 5000, count: 0 },
            { label: '5s - 10s', min: 5000, max: 10000, count: 0 },
            { label: '10s - 30s', min: 10000, max: 30000, count: 0 },
            { label: '30s - 60s', min: 30000, max: 60000, count: 0 },
            { label: '> 1m', min: 60000, max: Infinity, count: 0 },
        ];

        tests.forEach(test => {
            let duration = 0;
            if (test.duration) {
                duration = test.duration;
            } else if (test.time?.start && test.time?.stop) {
                const start = test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start;
                const stop = test.time.stop < 10000000000 ? test.time.stop * 1000 : test.time.stop;
                duration = stop - start;
            }

            // Find bucket
            const bucket = buckets.find(b => duration >= b.min && duration < b.max);
            if (bucket) {
                bucket.count++;
            }
        });

        return buckets;
    }, [tests]);

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{label}</p>
                    <div className="space-y-1 text-sm">
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Test Count:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{payload[0].value}</span>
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
                            dataKey="label"
                            stroke="#94a3b8"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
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
                                <Cell key={`cell-${index}`} fill={`hsl(260, 80%, ${70 - (index * 5)}%)`} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default DurationDistributionChart;
