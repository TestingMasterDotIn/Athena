import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTestData } from '@/context/DataContext';
import { format, subDays, isSameDay, startOfDay, eachDayOfInterval } from 'date-fns';
import { Card } from '@/components/ui/card';

export default function FailureTrendChart({ days = 7 }: { days?: number | 'all' }) {
    const { testData } = useTestData();

    const data = useMemo(() => {
        if (!testData?.tests) return [];

        const today = startOfDay(new Date());
        let startDate: Date;

        if (days === 'all') {
            // Find the earliest date in the test data
            const timestamps = testData.tests
                .map(t => t.time?.start)
                .filter((t): t is number => !!t);

            if (timestamps.length === 0) return [];
            startDate = startOfDay(new Date(Math.min(...timestamps)));
        } else {
            startDate = subDays(today, days - 1);
        }

        // Create array of days from start to today
        const intervalDays = eachDayOfInterval({ start: startDate, end: today });

        return intervalDays.map(day => {
            const dayTests = testData.tests.filter(t => {
                if (!t.time?.start) return false;
                const testDate = new Date(t.time.start);
                return isSameDay(testDate, day);
            });

            const failed = dayTests.filter(t => t.status === 'failed').length;
            const broken = dayTests.filter(t => t.status === 'broken').length;

            return {
                date: format(day, 'MMM dd'),
                failures: failed + broken,
                failed,
                broken
            };
        });
    }, [testData, days]);

    if (!testData?.tests) return null;

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorFailures" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                    <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 12 }}
                        dy={10}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#94a3b8', fontSize: 12 }}
                    />
                    <Tooltip
                        content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                                return (
                                    <div className="backdrop-blur-xl bg-white/10 dark:bg-black/10 border border-white/20 dark:border-white/10 p-3 rounded-xl shadow-xl">
                                        <p className="text-slate-700 dark:text-slate-200 font-medium mb-2">{label}</p>
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 text-xs">
                                                <div className="w-2 h-2 rounded-full bg-red-500" />
                                                <span className="text-slate-600 dark:text-slate-400">Total Failures:</span>
                                                <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                                    {payload[0].value}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs pl-4">
                                                <span className="text-slate-500 dark:text-slate-500">Failed:</span>
                                                <span className="font-mono text-slate-700 dark:text-slate-300">
                                                    {payload[0].payload.failed}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs pl-4">
                                                <span className="text-slate-500 dark:text-slate-500">Broken:</span>
                                                <span className="font-mono text-slate-700 dark:text-slate-300">
                                                    {payload[0].payload.broken}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        }}
                    />
                    <Area
                        type="monotone"
                        dataKey="failures"
                        stroke="#ef4444"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorFailures)"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
