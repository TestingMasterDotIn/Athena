import React from 'react';
import { motion } from 'framer-motion';
import { Database, CheckCircle, XCircle, Clock, Activity } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatsOverviewProps {
    stats: {
        totalTests: number;
        passedTests: number;
        failedTests: number;
        skippedTests: number;
        testPassRate: number;
        executedTests: number;
    };
    reportCount: number;
}

const StatCard = ({
    title,
    value,
    subtitle,
    icon: Icon,
    colorClass,
    bgClass,
    delay
}: {
    title: string;
    value: string | number;
    subtitle: string;
    icon: any;
    colorClass: string;
    bgClass: string;
    delay: number;
}) => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay }}
        whileHover={{ y: -5 }}
    >
        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 overflow-hidden relative group">
            <div className={cn("absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-500", bgClass)} />
            <CardContent className="p-6 relative z-10">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</p>
                        <div className="flex items-baseline gap-2 mt-1">
                            <p className="text-3xl font-bold text-gray-900 dark:text-white">
                                {value}
                            </p>
                        </div>
                        <p className="text-xs text-gray-600/70 dark:text-gray-400/70 mt-1">
                            {subtitle}
                        </p>
                    </div>
                    <div className={cn("p-3 rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3", bgClass)}>
                        <Icon className={cn("h-6 w-6", colorClass)} />
                    </div>
                </div>
            </CardContent>
        </Card>
    </motion.div>
);

export const StatsOverview: React.FC<StatsOverviewProps> = ({ stats, reportCount }) => {
    return (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatCard
                title="Total Tests"
                value={stats.totalTests.toLocaleString()}
                subtitle={`${reportCount} report${reportCount !== 1 ? 's' : ''}`}
                icon={Database}
                colorClass="text-blue-500"
                bgClass="bg-blue-500/10"
                delay={0}
            />
            <StatCard
                title="Test Pass Rate"
                value={`${stats.testPassRate}%`}
                subtitle={`${stats.passedTests.toLocaleString()}/${stats.executedTests.toLocaleString()} passed`}
                icon={CheckCircle}
                colorClass="text-green-500"
                bgClass="bg-green-500/10"
                delay={0.1}
            />
            <StatCard
                title="Failed Tests"
                value={stats.failedTests.toLocaleString()}
                subtitle={stats.executedTests > 0
                    ? `${Math.round((stats.failedTests / stats.executedTests) * 100)}% failure rate`
                    : 'No tests executed'}
                icon={XCircle}
                colorClass="text-red-500"
                bgClass="bg-red-500/10"
                delay={0.2}
            />
            <StatCard
                title="Skipped Tests"
                value={stats.skippedTests.toLocaleString()}
                subtitle={stats.totalTests > 0
                    ? `${Math.round((stats.skippedTests / stats.totalTests) * 100)}% of total`
                    : 'No tests'}
                icon={Clock}
                colorClass="text-orange-500"
                bgClass="bg-orange-500/10"
                delay={0.3}
            />
        </div>
    );
};
