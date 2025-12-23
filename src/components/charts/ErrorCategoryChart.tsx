import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { FailureCluster } from '@/types/behaviors';

interface ErrorCategoryChartProps {
    clusters: FailureCluster[];
}

export default function ErrorCategoryChart({ clusters }: ErrorCategoryChartProps) {
    const data = useMemo(() => {
        // Take top 5 clusters for the chart
        return clusters.slice(0, 5).map((cluster, index) => ({
            name: `Pattern ${index + 1}`,
            fullPattern: cluster.errorType,
            count: cluster.count,
            color: ['#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6'][index % 5]
        }));
    }, [clusters]);

    if (!clusters.length) return null;

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#334155" opacity={0.2} />
                    <XAxis type="number" hide />
                    <YAxis
                        dataKey="name"
                        type="category"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 12 }}
                        width={80}
                    />
                    <Tooltip
                        cursor={{ fill: 'transparent' }}
                        content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                                const data = payload[0].payload;
                                return (
                                    <div className="backdrop-blur-xl bg-white/10 dark:bg-black/10 border border-white/20 dark:border-white/10 p-3 rounded-xl shadow-xl max-w-[300px]">
                                        <p className="text-slate-700 dark:text-slate-200 font-medium mb-2 text-xs break-words">
                                            {data.fullPattern.substring(0, 100)}...
                                        </p>
                                        <div className="flex items-center gap-2 text-xs">
                                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
                                            <span className="text-slate-600 dark:text-slate-400">Count:</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                                {data.count}
                                            </span>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        }}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={32}>
                        {data.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
