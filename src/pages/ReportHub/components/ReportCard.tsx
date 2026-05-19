import React from 'react';
import { motion } from 'framer-motion';
import {
    Clock,
    CheckCircle,
    XCircle, ArrowRight,
    Activity,
    Box,
    CheckSquare,
    Square
} from 'lucide-react';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Report {
    project: string;
    name: string;
    date: string;
    runIndex: number;
    status: 'passed' | 'failed' | 'warning';
    tests: { total: number; passed: number; failed: number; skipped: number };
    duration: string;
    relativePath?: string;
}

interface ReportCardProps {
    report: Report;
    onClick: (reportName: string) => void;
    index?: number;
    isSelected?: boolean;
    isDisabled?: boolean;
    onToggleSelect?: (reportName: string) => void;
}

const getStatusColor = (status: string) => {
    switch (status) {
        case 'passed': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
        case 'failed': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
        case 'warning': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
        default: return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    }
};

const getStatusGradient = (status: string) => {
    switch (status) {
        case 'passed': return 'from-emerald-500/20 to-teal-500/5';
        case 'failed': return 'from-rose-500/20 to-orange-500/5';
        case 'warning': return 'from-amber-500/20 to-yellow-500/5';
        default: return 'from-slate-500/20 to-gray-500/5';
    }
};

export const ReportCard: React.FC<ReportCardProps> = ({ report, onClick, index = 0, isSelected = false, isDisabled = false, onToggleSelect }) => {
    const successRate = report.tests.total > 0
        ? Math.round((report.tests.passed / (report.tests.total - report.tests.skipped)) * 100) || 0
        : 0;

    const handleCheckboxClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onToggleSelect && !isDisabled) {
            if (onToggleSelect && !isDisabled) {
                onToggleSelect(report.relativePath || report.name);
            }
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            whileHover={{ y: -5, scale: 1.02 }}
            className="group relative"
        >
            <div
                onClick={() => onClick(report.name)}
                className={cn(
                    "relative h-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border rounded-xl overflow-hidden cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col",
                    isSelected
                        ? "border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/20 dark:ring-blue-400/20"
                        : "border-gray-200/50 dark:border-gray-700/50"
                )}
            >
                {/* Selection Checkbox */}
                {onToggleSelect && (
                    <div
                        onClick={handleCheckboxClick}
                        className={cn(
                            "absolute top-3 right-3 z-10 p-1 rounded-md transition-colors",
                            isDisabled
                                ? "cursor-not-allowed opacity-50"
                                : "hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                        )}
                    >
                        {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-blue-500 dark:text-blue-400" />
                        ) : (
                            <Square className={cn(
                                "w-5 h-5",
                                isDisabled
                                    ? "text-gray-300 dark:text-gray-700"
                                    : "text-gray-400 dark:text-gray-600 group-hover:text-gray-500 dark:group-hover:text-gray-400"
                            )} />
                        )}
                    </div>
                )}

                <div className="p-5 flex-1 flex flex-col gap-4">
                    {/* Header */}
                    <div className="flex justify-between items-start pr-8">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <Badge variant="outline" className="bg-white/50 dark:bg-black/20 backdrop-blur-sm border-gray-200 dark:border-gray-700 text-xs font-normal">
                                    <Box className="w-3 h-3 mr-1" />
                                    {report.project}
                                </Badge>
                                <span className="text-xs text-muted-foreground flex items-center">
                                    <Clock className="w-3 h-3 mr-1" />
                                    {!isNaN(new Date(report.date).getTime()) ? format(new Date(report.date), 'MMM dd') : 'Unknown Date'}
                                </span>
                            </div>
                            <h3 className="font-semibold text-lg text-gray-900 dark:text-gray-100 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                {report.name}
                            </h3>
                        </div>

                        <div className={cn("p-2 rounded-full", getStatusColor(report.status))}>
                            {report.status === 'passed' ? <CheckCircle className="w-5 h-5" /> :
                                report.status === 'failed' ? <XCircle className="w-5 h-5" /> :
                                    <Activity className="w-5 h-5" />}
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-4 gap-2 py-2">
                        <div className="bg-gray-50/50 dark:bg-slate-800/50 rounded-lg p-2 text-center border border-gray-100 dark:border-gray-800">
                            <div className="text-xs text-muted-foreground mb-1">Total</div>
                            <div className="font-semibold text-gray-900 dark:text-gray-100">{report.tests.total}</div>
                        </div>
                        <div className="bg-gray-50/50 dark:bg-slate-800/50 rounded-lg p-2 text-center border border-gray-100 dark:border-gray-800">
                            <div className="text-xs text-emerald-600 dark:text-emerald-400 mb-1">Passed</div>
                            <div className="font-semibold text-emerald-700 dark:text-emerald-300">{report.tests.passed}</div>
                        </div>
                        <div className="bg-gray-50/50 dark:bg-slate-800/50 rounded-lg p-2 text-center border border-gray-100 dark:border-gray-800">
                            <div className="text-xs text-rose-600 dark:text-rose-400 mb-1">Failed</div>
                            <div className="font-semibold text-rose-700 dark:text-rose-300">{report.tests.failed}</div>
                        </div>
                        <div className="bg-gray-50/50 dark:bg-slate-800/50 rounded-lg p-2 text-center border border-gray-100 dark:border-gray-800">
                            <div className="text-xs text-amber-600 dark:text-amber-400 mb-1">Skipped</div>
                            <div className="font-semibold text-amber-700 dark:text-amber-300">{report.tests.skipped}</div>
                        </div>
                    </div>

                    {/* Progress & Footer */}
                    <div className="mt-auto space-y-3">
                        <div className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                                <span className="text-muted-foreground">Success Rate</span>
                                <span className={cn("font-medium",
                                    successRate >= 90 ? "text-emerald-600" :
                                        successRate >= 70 ? "text-amber-600" : "text-rose-600"
                                )}>{successRate}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${successRate}%` }}
                                    transition={{ duration: 1, delay: 0.5 }}
                                    className={cn("h-full rounded-full",
                                        successRate >= 90 ? "bg-emerald-500" :
                                            successRate >= 70 ? "bg-amber-500" : "bg-rose-500"
                                    )}
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-muted-foreground font-mono bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">
                                {report.duration}
                            </span>

                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400 p-0 px-2"
                            >
                                View Report <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-1 transition-transform" />
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};
