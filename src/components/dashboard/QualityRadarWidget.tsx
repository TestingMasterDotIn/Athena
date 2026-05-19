import React, { useMemo } from 'react';
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { calculateQualityScore } from '@/services/analysis/qualityScore';
import { TestBehavior } from '@/types/behaviors';
import { Activity } from "lucide-react";
import {
    Radar,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    PolarRadiusAxis,
    ResponsiveContainer,
    Tooltip
} from 'recharts';

interface QualityRadarWidgetProps {
    tests: TestBehavior[];
}

export const QualityRadarWidget: React.FC<QualityRadarWidgetProps> = ({ tests }) => {
    const data = useMemo(() => calculateQualityScore(tests), [tests]);

    const chartData = [
        {
            subject: 'Reliability',
            A: parseInt(data.metrics.reliability.value),
            fullMark: 100,
        },
        {
            subject: 'Performance',
            A: parseInt(data.metrics.performance.value),
            fullMark: 100,
        },
        {
            subject: 'Stability',
            A: parseInt(data.metrics.stability.value),
            fullMark: 100,
        },
    ];

    return (
        <GlowingCard className="bg-white dark:bg-gray-800 border border-purple-200/30 dark:border-purple-800/30 flex flex-col h-full" glowColor="purple">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-purple-700 dark:text-purple-300">Quality Health</CardTitle>
                <div className="p-2 bg-purple-500/10 rounded-lg">
                    <Activity className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center p-0 pb-4 relative">
                <div className="absolute top-2 right-4 text-right z-10">
                    <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">{data.overallGrade}</div>
                    <div className="text-xs text-purple-600/70 dark:text-purple-400/70">{data.overallScore}/100</div>
                </div>

                <div className="h-[180px] w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="65%" data={chartData}>
                            <PolarGrid stroke="#94a3b8" strokeOpacity={0.2} />
                            <PolarAngleAxis
                                dataKey="subject"
                                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                            />
                            <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                            <Radar
                                name="Quality"
                                dataKey="A"
                                stroke="#8b5cf6"
                                strokeWidth={2}
                                fill="#8b5cf6"
                                fillOpacity={0.3}
                            />
                            <Tooltip
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        return (
                                            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-800 p-2 rounded shadow-lg">
                                                <p className="text-xs font-semibold">{payload[0].payload.subject}: <span className="text-purple-600">{payload[0].value}%</span></p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </GlowingCard>
    );
};
