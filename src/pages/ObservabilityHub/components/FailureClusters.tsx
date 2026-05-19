import React, { useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    Copy,
    Terminal,
    Search,
    ArrowRight,
    Flame,
    AlertCircle,
    Clock,
    TrendingUp,
    Zap,
    Shield,
    Activity,
    Lightbulb,
    Sparkles,
    Loader2,
    Repeat,
    CheckCircle2,
} from "lucide-react";
import { TestBehavior } from '@/types/behaviors';
import { analyzeFailurePatterns, FailurePattern } from '@/services/analysis/patternAnalysis';
import { cn } from '@/lib/utils';
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';
import { AttachmentGallery } from './AttachmentGallery';
import { AIAnalyzeButton } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIFailureAnalysis, type AITodaysFailuresBulkAnalysis } from '@/services/ai/observabilityAIService';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';

interface FailureClustersProps {
    tests: TestBehavior[];
}

export const FailureClusters: React.FC<FailureClustersProps> = ({ tests }) => {
    const [expandedPattern, setExpandedPattern] = useState<string | null>(null);
    const { configured: copilotReady } = useCopilotStatus();
    const [aiInsights, setAiInsights] = useState<Record<string, AIFailureAnalysis>>({});
    const [aiInsightDialogId, setAiInsightDialogId] = useState<string | null>(null);
    const [bulkPatternAnalysis, setBulkPatternAnalysis] = useState<AITodaysFailuresBulkAnalysis | null>(null);
    const [bulkPatternOpen, setBulkPatternOpen] = useState(false);
    const [isBulkAnalyzing, setIsBulkAnalyzing] = useState(false);

    const patterns = useMemo(() => analyzeFailurePatterns(tests), [tests]);

    const handleBulkPatternAnalyze = useCallback(async () => {
        if (isBulkAnalyzing) return;
        setIsBulkAnalyzing(true);
        try {
            const ai = getObservabilityAI();
            const condensed = patterns.map(p => ({
                signature: p.signature,
                count: p.count,
                impactLevel: p.impactLevel,
                lifecycle: p.lifecycle,
                affectedTests: p.tests.map(t => t.name),
                sampleError: p.tests[0]?.statusDetails?.message,
                sampleTrace: p.tests[0]?.statusDetails?.trace,
            }));
            const result = await ai.analyzeAllPatterns(condensed);
            setBulkPatternAnalysis(result);
            setBulkPatternOpen(true);
        } catch (err) {
            console.error('Bulk pattern analysis failed:', err);
        } finally {
            setIsBulkAnalyzing(false);
        }
    }, [patterns, isBulkAnalyzing]);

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
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 border-red-200/50 dark:border-red-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-red-800 dark:text-red-300 flex items-center gap-2">
                            <Flame className="h-4 w-4" />
                            Critical Patterns
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-700 dark:text-red-400">
                            {patterns.filter(p => p.impactLevel === 'critical').length}
                        </div>
                        <p className="text-xs text-red-600/80 mt-1">Require immediate attention</p>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-orange-50 to-yellow-50 dark:from-orange-950/20 dark:to-yellow-950/20 border-orange-200/50 dark:border-orange-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-orange-800 dark:text-orange-300 flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4" />
                            Unique Patterns
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                            {patterns.length}
                        </div>
                        <p className="text-xs text-orange-600/80 mt-1">Distinct error signatures</p>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 border-amber-200/50 dark:border-amber-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            Chronic Issues
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                            {patterns.filter(p => p.lifecycle === 'chronic').length}
                        </div>
                        <p className="text-xs text-amber-600/80 mt-1">Persisting &gt; 7 days</p>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 border-blue-200/50 dark:border-blue-900/30">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-blue-800 dark:text-blue-300 flex items-center gap-2">
                            <Activity className="h-4 w-4" />
                            Flaky Tests
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                            {patterns.filter(p => p.flakiness && ['flaky', 'highly-flaky'].includes(p.flakiness.level)).length}
                        </div>
                        <p className="text-xs text-blue-600/80 mt-1">Intermittent failures</p>
                    </CardContent>
                </Card>
            </div>

            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
                <CardHeader>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg">
                            <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div className="flex-1">
                            <CardTitle className="text-gray-900 dark:text-white">Failure Patterns</CardTitle>
                            <CardDescription className="text-gray-600 dark:text-gray-400">
                                {patterns.length} unique error signatures identified
                            </CardDescription>
                        </div>
                        {copilotReady && (
                            <div className="flex items-center gap-2">
                                {bulkPatternAnalysis && !isBulkAnalyzing && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1.5 border-purple-500/30 text-purple-600 dark:text-purple-400"
                                        onClick={() => setBulkPatternOpen(true)}
                                    >
                                        <Sparkles className="h-3.5 w-3.5" />
                                        View Analysis
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isBulkAnalyzing}
                                    onClick={handleBulkPatternAnalyze}
                                    className="gap-2 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                                >
                                    {isBulkAnalyzing ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Sparkles className="h-3.5 w-3.5" />
                                    )}
                                    {isBulkAnalyzing ? 'Analyzing…' : 'Analyze All Patterns'}
                                </Button>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border border-white/20 dark:border-gray-700/30">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-12"></TableHead>
                                    <TableHead>Error Pattern</TableHead>
                                    <TableHead>Impact</TableHead>
                                    <TableHead>Lifecycle</TableHead>
                                    <TableHead>Occurrences</TableHead>
                                    <TableHead>Affected Tests</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {patterns.map((pattern) => {
                                    // Helper function for impact badge
                                    const getImpactBadge = (level?: string, score?: number) => {
                                        if (!level) return null;
                                        const configs = {
                                            critical: { color: 'bg-red-500 text-white', icon: Flame },
                                            high: { color: 'bg-orange-500 text-white', icon: AlertCircle },
                                            medium: { color: 'bg-yellow-500 text-white', icon: Activity },
                                            low: { color: 'bg-blue-500 text-white', icon: Shield }
                                        };
                                        const config = configs[level as keyof typeof configs] || configs.low;
                                        const Icon = config.icon;
                                        return (
                                            <TooltipProvider>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Badge className={cn("font-semibold", config.color)}>
                                                            <Icon className="h-3 w-3 mr-1" />
                                                            {level}
                                                        </Badge>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>Impact Score: {score}/100</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        );
                                    };

                                    // Helper function for lifecycle badge
                                    const getLifecycleBadge = (lifecycle?: string) => {
                                        if (!lifecycle) return null;
                                        const configs = {
                                            new: { color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400', icon: Zap, label: 'New' },
                                            recurring: { color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400', icon: TrendingUp, label: 'Recurring' },
                                            chronic: { color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400', icon: Clock, label: 'Chronic' }
                                        };
                                        const config = configs[lifecycle as keyof typeof configs];
                                        if (!config) return null;
                                        const Icon = config.icon;
                                        return (
                                            <TooltipProvider>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Badge variant="outline" className={config.color}>
                                                            <Icon className="h-3 w-3 mr-1" />
                                                            {config.label}
                                                        </Badge>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>
                                                            {lifecycle === 'new' && 'Appeared in last 24 hours'}
                                                            {lifecycle === 'recurring' && 'Active for 1-7 days'}
                                                            {lifecycle === 'chronic' && 'Persisting for over 7 days'}
                                                        </p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        );
                                    };

                                    return (
                                    <React.Fragment key={pattern.id}>
                                        <TableRow
                                            key={pattern.id}
                                            className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b-2 border-slate-200 dark:border-slate-800"
                                            onClick={() => setExpandedPattern(expandedPattern === pattern.id ? null : pattern.id)}
                                        >
                                            <TableCell>
                                                {expandedPattern === pattern.id ? (
                                                    <ChevronUp className="h-5 w-5 text-slate-400" />
                                                ) : (
                                                    <ChevronDown className="h-5 w-5 text-slate-400 transition-transform duration-300" />
                                                )}
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                <div className="text-sm font-mono text-slate-700 dark:text-slate-300 truncate max-w-[400px]">
                                                    {pattern.signature}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {getImpactBadge(pattern.impactLevel, pattern.impactScore)}
                                            </TableCell>
                                            <TableCell>
                                                {getLifecycleBadge(pattern.lifecycle)}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        "font-medium",
                                                        pattern.count > 10
                                                            ? "bg-red-500/10 text-red-600 border-red-500/20"
                                                            : "bg-orange-500/10 text-orange-600 border-orange-500/20"
                                                    )}
                                                >
                                                    {pattern.count}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 font-medium">
                                                    {pattern.tests.length}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>

                                        {expandedPattern === pattern.id && (
                                            <TableRow key={`${pattern.id}-expanded`} className="bg-slate-50/50 dark:bg-slate-900/50">
                                                <TableCell colSpan={6} className="p-0">
                                                    <div className="p-6 space-y-6 animate-in slide-in-from-top-2">

                                                        {/* Flakiness & Impact Metrics */}
                                                        {pattern.flakiness && (
                                                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                                                <Card className="bg-white dark:bg-slate-800">
                                                                    <CardContent className="pt-4">
                                                                        <div className="text-xs text-muted-foreground mb-1">Failure Rate</div>
                                                                        <div className="text-2xl font-bold">{pattern.flakiness.failureRate}%</div>
                                                                        <div className="text-xs text-muted-foreground mt-1">
                                                                            {pattern.flakiness.totalRuns} total runs
                                                                        </div>
                                                                    </CardContent>
                                                                </Card>
                                                                <Card className="bg-white dark:bg-slate-800">
                                                                    <CardContent className="pt-4">
                                                                        <div className="text-xs text-muted-foreground mb-1">Consecutive Fails</div>
                                                                        <div className="text-2xl font-bold">{pattern.flakiness.consecutiveFailures}</div>
                                                                        <div className="text-xs text-muted-foreground mt-1">
                                                                            in a row
                                                                        </div>
                                                                    </CardContent>
                                                                </Card>
                                                                <Card className="bg-white dark:bg-slate-800">
                                                                    <CardContent className="pt-4">
                                                                        <div className="text-xs text-muted-foreground mb-1">Flakiness Level</div>
                                                                        <Badge className={cn(
                                                                            "mt-1",
                                                                            pattern.flakiness.level === 'highly-flaky' && "bg-red-500",
                                                                            pattern.flakiness.level === 'flaky' && "bg-orange-500",
                                                                            pattern.flakiness.level === 'intermittent' && "bg-yellow-500",
                                                                            pattern.flakiness.level === 'stable' && "bg-green-500"
                                                                        )}>
                                                                            {pattern.flakiness.level}
                                                                        </Badge>
                                                                    </CardContent>
                                                                </Card>
                                                                <Card className="bg-white dark:bg-slate-800">
                                                                    <CardContent className="pt-4">
                                                                        <div className="text-xs text-muted-foreground mb-1">Pattern</div>
                                                                        <div className="text-sm font-mono mt-1 flex gap-0.5">
                                                                            {pattern.flakiness.passFailPattern.split('').map((char, idx) => (
                                                                                <div
                                                                                    key={idx}
                                                                                    className={cn(
                                                                                        "w-3 h-6 rounded-sm",
                                                                                        char === 'P' && "bg-green-400",
                                                                                        char === 'F' && "bg-red-400",
                                                                                        char === 'S' && "bg-gray-300"
                                                                                    )}
                                                                                    title={char === 'P' ? 'Passed' : char === 'F' ? 'Failed' : 'Skipped'}
                                                                                />
                                                                            ))}
                                                                        </div>
                                                                        <div className="text-xs text-muted-foreground mt-1">last runs</div>
                                                                    </CardContent>
                                                                </Card>
                                                            </div>
                                                        )}

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                            <div>
                                                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                                                                    Error Pattern Analysis
                                                                </h4>
                                                                <ScrollArea className="h-[200px] w-full rounded-md border bg-slate-950 p-4">
                                                                    <pre className="text-xs font-mono whitespace-pre-wrap break-all">
                                                                        <span className="text-green-400">{pattern.signature}</span>
                                                                        {(() => {
                                                                            const trace = pattern.tests[0]?.statusDetails?.trace;
                                                                            if (!trace) return null;
                                                                            return (
                                                                                <>
                                                                                    {'\n\n'}
                                                                                    {trace.split(/\r?\n/).map((line, i) => {
                                                                                        const isAtLine = line.trim().startsWith('at ');
                                                                                        return (
                                                                                            <span
                                                                                                key={i}
                                                                                                className={isAtLine ? 'text-slate-400' : 'text-red-400'}
                                                                                            >
                                                                                                {line}{'\n'}
                                                                                            </span>
                                                                                        );
                                                                                    })}
                                                                                </>
                                                                            );
                                                                        })()}
                                                                    </pre>
                                                                </ScrollArea>
                                                                <div className="mt-2 flex gap-2">
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="text-xs"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            const repTest = pattern.tests[0];
                                                                            const text = [
                                                                                repTest?.statusDetails?.message,
                                                                                repTest?.statusDetails?.trace
                                                                            ].filter(Boolean).join('\n\n') || pattern.signature;
                                                                            navigator.clipboard.writeText(text);
                                                                        }}
                                                                    >
                                                                        <Copy className="h-3 w-3 mr-2" />
                                                                        Copy Error
                                                                    </Button>
                                                                    {copilotReady && !aiInsights[pattern.id] && (
                                                                        <AIAnalyzeButton
                                                                            label="Deep Root-Cause Analysis"
                                                                            disabled={!copilotReady}
                                                                            onAnalyze={async () => {
                                                                                const ai = getObservabilityAI();
                                                                                const result = await ai.analyzeFailureRootCause(pattern, pattern.rootCause);
                                                                                setAiInsights(prev => ({ ...prev, [pattern.id]: result }));
                                                                                setAiInsightDialogId(pattern.id);
                                                                            }}
                                                                        />
                                                                    )}
                                                                    {copilotReady && aiInsights[pattern.id] && (
                                                                        <Button
                                                                            variant="outline"
                                                                            size="sm"
                                                                            className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                                                                            onClick={(e) => { e.stopPropagation(); setAiInsightDialogId(pattern.id); }}
                                                                        >
                                                                            <Sparkles className="h-3 w-3" />
                                                                            View AI Analysis
                                                                        </Button>
                                                                    )}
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
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <div className="font-medium text-sm text-slate-700 dark:text-slate-200 break-words">
                                                                                            {test.name}
                                                                                        </div>
                                                                                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                                                                            <ArrowRight className="h-3 w-3" />
                                                                                            {test.suiteName?.split('/').pop() || test.packageName || '-'}
                                                                                        </div>
                                                                                    </div>
                                                                                    {test.occurrenceCount && test.occurrenceCount > 1 ? (
                                                                                        <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 shrink-0">
                                                                                            {test.occurrenceCount}x
                                                                                        </Badge>
                                                                                    ) : (
                                                                                        <span className="text-xs text-muted-foreground shrink-0">1x</span>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </ScrollArea>
                                                            </div>
                                                        </div>

                                                        {/* Attachments from first affected test */}
                                                        {pattern.tests[0] && (
                                                          <AttachmentGallery
                                                            attachments={pattern.tests[0].attachments}
                                                            project={pattern.tests[0].project}
                                                            folderName={pattern.tests[0].folderName}
                                                          />
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </React.Fragment>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* ─── Per-Pattern AI Analysis Dialog ────────────────────── */}
            {aiInsightDialogId && aiInsights[aiInsightDialogId] && (() => {
                const insight = aiInsights[aiInsightDialogId];
                const fixes = insight.suggestedFixes ?? [];
                const looksLikeCode = (s: string) => s.includes('\n') || s.includes('await ') || s.includes('page.') || s.includes('expect(');
                const codeSnippet = fixes.length > 0 && looksLikeCode(fixes[0]) ? fixes[0] : null;
                const textFixes = codeSnippet ? fixes.slice(1) : fixes;
                return (
                    <Dialog open={true} onOpenChange={(open) => { if (!open) setAiInsightDialogId(null); }}>
                        <DialogContent className="max-w-5xl w-[95vw] h-[82vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
                            <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                                <div className="flex items-center gap-3 pr-8">
                                    <div className="p-2 bg-purple-500/10 rounded-lg">
                                        <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                                            AI Root Cause Analysis
                                        </DialogTitle>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">
                                            {aiInsightDialogId}
                                        </p>
                                    </div>
                                    <div className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                                        insight.confidence === 'high' ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                                        insight.confidence === 'medium' ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400' :
                                        'bg-red-500/20 text-red-600 dark:text-red-400'
                                    }`}>
                                        {insight.confidence} confidence
                                    </div>
                                </div>
                            </DialogHeader>

                            <div className="flex flex-1 min-h-0 divide-x divide-slate-200 dark:divide-slate-800">
                                {/* Left — Analysis text */}
                                <ScrollArea className="flex-1 min-w-0">
                                    <div className="p-5 space-y-5">
                                        <div>
                                            <h3 className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2 flex items-center gap-1.5">
                                                <Flame className="h-3.5 w-3.5" />
                                                Root Cause
                                            </h3>
                                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{insight.rootCause}</p>
                                        </div>
                                        <Separator className="dark:bg-slate-800" />
                                        <div>
                                            <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                                                <AlertCircle className="h-3.5 w-3.5" />
                                                Explanation
                                            </h3>
                                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{insight.explanation}</p>
                                        </div>
                                        {textFixes.length > 0 && (
                                            <>
                                                <Separator className="dark:bg-slate-800" />
                                                <div>
                                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2 flex items-center gap-1.5">
                                                        <Zap className="h-3.5 w-3.5" />
                                                        Suggested Fixes
                                                    </h3>
                                                    <ul className="space-y-2">
                                                        {textFixes.map((fix, i) => (
                                                            <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex gap-2">
                                                                <span className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">•</span>
                                                                <span className="whitespace-pre-wrap">{fix}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </>
                                        )}
                                        {insight.preventionTips && insight.preventionTips.length > 0 && (
                                            <>
                                                <Separator className="dark:bg-slate-800" />
                                                <div>
                                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-green-600 dark:text-green-400 mb-2 flex items-center gap-1.5">
                                                        <Shield className="h-3.5 w-3.5" />
                                                        Prevention Tips
                                                    </h3>
                                                    <ul className="space-y-2">
                                                        {insight.preventionTips.map((tip, i) => (
                                                            <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex gap-2">
                                                                <span className="text-green-600 dark:text-green-400 shrink-0 mt-0.5">•</span>
                                                                <span>{tip}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </>
                                        )}
                                        <div className="flex items-center gap-1 pt-2">
                                            <Sparkles className="h-2.5 w-2.5 text-purple-500/40" />
                                            <span className="text-[10px] text-slate-400">Powered by GitHub Copilot</span>
                                        </div>
                                    </div>
                                </ScrollArea>

                                {/* Right — Code fix */}
                                <div className="flex flex-col w-[45%] min-w-0">
                                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-900/60 shrink-0">
                                        <span className="text-xs font-semibold text-violet-400 tracking-wide">Code Fix (Playwright TypeScript)</span>
                                        {codeSnippet && (
                                            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-slate-400 hover:text-slate-100"
                                                onClick={() => navigator.clipboard.writeText(codeSnippet)}>
                                                <Copy className="h-3 w-3 mr-1" />Copy
                                            </Button>
                                        )}
                                    </div>
                                    <ScrollArea className="flex-1 bg-slate-950">
                                        {codeSnippet ? (
                                            <pre className="p-4 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">{codeSnippet}</pre>
                                        ) : (
                                            <div className="h-full flex items-center justify-center p-8 text-center">
                                                <div>
                                                    <AlertCircle className="h-8 w-8 text-slate-600 mx-auto mb-2" />
                                                    <p className="text-sm text-slate-500">No code fix available for this pattern.</p>
                                                </div>
                                            </div>
                                        )}
                                    </ScrollArea>
                                </div>
                            </div>

                            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                                <Button variant="outline" size="sm" className="text-xs text-red-600 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950"
                                    onClick={() => {
                                        setAiInsights(prev => { const next = { ...prev }; delete next[aiInsightDialogId]; return next; });
                                        setAiInsightDialogId(null);
                                    }}>
                                    Dismiss Analysis
                                </Button>
                                <Button variant="outline" size="sm" className="text-xs" onClick={() => setAiInsightDialogId(null)}>Close</Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                );
            })()}

            {/* ─── Bulk Pattern Analysis Dialog ──────────────────────── */}
            {bulkPatternAnalysis && (
                <Dialog open={bulkPatternOpen} onOpenChange={setBulkPatternOpen}>
                    <DialogContent className="max-w-6xl w-[98vw] h-[90vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
                        <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                            <div className="flex items-center gap-3 pr-8">
                                <div className="p-2 bg-purple-500/10 rounded-lg">
                                    <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                </div>
                                <div>
                                    <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                                        Smart Pattern Analysis — AI Overview
                                    </DialogTitle>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        Consolidated analysis of {patterns.length} failure patterns with prioritized fixes
                                    </p>
                                </div>
                                <div className={`ml-auto px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                                    bulkPatternAnalysis.overallRisk === 'critical' ? 'bg-red-500/20 text-red-600 dark:text-red-400' :
                                    bulkPatternAnalysis.overallRisk === 'high' ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' :
                                    bulkPatternAnalysis.overallRisk === 'medium' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                                    'bg-green-500/20 text-green-600 dark:text-green-400'
                                }`}>
                                    {bulkPatternAnalysis.overallRisk.toUpperCase()} RISK
                                </div>
                            </div>
                        </DialogHeader>

                        <ScrollArea className="flex-1 min-h-0">
                            <div className="p-6 space-y-6">
                                <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/30 flex items-start gap-3">
                                    <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                                    <p className="text-sm text-purple-800 dark:text-purple-300 leading-relaxed">{bulkPatternAnalysis.summary}</p>
                                </div>

                                {bulkPatternAnalysis.failurePatterns.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2">
                                            <AlertTriangle className="h-4 w-4 text-red-500" />
                                            Analyzed Patterns ({bulkPatternAnalysis.failurePatterns.length})
                                        </h3>
                                        <div className="space-y-4">
                                            {bulkPatternAnalysis.failurePatterns.map((fp, idx) => (
                                                <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                                                    <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                                                        <div className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 px-2 py-0.5 rounded text-xs font-semibold shrink-0">{fp.count}x</div>
                                                        <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">{fp.pattern}</span>
                                                        <div className="ml-auto flex flex-wrap gap-1">
                                                            {fp.affectedTests.slice(0, 3).map((t, i) => (
                                                                <span key={i} className="text-[10px] px-1.5 py-0 border border-slate-300 dark:border-slate-700 text-slate-500 rounded">{t.length > 40 ? t.slice(-40) : t}</span>
                                                            ))}
                                                            {fp.affectedTests.length > 3 && <span className="text-[10px] text-slate-500">+{fp.affectedTests.length - 3} more</span>}
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                                                        <div className="p-4 space-y-3">
                                                            <div>
                                                                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Root Cause</h4>
                                                                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{fp.rootCause}</p>
                                                            </div>
                                                            <Separator className="dark:bg-slate-800" />
                                                            <div>
                                                                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">Recommended Fix</h4>
                                                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">{fp.fix}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <div className="flex items-center justify-between px-3 py-2 bg-slate-900/80 border-b border-slate-700 shrink-0">
                                                                <span className="text-xs font-semibold text-violet-400">Code Fix</span>
                                                                {fp.codeSnippet && (
                                                                    <Button variant="ghost" size="sm" className="h-5 px-2 text-[10px] text-slate-400 hover:text-slate-100"
                                                                        onClick={() => fp.codeSnippet && navigator.clipboard.writeText(fp.codeSnippet)}>
                                                                        <Copy className="h-3 w-3 mr-1" />Copy
                                                                    </Button>
                                                                )}
                                                            </div>
                                                            <div className="bg-slate-950 min-h-[120px] max-h-[280px] overflow-auto">
                                                                {fp.codeSnippet ? (
                                                                    <pre className="p-3 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">{fp.codeSnippet}</pre>
                                                                ) : (
                                                                    <div className="p-4 text-xs text-slate-500 italic">No code snippet available</div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {bulkPatternAnalysis.prioritizedActions.length > 0 && (
                                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                                            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                                                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                                    <TrendingUp className="h-4 w-4 text-orange-500" />Prioritized Actions
                                                </h3>
                                            </div>
                                            <div className="p-4 space-y-3">
                                                {bulkPatternAnalysis.prioritizedActions.map((action, i) => (
                                                    <div key={i} className="flex gap-3">
                                                        <span className={`text-[10px] h-5 px-1.5 rounded shrink-0 mt-0.5 font-semibold flex items-center ${
                                                            action.priority === 'immediate' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                                                            action.priority === 'high' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' :
                                                            action.priority === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                                            'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                        }`}>{action.priority}</span>
                                                        <div>
                                                            <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">{action.action}</p>
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{action.impact}</p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {bulkPatternAnalysis.healthRecommendations.length > 0 && (
                                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                                            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                                                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                                    <CheckCircle2 className="h-4 w-4 text-green-500" />Health Recommendations
                                                </h3>
                                            </div>
                                            <div className="p-4 space-y-2">
                                                {bulkPatternAnalysis.healthRecommendations.map((rec, i) => (
                                                    <div key={i} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
                                                        <span className="text-green-600 dark:text-green-400 shrink-0 mt-0.5">•</span>
                                                        <span>{rec}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </ScrollArea>

                        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                            <Button variant="outline" size="sm" className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400"
                                onClick={handleBulkPatternAnalyze} disabled={isBulkAnalyzing}>
                                {isBulkAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                                Re-analyze
                            </Button>
                            <Button variant="outline" size="sm" className="text-xs" onClick={() => setBulkPatternOpen(false)}>Close</Button>
                        </div>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
};
