import React, { useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';
import { Button } from "@/components/ui/button";
import { TestBehavior } from '@/types/behaviors';
import { cn } from '@/lib/utils';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import {
    getObservabilityAI,
    type AITagHealthSummary,
    type AITagAnalysis,
    type AITagCorrelation,
} from '@/services/ai/observabilityAIService';
import {
    Tag,
    AlertCircle,
    CheckCircle2,
    XCircle,
    Clock,
    ChevronDown,
    ChevronRight,
    ChevronLeft,
    Search,
    TrendingUp,
    BarChart3,
    Hash,
    Filter,
    Layers,
    Link2,
} from "lucide-react";

interface TagsAnalysisProps {
    tests: TestBehavior[];
}

interface TagStats {
    name: string;
    total: number;
    passed: number;
    failed: number;
    broken: number;
    skipped: number;
    passRate: number;
    failureRate: number;
    avgDuration: number;
    tests: TestBehavior[];
}

const HealthBadge = ({ passRate }: { passRate: number }) => {
    if (passRate >= 90) {
        return (
            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200 dark:border-green-800">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Healthy
            </Badge>
        );
    }
    if (passRate >= 70) {
        return (
            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800">
                <TrendingUp className="h-3 w-3 mr-1" />
                Good
            </Badge>
        );
    }
    if (passRate >= 50) {
        return (
            <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800">
                <AlertCircle className="h-3 w-3 mr-1" />
                At Risk
            </Badge>
        );
    }
    return (
        <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800">
            <XCircle className="h-3 w-3 mr-1" />
            Critical
        </Badge>
    );
};

const TagCard = ({ tag }: { tag: TagStats }) => {
    const isHealthy = tag.passRate >= 70;
    const borderColor = isHealthy
        ? "border-green-200 dark:border-green-800"
        : tag.passRate >= 50
            ? "border-orange-200 dark:border-orange-800"
            : "border-red-200 dark:border-red-800";

    return (
        <GlowingCard
            className={cn("bg-white dark:bg-slate-900", borderColor)}
            glowColor={isHealthy ? "green" : tag.passRate >= 50 ? "orange" : "red"}
        >
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className={cn(
                            "p-2 rounded-lg",
                            isHealthy ? "bg-green-500/10" : tag.passRate >= 50 ? "bg-orange-500/10" : "bg-red-500/10"
                        )}>
                            <Tag className={cn(
                                "h-4 w-4",
                                isHealthy ? "text-green-600 dark:text-green-400"
                                    : tag.passRate >= 50 ? "text-orange-600 dark:text-orange-400"
                                        : "text-red-600 dark:text-red-400"
                            )} />
                        </div>
                        <div>
                            <CardTitle className="text-base font-semibold tracking-wide">
                                {tag.name}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {tag.total} tests
                            </p>
                        </div>
                    </div>
                    <HealthBadge passRate={tag.passRate} />
                </div>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                            <span className="text-xs text-muted-foreground">Pass Rate</span>
                        </div>
                        <p className="text-lg font-bold text-green-600 dark:text-green-400">
                            {tag.passRate}%
                        </p>
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <XCircle className="h-3.5 w-3.5 text-red-500" />
                            <span className="text-xs text-muted-foreground">Failures</span>
                        </div>
                        <p className="text-lg font-bold text-red-600 dark:text-red-400">
                            {tag.failed + tag.broken}
                        </p>
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-blue-500" />
                            <span className="text-xs text-muted-foreground">Avg Time</span>
                        </div>
                        <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                            {(tag.avgDuration / 1000).toFixed(1)}s
                        </p>
                    </div>
                </div>

                {/* Status Breakdown Bar */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-muted-foreground">Status Distribution</span>
                        <span className="font-mono font-bold">{tag.passed}/{tag.total} passed</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                        {tag.passed > 0 && (
                            <div
                                className="h-full bg-green-500 transition-all duration-500"
                                style={{ width: `${(tag.passed / tag.total) * 100}%` }}
                            />
                        )}
                        {tag.failed > 0 && (
                            <div
                                className="h-full bg-red-500 transition-all duration-500"
                                style={{ width: `${(tag.failed / tag.total) * 100}%` }}
                            />
                        )}
                        {tag.broken > 0 && (
                            <div
                                className="h-full bg-orange-500 transition-all duration-500"
                                style={{ width: `${(tag.broken / tag.total) * 100}%` }}
                            />
                        )}
                        {tag.skipped > 0 && (
                            <div
                                className="h-full bg-slate-400 transition-all duration-500"
                                style={{ width: `${(tag.skipped / tag.total) * 100}%` }}
                            />
                        )}
                    </div>
                </div>
            </CardContent>
        </GlowingCard>
    );
};

function analyzeTagStats(tests: TestBehavior[]): TagStats[] {
    const tagMap = new Map<string, TestBehavior[]>();

    for (const test of tests) {
        const tags = test.tags && test.tags.length > 0 ? test.tags : ['Untagged'];
        for (const tag of tags) {
            const normalized = tag.trim();
            if (!normalized) continue;
            if (!tagMap.has(normalized)) {
                tagMap.set(normalized, []);
            }
            tagMap.get(normalized)!.push(test);
        }
    }

    const stats: TagStats[] = [];
    for (const [name, tagTests] of tagMap.entries()) {
        const passed = tagTests.filter(t => t.status === 'passed').length;
        const failed = tagTests.filter(t => t.status === 'failed').length;
        const broken = tagTests.filter(t => t.status === 'broken').length;
        const skipped = tagTests.filter(t => t.status === 'skipped').length;
        const total = tagTests.length;
        const executed = total - skipped;
        const passRate = executed > 0 ? Math.round((passed / executed) * 100) : 0;
        const failureRate = executed > 0 ? Math.round(((failed + broken) / executed) * 100) : 0;
        const avgDuration = tagTests.reduce((sum, t) => sum + (t.duration || 0), 0) / (total || 1);

        stats.push({
            name,
            total,
            passed,
            failed,
            broken,
            skipped,
            passRate,
            failureRate,
            avgDuration,
            tests: tagTests,
        });
    }

    return stats.sort((a, b) => b.total - a.total);
}

/** Compute co-occurring tag pairs on failed tests for correlation analysis */
function computeTagCorrelations(tests: TestBehavior[]) {
    const failedTests = tests.filter(t => (t.status === 'failed' || t.status === 'broken') && t.tags && t.tags.length >= 2);
    const pairMap = new Map<string, { failCount: number; totalCount: number; errors: string[] }>();

    // Count co-occurrences on failed tests
    for (const test of failedTests) {
        const tags = [...new Set(test.tags!.map(t => t.trim()).filter(Boolean))].sort();
        for (let i = 0; i < tags.length; i++) {
            for (let j = i + 1; j < tags.length; j++) {
                const key = `${tags[i]} + ${tags[j]}`;
                const entry = pairMap.get(key) || { failCount: 0, totalCount: 0, errors: [] };
                entry.failCount++;
                if (test.statusDetails?.message && entry.errors.length < 3) {
                    entry.errors.push(test.statusDetails.message.split('\n')[0] || '');
                }
                pairMap.set(key, entry);
            }
        }
    }

    // Also count total co-occurrences (including passed) for rate calculation
    const allWithTags = tests.filter(t => t.tags && t.tags.length >= 2);
    for (const test of allWithTags) {
        const tags = [...new Set(test.tags!.map(t => t.trim()).filter(Boolean))].sort();
        for (let i = 0; i < tags.length; i++) {
            for (let j = i + 1; j < tags.length; j++) {
                const key = `${tags[i]} + ${tags[j]}`;
                const entry = pairMap.get(key);
                if (entry) entry.totalCount++;
            }
        }
    }

    return Array.from(pairMap.entries())
        .map(([tagPair, data]) => ({
            tagPair,
            failCount: data.failCount,
            totalCount: data.totalCount,
            failRate: data.totalCount > 0 ? Math.round((data.failCount / data.totalCount) * 100) : 0,
            sampleErrors: data.errors,
        }))
        .filter(c => c.failCount >= 2)
        .sort((a, b) => b.failCount - a.failCount);
}

export const TagsAnalysis: React.FC<TagsAnalysisProps> = ({ tests }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedTag, setExpandedTag] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<'count' | 'passRate' | 'failures'>('count');
    const [failurePage, setFailurePage] = useState(1);
    const failurePageSize = 5;

    // AI state
    const { configured: copilotReady } = useCopilotStatus();
    const [tagHealthInsight, setTagHealthInsight] = useState<AITagHealthSummary | null>(null);
    const [perTagInsights, setPerTagInsights] = useState<Record<string, AITagAnalysis>>({});
    const [correlationInsight, setCorrelationInsight] = useState<AITagCorrelation | null>(null);

    const tagStats = useMemo(() => analyzeTagStats(tests), [tests]);

    const filteredTags = useMemo(() => {
        let filtered = tagStats;
        if (searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            filtered = filtered.filter(t => t.name.toLowerCase().includes(searchLower));
        }
        if (sortBy === 'passRate') {
            filtered = [...filtered].sort((a, b) => a.passRate - b.passRate);
        } else if (sortBy === 'failures') {
            filtered = [...filtered].sort((a, b) => (b.failed + b.broken) - (a.failed + a.broken));
        }
        return filtered;
    }, [tagStats, searchTerm, sortBy]);

    // Summary stats
    const summary = useMemo(() => {
        const totalUniqueTags = tagStats.length;
        const criticalTags = tagStats.filter(t => t.passRate < 50 && (t.total - t.skipped) > 0);
        const healthyTags = tagStats.filter(t => t.passRate >= 90 && (t.total - t.skipped) > 0);
        const mostUsedTag = tagStats[0];
        const worstTag = [...tagStats].filter(t => (t.total - t.skipped) > 0).sort((a, b) => a.passRate - b.passRate)[0];
        return { totalUniqueTags, criticalTags, healthyTags, mostUsedTag, worstTag };
    }, [tagStats]);

    // Tag correlations (pre-computed client side)
    const tagCorrelations = useMemo(() => computeTagCorrelations(tests), [tests]);

    // AI handlers
    const handleTagHealthAnalysis = useCallback(async () => {
        const ai = getObservabilityAI();
        const stats = tagStats.map(t => ({
            name: t.name, total: t.total, passed: t.passed, failed: t.failed,
            broken: t.broken, skipped: t.skipped, passRate: t.passRate, avgDuration: t.avgDuration,
        }));
        const result = await ai.analyzeTagHealth(stats);
        setTagHealthInsight(result);
    }, [tagStats]);

    const handlePerTagAnalysis = useCallback(async (tagName: string, failedTests: TestBehavior[]) => {
        const ai = getObservabilityAI();
        const result = await ai.analyzeTagFailures(tagName, failedTests);
        setPerTagInsights(prev => ({ ...prev, [tagName]: result }));
    }, []);

    const handleCorrelationAnalysis = useCallback(async () => {
        const ai = getObservabilityAI();
        const result = await ai.analyzeTagCorrelations(tagCorrelations);
        setCorrelationInsight(result);
    }, [tagCorrelations]);

    // Top 8 tags for cards
    const topTags = filteredTags.slice(0, 8);
    // Remaining tags for the table
    const remainingTags = filteredTags;

    if (tests.length === 0) {
        return (
            <div className="text-center p-12">
                <Layers className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-muted-foreground">No test data available for tag analysis.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Summary Stats Row */}
            <div className="flex items-center justify-between gap-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1">
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardContent className="pt-4 pb-4 px-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-blue-500/10">
                                <Hash className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Unique Tags</p>
                                <p className="text-2xl font-bold">{summary.totalUniqueTags}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardContent className="pt-4 pb-4 px-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-green-500/10">
                                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Healthy Tags</p>
                                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{summary.healthyTags.length}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardContent className="pt-4 pb-4 px-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-red-500/10">
                                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Critical Tags</p>
                                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{summary.criticalTags.length}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardContent className="pt-4 pb-4 px-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-purple-500/10">
                                <BarChart3 className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Most Used</p>
                                <p className="text-sm font-bold truncate max-w-[120px]">{summary.mostUsedTag?.name || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground">{summary.mostUsedTag?.total || 0} tests</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                </div>
                {/* AI Tag Health Summary Button */}
                {copilotReady && (
                    <div className="shrink-0 self-start pt-1">
                        <AIAnalyzeButton
                            label="AI Tag Health"
                            onAnalyze={handleTagHealthAnalysis}
                            size="sm"
                        />
                    </div>
                )}
            </div>

            {/* AI Tag Health Insight Panel */}
            {tagHealthInsight && (
                <AIInsightPanel
                    title="AI Tag Health Summary"
                    content={tagHealthInsight.overallInsight}
                    confidence={tagHealthInsight.trendDirection === 'improving' ? 'high' : tagHealthInsight.trendDirection === 'stable' ? 'medium' : 'low'}
                    items={tagHealthInsight.recommendations}
                    itemsLabel="Recommendations"
                    secondaryItems={tagHealthInsight.criticalTags.map(t => ({ label: t.name, value: t.reason }))}
                    secondaryLabel="Critical Tags"
                    onDismiss={() => setTagHealthInsight(null)}
                />
            )}

            {/* Critical Tags Alert */}
            {summary.criticalTags.length > 0 && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 rounded-xl p-4 flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <div>
                        <h4 className="font-semibold text-red-900 dark:text-red-300 text-sm">Critical Tag Issues</h4>
                        <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                            {summary.criticalTags.length} tag{summary.criticalTags.length > 1 ? 's' : ''} with pass rate below 50%: {' '}
                            <span className="font-medium">{summary.criticalTags.slice(0, 5).map(t => t.name).join(', ')}{summary.criticalTags.length > 5 ? ` and ${summary.criticalTags.length - 5} more` : ''}</span>
                        </p>
                    </div>
                </div>
            )}

            {/* Search and Sort Controls */}
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search tags..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="pl-9 bg-white dark:bg-slate-900"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Sort:</span>
                    {(['count', 'passRate', 'failures'] as const).map(option => (
                        <button
                            key={option}
                            onClick={() => setSortBy(option)}
                            className={cn(
                                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                                sortBy === option
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-slate-100 dark:bg-slate-800 text-muted-foreground hover:bg-slate-200 dark:hover:bg-slate-700"
                            )}
                        >
                            {option === 'count' ? 'Test Count' : option === 'passRate' ? 'Pass Rate' : 'Failures'}
                        </button>
                    ))}
                </div>
            </div>

            {/* Top Tag Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {topTags.map(tag => (
                    <TagCard key={tag.name} tag={tag} />
                ))}
            </div>

            {/* Full Tag Comparison Table */}
            <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="blue">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Tag className="h-5 w-5" />
                                Tag Comparison
                            </CardTitle>
                            <CardDescription>
                                Side-by-side metrics across all test tags ({filteredTags.length} tags)
                            </CardDescription>
                        </div>
                        {copilotReady && tagCorrelations.length > 0 && (
                            <AIAnalyzeButton
                                label="AI Correlations"
                                onAnalyze={handleCorrelationAnalysis}
                                size="sm"
                            />
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    <ScrollArea className="w-full max-h-[500px]">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[180px] sticky top-0 bg-white dark:bg-slate-900">Tag</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Total</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Passed</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Failed</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Skipped</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Pass Rate</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Avg Duration</TableHead>
                                    <TableHead className="text-center sticky top-0 bg-white dark:bg-slate-900">Health</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {remainingTags.map(tag => {
                                    const passRateColor = tag.passRate >= 90
                                        ? "text-green-600 dark:text-green-400 font-bold"
                                        : tag.passRate >= 70
                                            ? "text-blue-600 dark:text-blue-400"
                                            : tag.passRate >= 50
                                                ? "text-orange-600 dark:text-orange-400"
                                                : "text-red-600 dark:text-red-400 font-bold";

                                    return (
                                        <TableRow key={tag.name}>
                                            <TableCell className="font-medium">
                                                <div className="flex items-center gap-2">
                                                    <Tag className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                    <span className="truncate max-w-[140px]">{tag.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center font-mono text-sm">{tag.total}</TableCell>
                                            <TableCell className="text-center font-mono text-sm text-green-600 dark:text-green-400">{tag.passed}</TableCell>
                                            <TableCell className="text-center font-mono text-sm text-red-600 dark:text-red-400">{tag.failed + tag.broken}</TableCell>
                                            <TableCell className="text-center font-mono text-sm text-slate-500">{tag.skipped}</TableCell>
                                            <TableCell className={cn("text-center font-mono text-sm", passRateColor)}>{tag.passRate}%</TableCell>
                                            <TableCell className="text-center font-mono text-sm">{(tag.avgDuration / 1000).toFixed(1)}s</TableCell>
                                            <TableCell className="text-center">
                                                <HealthBadge passRate={tag.passRate} />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                </CardContent>
            </GlowingCard>

            {/* AI Tag Correlation Insight Panel */}
            {correlationInsight && (
                <AIInsightPanel
                    title="AI Tag Correlation Analysis"
                    content={correlationInsight.narrative}
                    confidence={
                        correlationInsight.correlations.some(c => c.severity === 'critical') ? 'high'
                            : correlationInsight.correlations.some(c => c.severity === 'high') ? 'medium'
                                : 'low'
                    }
                    items={correlationInsight.correlations.map(c => ({
                        label: c.tags.join(' + '),
                        value: `${c.pattern} — ${c.likelyCause} (${c.severity})`,
                    }))}
                    itemsLabel="Correlated Tag Patterns"
                    secondaryItems={correlationInsight.actionItems}
                    secondaryLabel="Action Items"
                    onDismiss={() => setCorrelationInsight(null)}
                />
            )}

            {/* Failures by Tag (Expandable) */}
            <GlowingCard className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" glowColor="red">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <XCircle className="h-5 w-5 text-red-500" />
                        Tag-Specific Failures
                    </CardTitle>
                    <CardDescription>Most common failures grouped by tag</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {(() => {
                            const failingTags = filteredTags.filter(tag => (tag.failed + tag.broken) > 0);
                            const totalFailurePages = Math.ceil(failingTags.length / failurePageSize);
                            const paginatedTags = failingTags.slice((failurePage - 1) * failurePageSize, failurePage * failurePageSize);

                            if (failingTags.length === 0) {
                                return (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
                                        <p>No failures detected across any tag</p>
                                    </div>
                                );
                            }

                            return (
                                <>
                                    {paginatedTags.map(tag => {
                                const isExpanded = expandedTag === tag.name;
                                const failedTests = tag.tests.filter(t => t.status === 'failed' || t.status === 'broken');

                                return (
                                    <div key={tag.name} className="border border-slate-200 dark:border-slate-800 rounded-lg">
                                        <button
                                            onClick={() => setExpandedTag(isExpanded ? null : tag.name)}
                                            className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors rounded-lg"
                                        >
                                            <div className="flex items-center gap-3">
                                                {isExpanded ? (
                                                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                                ) : (
                                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                )}
                                                <Tag className="h-4 w-4 text-muted-foreground" />
                                                <span className="font-semibold text-sm">{tag.name}</span>
                                                <Badge variant="destructive" className="text-xs">
                                                    {tag.failed + tag.broken} failure{(tag.failed + tag.broken) > 1 ? 's' : ''}
                                                </Badge>
                                                <Badge variant="outline" className="text-xs">
                                                    {tag.passRate}% pass rate
                                                </Badge>
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                Click to {isExpanded ? 'collapse' : 'expand'}
                                            </div>
                                        </button>

                                        {isExpanded && (
                                            <div className="px-4 pb-4 space-y-2">
                                                {/* AI Deep Analyze Button for this tag */}
                                                {copilotReady && !perTagInsights[tag.name] && failedTests.length > 0 && (
                                                    <div className="flex justify-end mb-2">
                                                        <AIAnalyzeButton
                                                            label="AI Deep Analyze"
                                                            onAnalyze={async () => handlePerTagAnalysis(tag.name, failedTests)}
                                                            size="sm"
                                                        />
                                                    </div>
                                                )}
                                                {/* AI Insight Panel for this tag */}
                                                {copilotReady && perTagInsights[tag.name] && (
                                                    <AIInsightPanel
                                                        title={`AI Analysis: ${perTagInsights[tag.name].rootCause}`}
                                                        content={perTagInsights[tag.name].explanation}
                                                        confidence={perTagInsights[tag.name].confidence}
                                                        items={perTagInsights[tag.name].suggestedFixes}
                                                        itemsLabel="Suggested Fixes"
                                                        secondaryItems={perTagInsights[tag.name].affectedAreas}
                                                        secondaryLabel="Affected Areas"
                                                        onDismiss={() => setPerTagInsights(prev => {
                                                            const next = { ...prev };
                                                            delete next[tag.name];
                                                            return next;
                                                        })}
                                                    />
                                                )}
                                                {failedTests.slice(0, 10).map((test, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700"
                                                    >
                                                        <div className="flex items-start justify-between gap-3 mb-1">
                                                            <div className="flex-1">
                                                                <p className="font-medium text-sm mb-1">{test.name}</p>
                                                                {test.statusDetails?.message && (
                                                                    <p className="text-xs text-muted-foreground line-clamp-2">
                                                                        {test.statusDetails.message}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <Badge variant={test.status === 'broken' ? 'outline' : 'destructive'} className="shrink-0 text-xs">
                                                                {test.status}
                                                            </Badge>
                                                        </div>
                                                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                                                            <span className="flex items-center gap-1">
                                                                <Clock className="h-3 w-3" />
                                                                {(test.duration / 1000).toFixed(1)}s
                                                            </span>
                                                            {test.suiteName && (
                                                                <span className="truncate max-w-[200px]">Suite: {test.suiteName}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                                {failedTests.length > 10 && (
                                                    <p className="text-xs text-muted-foreground text-center py-2">
                                                        And {failedTests.length - 10} more failed tests...
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}

                                    {/* Pagination Controls */}
                                    {totalFailurePages > 1 && (
                                        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                                            <p className="text-xs text-muted-foreground">
                                                Showing {((failurePage - 1) * failurePageSize) + 1}–{Math.min(failurePage * failurePageSize, failingTags.length)} of {failingTags.length} failing tags
                                            </p>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                    disabled={failurePage <= 1}
                                                    onClick={() => { setFailurePage(p => p - 1); setExpandedTag(null); }}
                                                >
                                                    <ChevronLeft className="h-4 w-4" />
                                                </Button>
                                                <span className="text-xs text-muted-foreground min-w-[80px] text-center">
                                                    Page {failurePage} of {totalFailurePages}
                                                </span>
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-8 w-8"
                                                    disabled={failurePage >= totalFailurePages}
                                                    onClick={() => { setFailurePage(p => p + 1); setExpandedTag(null); }}
                                                >
                                                    <ChevronRight className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </>
                            );
                        })()}
                    </div>
                </CardContent>
            </GlowingCard>
        </div>
    );
};
