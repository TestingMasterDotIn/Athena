import React, { useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  Clock,
  CheckCircle2,
  XCircle,
  Activity,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Sparkles,
  Copy,
  AlertCircle,
  Zap,
} from "lucide-react";
import { isSameDay, format, formatDistanceToNow } from 'date-fns';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  Scatter,
  ScatterChart,
  ZAxis,
  ComposedChart,
  Bar,
  Cell,
  Dot,
} from 'recharts';

import { TestBehavior, FlakyTest } from '@/types/behaviors';
import { useData } from '@/context/DataContext';
import { cn } from '@/lib/utils';
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { AttachmentGallery } from './AttachmentGallery';
import { AIAnalyzeButton } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIFlakyInsight, type AITodaysFailuresBulkAnalysis } from '@/services/ai/observabilityAIService';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';

interface TodaysFlakyProps {
  flakyTests: FlakyTest[];
  testGroups: Map<string, TestBehavior[]>;
}

interface EnrichedFlaky {
  flakyTest: FlakyTest;
  todaysRuns: TestBehavior[];
  todaysPassCount: number;
  todaysFailCount: number;
  todaysRetries: number;
  todaysFlakinessScore: number;
  history: Array<{ runId: string; status: string; date: Date; retryCount: number; duration: number; dateLabel: string }>;
  avgDuration: number;
}

const STATUS_COLORS: Record<string, string> = {
  passed: '#22c55e',
  failed: '#ef4444',
  broken: '#f97316',
  skipped: '#94a3b8',
};

