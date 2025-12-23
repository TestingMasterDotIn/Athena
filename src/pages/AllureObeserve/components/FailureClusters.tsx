import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    Copy,
    Terminal,
    Search,
    ArrowRight
} from "lucide-react";
import { TestBehavior } from '@/types/behaviors';
import { analyzeFailurePatterns, FailurePattern } from '@/services/analysis/patternAnalysis';
import { cn } from '@/lib/utils';
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';

interface FailureClustersProps {
    tests: TestBehavior[];
}

export const FailureClusters: React.FC<FailureClustersProps> = ({ tests }) => {
    const [expandedPattern, setExpandedPattern] = useState<string | null>(null);

    const patterns = useMemo(() => {
        return analyzeFailurePatterns(tests);
    }, [tests]);

    if (patterns.length === 0) {
        return (
            <div className="text-center p-8 text-gray-500">
                <div className="inline-flex p-3 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
                    <Terminal className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-lg font-medium">No Failure Patterns Detected</h3>
                <p className="text-sm mt-1">Great job! All tests are passing or no error messages were found.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 border-red-200/50 dark:border-red-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-red-800 dark:text-red-300">Total Failures</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-700 dark:text-red-400">
                            {tests.filter(t => ['failed', 'broken'].includes(t.status)).length}
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-orange-50 to-yellow-50 dark:from-orange-950/20 dark:to-yellow-950/20 border-orange-200/50 dark:border-orange-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-orange-800 dark:text-orange-300">Unique Patterns</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                            {patterns.length}
                        </div>
                        <p className="text-xs text-orange-600/80 mt-1">Distinct error signatures</p>
                    </CardContent>
                </Card>
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Top Offender</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {patterns[0]?.signature.substring(0, 30)}...
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            Affects {patterns[0]?.count} tests ({Math.round(patterns[0]?.count / tests.length * 100)}%)
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="space-y-4">
                {patterns.map((pattern) => (
                    <GlowingCard
                        key={pattern.id}
                        glowColor={pattern.count > 5 ? "red" : "orange"}
                        className={cn(
                            "transition-all duration-300 overflow-hidden",
                            expandedPattern === pattern.id ? "ring-2 ring-blue-500/20" : ""
                        )}
                    >
                        <div
                            className="p-4 cursor-pointer"
                            onClick={() => setExpandedPattern(expandedPattern === pattern.id ? null : pattern.id)}
                        >
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Badge variant="outline" className={cn(
                                            "font-mono text-xs",
                                            pattern.count > 10 ? "bg-red-100 text-red-700 border-red-200" : "bg-orange-100 text-orange-700 border-orange-200"
                                        )}>
                                            {pattern.count} occurrences
                                        </Badge>
                                        <span className="text-xs text-muted-foreground font-mono">
                                            ID: {pattern.id.substring(0, 8)}
                                        </span>
                                    </div>
                                    <code className="text-sm font-mono text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-900/50 px-2 py-1 rounded block truncate">
                                        {pattern.signature}
                                    </code>
                                </div>
                                <Button variant="ghost" size="icon" className="shrink-0">
                                    {expandedPattern === pattern.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>

                        {expandedPattern === pattern.id && (
                            <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/20 p-4 animate-in slide-in-from-top-2 focus-within:ring-0">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                                            Error Pattern Analysis
                                        </h4>
                                        <ScrollArea className="h-[200px] w-full rounded-md border bg-slate-950 p-4">
                                            <pre className="text-xs font-mono text-green-400 whitespace-pre-wrap break-all">
                                                {pattern.signature}
                                            </pre>
                                        </ScrollArea>
                                        <div className="mt-2 flex gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="text-xs"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigator.clipboard.writeText(pattern.signature);
                                                }}
                                            >
                                                <Copy className="h-3 w-3 mr-2" />
                                                Copy Signature
                                            </Button>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                                            Affected Tests ({pattern.tests.length})
                                        </h4>
                                        <ScrollArea className="h-[240px] w-full pr-4">
                                            <div className="space-y-2">
                                                {pattern.tests.map((test, idx) => (
                                                    <div
                                                        key={`${test.uid}-${idx}`}
                                                        className="p-3 rounded-lg border bg-white dark:bg-slate-800 hover:border-blue-300 transition-colors group"
                                                    >
                                                        <div className="flex items-start justify-between">
                                                            <div>
                                                                <div className="font-medium text-sm text-slate-700 dark:text-slate-200">
                                                                    {test.name}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                                                    <ArrowRight className="h-3 w-3" />
                                                                    {[test.packageName, test.suiteName].filter(Boolean).join(' > ')}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </ScrollArea>
                                    </div>
                                </div>
                            </div>
                        )}
                    </GlowingCard>
                ))}
            </div>
        </div>
    );
};
