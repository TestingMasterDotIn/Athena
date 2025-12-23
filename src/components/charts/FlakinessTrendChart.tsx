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

interface FlakinessTrendChartProps {
    data?: Array<{ date: string; score: number }>;
}

const FlakinessTrendChart: React.FC<FlakinessTrendChartProps> = ({ data }) => {
    // Mock data if none provided, to ensure the chart looks good for the demo
    const chartData = useMemo(() => {
        if (data && data.length > 0) return data;

        // Generate last 7 days mock data
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        return days.map((day, i) => ({
            date: day,
            score: Math.max(0, 0.1 + Math.sin(i) * 0.05 + Math.random() * 0.1) // Random score between 0.05 and 0.25
        }));
    }, [data]);

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{label}</p>
                    <div className="flex items-center gap-2">
                        <span className="text-slate-600 dark:text-slate-400">Flakiness:</span>
                        <span className="font-bold text-orange-500">
                            {(payload[0].value * 100).toFixed(1)}%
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
                <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="colorFlakiness" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                    <XAxis
                        dataKey="date"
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
                        tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }} />
                    <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#f97316"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorFlakiness)"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default FlakinessTrendChart;