export const TodaysFlaky: React.FC<TodaysFlakyProps> = ({ flakyTests, testGroups }) => {
  const { projectFilter } = useData();
  const { configured: copilotReady } = useCopilotStatus();
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [aiFlakyInsights, setAiFlakyInsights] = useState<Record<string, AIFlakyInsight>>({});
  const [flakyInsightDialogKey, setFlakyInsightDialogKey] = useState<string | null>(null);
  const [bulkFlakyAnalysis, setBulkFlakyAnalysis] = useState<AITodaysFailuresBulkAnalysis | null>(null);
  const [bulkFlakyOpen, setBulkFlakyOpen] = useState(false);
  const [isBulkAnalyzing, setIsBulkAnalyzing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const itemsPerPage = 10;
  const today = useMemo(() => new Date(), []);

  // Get tests that exhibited flaky behavior specifically TODAY
  const enrichedFlaky = useMemo((): EnrichedFlaky[] => {
    const todaysFlaky: EnrichedFlaky[] = [];

    // Instead of iterating only historically-flaky tests, check ALL test groups
    // for flaky behavior in today's executions specifically
    testGroups.forEach((allRuns, testName) => {
      const todaysRuns = allRuns.filter(test => {
        if (!test.time?.start) return false;
        return isSameDay(new Date(test.time.start), today);
      });

      if (todaysRuns.length === 0) return; // Skip if no runs today

      // Check if TODAY's runs show flaky behavior:
      // 1. Any of today's executions is marked flaky by the parser
      const hasTodayParserFlaky = todaysRuns.some(t => t.flaky === true);

      // 2. Today's runs have both pass and fail results (counting retry attempts too)
      // A test that failed 2x then passed on 3rd attempt has retryAttempts:[failed,failed] + status:passed
      let todaysPassCount = 0;
      let todaysFailCount = 0;
      todaysRuns.forEach(t => {
        if (t.retryAttempts && t.retryAttempts.length > 0) {
          // retryAttempts contains ALL attempts including the final one — count them directly
          t.retryAttempts.forEach(a => {
            if (a.status === 'passed') todaysPassCount++;
            else if (a.status === 'failed' || a.status === 'broken') todaysFailCount++;
          });
        } else {
          // No retry data — use only the final status
          if (t.status === 'passed') todaysPassCount++;
          else if (t.status === 'failed' || t.status === 'broken') todaysFailCount++;
        }
      });
      const hasMixedResults = todaysPassCount > 0 && todaysFailCount > 0;

      // 3. Today's runs have retries with mixed statuses
      let hasRetryFlakiness = false;
      todaysRuns.forEach(t => {
        if (t.retryAttempts && t.retryAttempts.length > 0) {
          const attemptStatuses = new Set(t.retryAttempts.map(a => a.status === 'broken' ? 'failed' : a.status));
          attemptStatuses.add(t.status === 'broken' ? 'failed' : t.status);
          if (attemptStatuses.has('passed') && attemptStatuses.has('failed')) {
            hasRetryFlakiness = true;
          }
        }
      });

      // Only include if today's runs are actually flaky
      if (!hasTodayParserFlaky && !hasMixedResults && !hasRetryFlakiness) return;

      const todaysRetries = todaysRuns.reduce((sum, t) => sum + (t.retryCount || 0), 0);

      // Calculate today's flakiness score
      // totalExecutions = actual number of attempts (retryAttempts already includes all attempts incl. final)
      const totalExecutions = todaysRuns.reduce((sum, t) => {
        if (t.retryAttempts && t.retryAttempts.length > 0) return sum + t.retryAttempts.length;
        return sum + 1 + (t.retryCount || 0);
      }, 0);
      const baseFlakiness = totalExecutions > 0 ? Math.min(todaysPassCount, todaysFailCount) / totalExecutions : 0;
      const avgRetries = todaysRuns.length > 0 ? todaysRetries / todaysRuns.length : 0;
      const retryFactor = Math.min(avgRetries * 0.15, 0.3);
      const todaysFlakinessScore = baseFlakiness > 0
        ? Math.min(baseFlakiness + retryFactor, 1.0)
        : Math.min(retryFactor + 0.1, 1.0); // Minimum score for parser-flagged flaky

      // Find existing flakyTest entry or build one
      const existingFlakyTest = flakyTests.find(ft => ft.testName === testName);
      let overallPassCount = 0;
      let overallFailCount = 0;
      allRuns.forEach(t => {
        if (t.retryAttempts && t.retryAttempts.length > 0) {
          t.retryAttempts.forEach(a => {
            if (a.status === 'passed') overallPassCount++;
            else if (a.status === 'failed' || a.status === 'broken') overallFailCount++;
          });
        } else {
          if (t.status === 'passed') overallPassCount++;
          else if (t.status === 'failed' || t.status === 'broken') overallFailCount++;
        }
      });
      const overallRetries = allRuns.reduce((sum, t) => sum + (t.retryCount || 0), 0);
      const overallTotalExecutions = allRuns.reduce((sum, t) => {
        if (t.retryAttempts && t.retryAttempts.length > 0) return sum + t.retryAttempts.length;
        return sum + 1 + (t.retryCount || 0);
      }, 0);

      const flakyTestEntry: FlakyTest = existingFlakyTest || {
        testName,
        passCount: overallPassCount,
        failCount: overallFailCount,
        flakinessScore: todaysFlakinessScore,
        lastExecution: new Date(),
        totalRetries: overallRetries,
        totalExecutions: overallTotalExecutions,
      };

      // Build history with duration
      const history = allRuns
        .map(t => ({
          runId: t.runId || 'unknown',
          status: t.status,
          date: new Date(t.time?.start || 0),
          retryCount: t.retryCount || 0,
          duration: t.duration || t.time?.duration || 0,
          dateLabel: format(new Date(t.time?.start || 0), 'MMM dd HH:mm'),
        }))
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .slice(-20);

      const avgDuration = history.length > 0
        ? history.reduce((sum, h) => sum + h.duration, 0) / history.length
        : 0;

      todaysFlaky.push({
        flakyTest: flakyTestEntry,
        todaysRuns,
        todaysPassCount,
        todaysFailCount,
        todaysRetries,
        todaysFlakinessScore,
        history,
        avgDuration,
      });
    });

    // Sort by today's flakiness score desc
    return todaysFlaky.sort((a, b) => b.todaysFlakinessScore - a.todaysFlakinessScore);
  }, [flakyTests, testGroups, today]);

  // Summary stats
  const summary = useMemo(() => {
    const total = enrichedFlaky.length;
    const highFlakiness = enrichedFlaky.filter(f => f.todaysFlakinessScore > 0.5).length;
    const withRetries = enrichedFlaky.filter(f => f.todaysRetries > 0).length;
    const totalRetries = enrichedFlaky.reduce((sum, f) => sum + f.todaysRetries, 0);
    const avgScore = total > 0
      ? (enrichedFlaky.reduce((sum, f) => sum + f.todaysFlakinessScore, 0) / total * 100).toFixed(1)
      : '0.0';

    return { total, highFlakiness, withRetries, totalRetries, avgScore };
  }, [enrichedFlaky]);

  // Pagination
  const totalPages = Math.ceil(enrichedFlaky.length / itemsPerPage);
  const paginatedFlaky = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return enrichedFlaky.slice(start, start + itemsPerPage);
  }, [enrichedFlaky, currentPage]);

  // CSV Export
  const handleExportCSV = useCallback(() => {
    const headers = [
      'Test Name',
      'Suite',
      'Package',
      "Today's Runs",
      "Today's Passes",
      "Today's Failures",
      "Today's Retries",
      "Today's Flakiness Score",
      'Overall Pass Count',
      'Overall Fail Count',
      'Overall Flakiness Score',
      'Total Executions',
    ];

    const rows = enrichedFlaky.map(ef => [
      ef.flakyTest.testName,
      ef.todaysRuns[0]?.suiteName || 'N/A',
      ef.todaysRuns[0]?.packageName || 'N/A',
      ef.todaysRuns.length,
      ef.todaysPassCount,
      ef.todaysFailCount,
      ef.todaysRetries,
      (ef.todaysFlakinessScore * 100).toFixed(1) + '%',
      ef.flakyTest.passCount,
      ef.flakyTest.failCount,
      (ef.flakyTest.flakinessScore * 100).toFixed(1) + '%',
      ef.flakyTest.totalExecutions,
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `todays-flaky-${format(today, 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [enrichedFlaky, today]);

  // PDF Export (simplified version)
  const handleExportPDF = useCallback(() => {
    // For now, just trigger CSV export
    // You can implement a full PDF export similar to TodaysFailuresPDF
    handleExportCSV();
  }, [handleExportCSV]);

  const handleBulkFlakyAnalyze = useCallback(async () => {
    if (isBulkAnalyzing) return;
    setIsBulkAnalyzing(true);
    try {
      const ai = getObservabilityAI();
      const items = enrichedFlaky.map(ef => ({
        testName: ef.flakyTest.testName,
        flakinessScore: ef.todaysFlakinessScore,
        passCount: ef.todaysPassCount,
        failCount: ef.todaysFailCount,
        totalRetries: ef.todaysRetries,
        totalExecutions: ef.todaysRuns.length,
        suiteName: ef.todaysRuns[0]?.suiteName,
        errorMessages: ef.todaysRuns
          .flatMap(r => [
            r.statusDetails?.message,
            ...(r.retryAttempts?.map(a => a.statusDetails?.message) ?? []),
          ])
          .filter((m): m is string => !!m),
      }));
      const result = await ai.analyzeFlakyTests(items);
      setBulkFlakyAnalysis(result);
      setBulkFlakyOpen(true);
    } catch (err) {
      console.error('Bulk flaky analysis failed:', err);
    } finally {
      setIsBulkAnalyzing(false);
    }
  }, [enrichedFlaky, isBulkAnalyzing]);

  // Empty state
  if (enrichedFlaky.length === 0) {
    return (
      <div className="text-center p-12 text-gray-500">
        <div className="inline-flex p-4 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
          <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200">No Flaky Tests Today!</h3>
        <p className="text-sm mt-2 text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          No flaky tests detected in today's runs. All tests executed today are stable.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header with Export */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">
              Today&apos;s Flaky Tests — {format(today, 'MMMM d, yyyy')}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Flaky tests that ran today with inconsistent results
            </p>
          </div>
          <div className="flex items-center gap-2">
            {copilotReady && (
              <Button
                onClick={handleBulkFlakyAnalyze}
                disabled={isBulkAnalyzing}
                variant="outline"
                className="gap-2 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 hover:border-purple-400/50"
              >
                {isBulkAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {isBulkAnalyzing ? 'Analyzing…' : "Analyze Today's Flaky"}
              </Button>
            )}
            {bulkFlakyAnalysis && !isBulkAnalyzing && (
              <Button
                onClick={() => setBulkFlakyOpen(true)}
                variant="outline"
                size="sm"
                className="gap-1.5 border-purple-500/30 text-purple-600 dark:text-purple-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                View Analysis
              </Button>
            )}
            <Button
              onClick={handleExportPDF}
              disabled={isExporting}
              className="gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-lg"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              Export PDF
            </Button>
            <Button
              onClick={handleExportCSV}
              variant="outline"
              className="gap-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="amber">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Today&apos;s Flaky</CardTitle>
              <div className="p-2 bg-amber-500/20 rounded-xl">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.total}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                Tests with inconsistent results today
              </p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">High Flakiness</CardTitle>
              <div className="p-2 bg-orange-500/20 rounded-xl">
                <TrendingUp className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.highFlakiness}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Score &gt; 50% today</p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="blue">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">With Retries</CardTitle>
              <div className="p-2 bg-blue-500/20 rounded-xl">
                <RotateCcw className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.withRetries}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{summary.totalRetries} total retry attempts</p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Avg Score</CardTitle>
              <div className="p-2 bg-purple-500/20 rounded-xl">
                <Activity className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.avgScore}%</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Average flakiness today</p>
            </CardContent>
          </GlowingCard>
        </div>

        {/* Flaky Tests Table */}
        <Card className="backdrop-blur-xl bg-white/30 dark:bg-black/30 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden shadow-xl">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-white/20 dark:border-white/5 hover:bg-transparent">
                    <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Test</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Today's Runs</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Pass/Fail</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Retries</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Today's Score</TableHead>
                    <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Overall Score</TableHead>
                    <TableHead className="w-[100px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedFlaky.map((ef, idx) => {
                    const isExpanded = expandedTest === ef.flakyTest.testName;
                    return (
                      <>
                        <TableRow
                          key={ef.flakyTest.testName}
                          className={cn(
                            "border-b border-white/10 dark:border-white/5 hover:bg-white/5 dark:hover:bg-white/5 transition-colors cursor-pointer",
                            isExpanded && "bg-white/10 dark:bg-white/10"
                          )}
                          onClick={() => setExpandedTest(isExpanded ? null : ef.flakyTest.testName)}
                        >
                          <TableCell className="font-medium">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-slate-800 dark:text-slate-200 text-sm">
                                  {ef.flakyTest.testName}
                                </span>
                              </div>
                              {ef.todaysRuns[0]?.suiteName && (
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {ef.todaysRuns[0].suiteName}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="secondary" className="bg-slate-500/20 text-slate-700 dark:text-slate-300">
                              {ef.todaysRuns.length}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-2">
                              <span className="flex items-center gap-1 text-xs">
                                <CheckCircle2 className="h-3 w-3 text-green-500" />
                                {ef.todaysPassCount}
                              </span>
                              <span className="text-slate-400">/</span>
                              <span className="flex items-center gap-1 text-xs">
                                <XCircle className="h-3 w-3 text-red-500" />
                                {ef.todaysFailCount}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            {ef.todaysRetries > 0 ? (
                              <Badge variant="secondary" className="bg-blue-500/20 text-blue-700 dark:text-blue-300">
                                {ef.todaysRetries}
                              </Badge>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge
                                    variant="secondary"
                                    className={cn(
                                      "font-semibold",
                                      ef.todaysFlakinessScore > 0.7
                                        ? "bg-red-500/20 text-red-700 dark:text-red-300"
                                        : ef.todaysFlakinessScore > 0.4
                                          ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                          : "bg-yellow-500/20 text-yellow-700 dark:text-yellow-300"
                                    )}
                                  >
                                    {(ef.todaysFlakinessScore * 100).toFixed(0)}%
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="text-xs">Today's flakiness score</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="secondary"
                              className="bg-slate-500/20 text-slate-700 dark:text-slate-300 font-mono"
                            >
                              {(ef.flakyTest.flakinessScore * 100).toFixed(0)}%
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedTest(isExpanded ? null : ef.flakyTest.testName);
                              }}
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>
                        {isExpanded && (
                          <TableRow className="border-b border-white/10 dark:border-white/5 bg-white/5 dark:bg-white/5">
                            <TableCell colSpan={7} className="p-6">
                              <div className="space-y-4">
                                {/* Baseline & Deviation Info */}
                                <div className="grid grid-cols-2 gap-4">
                                  <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded text-xs">
                                    <span className="text-muted-foreground">Baseline (Avg prev 5 runs):</span>
                                    <span className="ml-2 font-mono font-medium">
                                      {(() => {
                                        const recent5 = ef.history.slice(-6, -1);
                                        const avg5 = recent5.length > 0 ? recent5.reduce((s, h) => s + h.duration, 0) / recent5.length : 0;
                                        return `${avg5.toFixed(0)} ms`;
                                      })()}
                                    </span>
                                  </div>
                                  <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded text-xs">
                                    <span className="text-muted-foreground">Deviation:</span>
                                    <span className="ml-2 font-mono font-medium">
                                      {(() => {
                                        const recent5 = ef.history.slice(-6, -1);
                                        const avg5 = recent5.length > 0 ? recent5.reduce((s, h) => s + h.duration, 0) / recent5.length : 0;
                                        const latest = ef.history.length > 0 ? ef.history[ef.history.length - 1].duration : 0;
                                        return `${(latest - avg5).toFixed(0)} ms`;
                                      })()}
                                    </span>
                                  </div>
                                </div>

                                {/* Historical Duration Chart (like PerformanceMonitor) */}
                                <div className="h-[200px] w-full bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={ef.history}>
                                      <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                      <XAxis dataKey="dateLabel" tick={{ fontSize: 10 }} />
                                      <YAxis tick={{ fontSize: 10 }} unit="ms" />
                                      <RechartsTooltip
                                        content={({ payload }) => {
                                          if (!payload?.[0]) return null;
                                          const data = payload[0].payload;
                                          return (
                                            <div className="bg-white dark:bg-slate-800 p-3 rounded-lg shadow-lg border text-xs">
                                              <p className="font-semibold capitalize" style={{ color: STATUS_COLORS[data.status] || '#94a3b8' }}>
                                                {data.status}
                                              </p>
                                              <p className="text-muted-foreground">{format(data.date, 'MMM d, HH:mm')}</p>
                                              <p className="font-mono">{data.duration.toFixed(0)} ms</p>
                                              {data.retryCount > 0 && <p>Retries: {data.retryCount}</p>}
                                            </div>
                                          );
                                        }}
                                      />
                                      <ReferenceLine
                                        y={ef.avgDuration}
                                        stroke="orange"
                                        strokeDasharray="3 3"
                                        label={{ value: 'Avg', fontSize: 10, fill: 'orange' }}
                                      />
                                      <Line
                                        type="monotone"
                                        dataKey="duration"
                                        stroke="#3b82f6"
                                        strokeWidth={2}
                                        dot={(props: any) => {
                                          const { cx, cy, payload } = props;
                                          const color = STATUS_COLORS[payload.status] || '#94a3b8';
                                          return (
                                            <circle
                                              key={`dot-${cx}-${cy}`}
                                              cx={cx}
                                              cy={cy}
                                              r={4}
                                              fill={color}
                                              stroke="#fff"
                                              strokeWidth={1.5}
                                            />
                                          );
                                        }}
                                        activeDot={{ r: 6, strokeWidth: 2 }}
                                      />
                                    </LineChart>
                                  </ResponsiveContainer>
                                </div>

                                {/* Statistics */}
                                <div className="grid grid-cols-4 gap-4 pt-2">
                                  <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                    <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                      {ef.flakyTest.passCount}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">Total Passes</div>
                                  </div>
                                  <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                    <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                      {ef.flakyTest.failCount}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">Total Failures</div>
                                  </div>
                                  <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                    <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                      {ef.flakyTest.totalRetries}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">Total Retries</div>
                                  </div>
                                  <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                    <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                      {ef.flakyTest.totalExecutions}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">Total Executions</div>
                                  </div>
                                </div>

                                {/* AI Flaky Analysis */}
                                {copilotReady && !aiFlakyInsights[ef.flakyTest.testName] && (
                                  <div className="flex items-center gap-2 pt-1">
                                    <AIAnalyzeButton
                                      label="Explain Flakiness"
                                      disabled={!copilotReady}
                                      onAnalyze={async () => {
                                        const ai = getObservabilityAI();
                                        const errorMessages = ef.todaysRuns
                                          .flatMap(r => [
                                            r.statusDetails?.message,
                                            ...(r.retryAttempts?.map(a => a.statusDetails?.message) ?? []),
                                          ])
                                          .filter((m): m is string => !!m);
                                        const recentHistory = ef.history.slice(-10).map(h => ({
                                          status: h.status,
                                          duration: h.duration,
                                        }));
                                        const result = await ai.explainFlakiness(
                                          ef.flakyTest.testName,
                                          ef.flakyTest.passCount,
                                          ef.flakyTest.failCount,
                                          ef.todaysFlakinessScore * 100,
                                          recentHistory,
                                          errorMessages,
                                        );
                                        setAiFlakyInsights(prev => ({ ...prev, [ef.flakyTest.testName]: result }));
                                        setFlakyInsightDialogKey(ef.flakyTest.testName);
                                      }}
                                    />
                                    <span className="text-[10px] text-muted-foreground">Ask Copilot why this test is flaky</span>
                                  </div>
                                )}
                                {copilotReady && aiFlakyInsights[ef.flakyTest.testName] && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 mt-1"
                                    onClick={(e) => { e.stopPropagation(); setFlakyInsightDialogKey(ef.flakyTest.testName); }}
                                  >
                                    <Sparkles className="h-3 w-3" />
                                    View AI Analysis
                                  </Button>
                                )}

                                {/* Attachments */}
                                {(() => {
                                  const groups: { label: React.ReactNode; attachments: any[]; project?: string; folderName?: string }[] = [];
                                  let primaryProject: string | undefined;
                                  let primaryFolderName: string | undefined;

                                  for (const e of ef.todaysRuns) {
                                    if (!primaryProject && e.project) primaryProject = e.project;
                                    if (!primaryFolderName && e.folderName) primaryFolderName = e.folderName;

                                    // Add attachments from ALL retry attempts
                                    if (e.retryAttempts && e.retryAttempts.length > 0) {
                                      e.retryAttempts.forEach((retry, idx) => {
                                        if (retry.attachments && retry.attachments.length > 0) {
                                          groups.push({
                                            label: (
                                              <span className="flex items-center gap-2">
                                                <span>Attachments</span>
                                                <span className="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold">Attempt {idx + 1}</span>
                                                <span className="text-slate-500 font-normal capitalize">({retry.status})</span>
                                              </span>
                                            ),
                                            attachments: retry.attachments,
                                            project: e.project || primaryProject,
                                            folderName: e.folderName || primaryFolderName
                                          });
                                        }
                                      });
                                    }

                                    // Add attachments from the main execution
                                    if (e.attachments && e.attachments.length > 0) {
                                      groups.push({
                                        label: (
                                          <span className="flex items-center gap-2">
                                            <span>Attachments</span>
                                            <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded text-[10px] font-bold">
                                              {e.retryAttempts && e.retryAttempts.length > 0 ? `Final Attempt (${e.retryAttempts.length + 1})` : 'Execution'}
                                            </span>
                                            <span className="text-slate-500 font-normal capitalize">({e.status})</span>
                                          </span>
                                        ),
                                        attachments: e.attachments,
                                        project: e.project || primaryProject,
                                        folderName: e.folderName || primaryFolderName
                                      });
                                    }
                                  }

                                  if (groups.length === 0) return null;

                                  return (
                                    <div className="space-y-2 mt-4">
                                      {groups.map((g, i) => (
                                        <div key={i} className={i > 0 ? "pt-4 border-t border-slate-200 dark:border-slate-800" : ""}>
                                          <AttachmentGallery
                                            attachments={g.attachments}
                                            project={g.project}
                                            folderName={g.folderName}
                                            title={g.label}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  );
                                })()}
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    );
                  })}
                  {paginatedFlaky.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No flaky tests found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 px-6 pb-6">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, enrichedFlaky.length)} of {enrichedFlaky.length} flaky tests
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }

                      return (
                        <Button
                          key={i}
                          variant={pageNum === currentPage ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCurrentPage(pageNum)}
                          className="w-10"
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── Per-Test Flaky Insight Dialog ───────────────────────── */}
      {flakyInsightDialogKey && aiFlakyInsights[flakyInsightDialogKey] && (() => {
        const insight = aiFlakyInsights[flakyInsightDialogKey];
        return (
          <Dialog open={true} onOpenChange={(open) => { if (!open) setFlakyInsightDialogKey(null); }}>
            <DialogContent className="max-w-5xl w-[95vw] h-[82vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
              <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <div className="flex items-center gap-3 pr-8">
                  <div className="p-2 bg-amber-500/10 rounded-lg">
                    <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">AI Flaky Analysis</DialogTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">{flakyInsightDialogKey}</p>
                  </div>
                  <div className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${insight.priority === 'critical' ? 'bg-red-500/20 text-red-600 dark:text-red-400' :
                      insight.priority === 'high' ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' :
                        insight.priority === 'medium' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                          'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                    {insight.priority} priority • {insight.estimatedEffort}
                  </div>
                </div>
              </DialogHeader>

              <div className="flex flex-1 min-h-0 divide-x divide-slate-200 dark:divide-slate-800">
                {/* Left — Analysis text */}
                <ScrollArea className="flex-1 min-w-0">
                  <div className="p-5 space-y-5">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />Explanation
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{insight.explanation}</p>
                    </div>
                    {insight.likelyCauses.length > 0 && (
                      <>
                        <Separator className="dark:bg-slate-800" />
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2 flex items-center gap-1.5">
                            <AlertCircle className="h-3.5 w-3.5" />Likely Causes
                          </h3>
                          <ul className="space-y-1.5">
                            {insight.likelyCauses.map((cause, i) => (
                              <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex gap-2">
                                <span className="text-red-600 dark:text-red-400 shrink-0 mt-0.5">•</span>
                                <span>{cause}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                    {insight.stabilizationSteps.length > 0 && (
                      <>
                        <Separator className="dark:bg-slate-800" />
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2 flex items-center gap-1.5">
                            <Zap className="h-3.5 w-3.5" />Stabilization Steps
                          </h3>
                          <ol className="space-y-1.5">
                            {insight.stabilizationSteps.map((step, i) => (
                              <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex gap-2">
                                <span className="text-blue-600 dark:text-blue-400 font-semibold shrink-0">{i + 1}.</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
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
                    {insight.codeSnippet && (
                      <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-slate-400 hover:text-slate-100"
                        onClick={() => navigator.clipboard.writeText(insight.codeSnippet!)}>
                        <Copy className="h-3 w-3 mr-1" />Copy
                      </Button>
                    )}
                  </div>
                  <ScrollArea className="flex-1 bg-slate-950">
                    {insight.codeSnippet ? (
                      <pre className="p-4 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">{insight.codeSnippet}</pre>
                    ) : (
                      <div className="h-full flex items-center justify-center p-8 text-center">
                        <div>
                          <AlertCircle className="h-8 w-8 text-slate-600 mx-auto mb-2" />
                          <p className="text-sm text-slate-500">No code fix available.</p>
                        </div>
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </div>

              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <Button variant="outline" size="sm" className="text-xs text-red-600 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950"
                  onClick={() => {
                    setAiFlakyInsights(prev => { const next = { ...prev }; delete next[flakyInsightDialogKey]; return next; });
                    setFlakyInsightDialogKey(null);
                  }}>
                  Dismiss Analysis
                </Button>
                <Button variant="outline" size="sm" className="text-xs" onClick={() => setFlakyInsightDialogKey(null)}>Close</Button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* ─── Bulk Flaky Analysis Dialog ────────────────────────── */}
      {bulkFlakyAnalysis && (
        <Dialog open={bulkFlakyOpen} onOpenChange={setBulkFlakyOpen}>
          <DialogContent className="max-w-6xl w-[98vw] h-[90vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
            <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
              <div className="flex items-center gap-3 pr-8">
                <div className="p-2 bg-amber-500/10 rounded-lg">
                  <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Today&apos;s Flaky Analysis — AI Overview
                  </DialogTitle>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    AI-powered analysis of {enrichedFlaky.length} flaky tests — grouped patterns and stabilization advice
                  </p>
                </div>
                <div className={`ml-auto px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${bulkFlakyAnalysis.overallRisk === 'critical' ? 'bg-red-500/20 text-red-600 dark:text-red-400' :
                    bulkFlakyAnalysis.overallRisk === 'high' ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' :
                      bulkFlakyAnalysis.overallRisk === 'medium' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                        'bg-green-500/20 text-green-600 dark:text-green-400'
                  }`}>
                  {bulkFlakyAnalysis.overallRisk.toUpperCase()} RISK
                </div>
              </div>
            </DialogHeader>

            <ScrollArea className="flex-1 min-h-0">
              <div className="p-6 space-y-6">
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 flex items-start gap-3">
                  <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed">{bulkFlakyAnalysis.summary}</p>
                </div>

                {bulkFlakyAnalysis.failurePatterns.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      Flakiness Patterns ({bulkFlakyAnalysis.failurePatterns.length})
                    </h3>
                    <div className="space-y-4">
                      {bulkFlakyAnalysis.failurePatterns.map((fp, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                          <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                            <div className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded text-xs font-semibold shrink-0">{fp.count}x</div>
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
                                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">Stabilization Fix</h4>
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
                  {bulkFlakyAnalysis.prioritizedActions.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-orange-500" />Prioritized Actions
                        </h3>
                      </div>
                      <div className="p-4 space-y-3">
                        {bulkFlakyAnalysis.prioritizedActions.map((action, i) => (
                          <div key={i} className="flex gap-3">
                            <span className={`text-[10px] h-5 px-1.5 rounded shrink-0 mt-0.5 font-semibold flex items-center ${action.priority === 'immediate' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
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
                  {bulkFlakyAnalysis.healthRecommendations.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />Health Recommendations
                        </h3>
                      </div>
                      <div className="p-4 space-y-2">
                        {bulkFlakyAnalysis.healthRecommendations.map((rec, i) => (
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
                onClick={handleBulkFlakyAnalyze} disabled={isBulkAnalyzing}>
                {isBulkAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                Re-analyze
              </Button>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setBulkFlakyOpen(false)}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

export default TodaysFlaky;
