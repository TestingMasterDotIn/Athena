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

interface SlowestTestsChartProps {
    tests: TestBehavior[];
}

const SlowestTestsChart: React.FC<SlowestTestsChartProps> = ({ tests }) => {
    const data = useMemo(() => {
        if (!tests || tests.length === 0) return [];

        const sortedTests = [...tests].map(test => {
            let duration = 0;
            if (test.duration) {
                duration = test.duration;
            } else if (test.time?.start && test.time?.stop) {
                const start = test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start;
                const stop = test.time.stop < 10000000000 ? test.time.stop * 1000 : test.time.stop;
                duration = stop - start;
            }
            return {
                name: test.name,
                duration: duration
            };
        })
            .sort((a, b) => b.duration - a.duration)
            .slice(0, 10);

        return sortedTests;
    }, [tests]);

    const formatDuration = (ms: number) => {
        if (ms < 1000) return `${ms}ms`;
        const s = ms / 1000;
        if (s < 60) return `${s.toFixed(1)}s`;
        const m = s / 60;
        return `${m.toFixed(1)}m`;
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl max-w-xs">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1 truncate">{payload[0].payload.name}</p>
                    <div className="space-y-1 text-sm">
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-600 dark:text-slate-400">Duration:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{formatDuration(payload[0].value)}</span>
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
                        layout="vertical"
                        margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                        barSize={20}
                    >
                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                        <XAxis
                            type="number"
                            stroke="#94a3b8"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={formatDuration}
                        />
                        <YAxis
                            type="category"
                            dataKey="name"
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
                                <Cell key={`cell-${index}`} fill={index < 3 ? '#ef4444' : '#f97316'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default SlowestTestsChart;
