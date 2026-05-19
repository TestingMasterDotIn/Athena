import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  Sparkles, Loader2, RefreshCw, Brain,
  AlertTriangle, Zap, Target, TrendingUp, TrendingDown,
  CheckCircle, XCircle, Shield, Activity, Clock, Bug,
  ChevronDown, ChevronUp, Lightbulb, BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getObservabilityAI,
  type AIDashboardSummary,
  type AIPerformanceInsight,
} from '@/services/ai/observabilityAIService';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import type { TestData, TestBehavior } from '@/types/behaviors';

// ── Internal Types ──────────────────────────────────────────────

interface FailureCluster {
  error: string;
  count: number;
  tests: string[];
  severity: 'critical' | 'high' | 'medium' | 'low';
}

interface HealthScore {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  factors: Array<{ label: string; value: number; weight: number; status: 'good' | 'warning' | 'danger' }>;
}

interface AIHomeInsightsProps {
  testData: TestData | null;
  filteredTests: TestBehavior[];
  className?: string;
}

// ── Health Score Calculator ─────────────────────────────────────

function computeHealthScore(tests: TestBehavior[]): HealthScore {
  if (!tests.length) {
    return { score: 0, grade: 'F', factors: [] };
  }

  const total = tests.length;
  const passed = tests.filter(t => t.status === 'passed').length;
  const failed = tests.filter(t => t.status === 'failed').length;
  const broken = tests.filter(t => t.status === 'broken').length;
  const skipped = tests.filter(t => t.status === 'skipped').length;
  const executed = total - skipped;
  const retried = tests.filter(t => (t.retryCount || 0) > 0).length;

  const passRate = executed > 0 ? (passed / executed) * 100 : 0;
  const failRate = executed > 0 ? ((failed + broken) / executed) * 100 : 0;
  const retryRate = total > 0 ? (retried / total) * 100 : 0;
  const skipRate = total > 0 ? (skipped / total) * 100 : 0;

  // Weighted score computation. Each factor returns 0-100.
  const factors: HealthScore['factors'] = [
    {
      label: 'Pass Rate',
      value: Math.round(passRate),
      weight: 0.40,
      status: passRate >= 90 ? 'good' : passRate >= 70 ? 'warning' : 'danger',
    },
    {
      label: 'Failure Rate',
      value: Math.round(100 - failRate),
      weight: 0.25,
      status: failRate <= 5 ? 'good' : failRate <= 15 ? 'warning' : 'danger',
    },
    {
      label: 'Retry Health',
      value: Math.round(100 - retryRate),
      weight: 0.20,
      status: retryRate <= 5 ? 'good' : retryRate <= 20 ? 'warning' : 'danger',
    },
    {
      label: 'Coverage',
      value: Math.round(100 - skipRate),
      weight: 0.15,
      status: skipRate <= 5 ? 'good' : skipRate <= 15 ? 'warning' : 'danger',
    },
  ];

  const score = Math.round(
    factors.reduce((s, f) => s + f.value * f.weight, 0),
  );

  const grade: HealthScore['grade'] =
    score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'F';

  return { score, grade, factors };
}

// ── Failure Cluster Builder ─────────────────────────────────────

function buildFailureClusters(tests: TestBehavior[]): FailureCluster[] {
  const failedTests = tests.filter(t => t.status === 'failed' || t.status === 'broken');
  const map = new Map<string, string[]>();

  failedTests.forEach(t => {
    const msg = t.statusDetails?.message?.split('\n')[0]?.substring(0, 120) || 'Unknown error';
    if (!map.has(msg)) map.set(msg, []);
    map.get(msg)!.push(t.name || t.fullName || 'Unknown');
  });

  return Array.from(map.entries())
    .map(([error, testNames]) => ({
      error,
      count: testNames.length,
      tests: testNames,
      severity:
        testNames.length >= 10 ? 'critical' as const :
        testNames.length >= 5 ? 'high' as const :
        testNames.length >= 2 ? 'medium' as const : 'low' as const,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

// ── Grade Color Helper ──────────────────────────────────────────

const gradeStyles: Record<string, string> = {
  A: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  B: 'text-green-600 dark:text-green-400 bg-green-500/10 border-green-500/30',
  C: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  D: 'text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/30',
  F: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/30',
};

const statusColor = { good: 'text-emerald-500', warning: 'text-yellow-500', danger: 'text-red-500' };

const severityColors: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30',
  low: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
};

// ── Component ───────────────────────────────────────────────────

export const AIHomeInsights: React.FC<AIHomeInsightsProps> = ({
  testData,
  filteredTests,
  className,
}) => {
  const { configured, loading: statusLoading } = useCopilotStatus();

  // AI results state
  const [aiSummary, setAiSummary] = useState<AIDashboardSummary | null>(null);
  const [aiPerformance, setAiPerformance] = useState<AIPerformanceInsight | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingPerformance, setLoadingPerformance] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [perfError, setPerfError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(true);

  // Computed data
  const health = useMemo(() => computeHealthScore(filteredTests), [filteredTests]);
  const clusters = useMemo(() => buildFailureClusters(filteredTests), [filteredTests]);

  const slowestTests = useMemo(() => {
    return [...filteredTests]
      .filter(t => (t.duration || 0) > 0)
      .sort((a, b) => (b.duration || 0) - (a.duration || 0))
      .slice(0, 10);
  }, [filteredTests]);

  // Build enriched TestData for AI calls (matches what Dashboard uses)
  const enrichedData = useMemo((): TestData | null => {
    if (!testData) return null;
    const passed = filteredTests.filter(t => t.status === 'passed').length;
    const failed = filteredTests.filter(t => t.status === 'failed').length;
    const broken = filteredTests.filter(t => t.status === 'broken').length;
    const skipped = filteredTests.filter(t => t.status === 'skipped').length;
    const retried = filteredTests.filter(t => (t.retryCount || 0) > 0).length;
    const flaky = filteredTests.filter(t => t.flaky).length;
    const totalDuration = filteredTests.reduce((s, t) => s + (t.duration || 0), 0);

    return {
      ...testData,
      tests: filteredTests,
      totalTests: filteredTests.length,
      passedTests: passed,
      failedTests: failed,
      brokenTests: broken,
      skippedTests: skipped,
      flakyTests: flaky,
      retriedTests: retried,
      totalDuration,
    } as TestData;
  }, [testData, filteredTests]);

  // AI calls
  const fetchAISummary = useCallback(async () => {
    if (!enrichedData) return;
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const ai = getObservabilityAI();
      const result = await ai.generateDashboardSummary(enrichedData);
      setAiSummary(result);
    } catch (e: any) {
      setSummaryError(e.message ?? 'Failed');
    } finally {
      setLoadingSummary(false);
    }
  }, [enrichedData]);

  const fetchAIPerformance = useCallback(async () => {
    if (!filteredTests.length) return;
    setLoadingPerformance(true);
    setPerfError(null);
    try {
      const ai = getObservabilityAI();
      // Build performance data from filtered tests
      const sorted = [...filteredTests].sort((a, b) => (b.duration || 0) - (a.duration || 0));
      const slowest = sorted.slice(0, 15).map(t => ({
        name: t.name || t.fullName || 'Unknown',
        duration: t.duration || 0,
      }));
      // We don't have previous run data for regression comparison,
      // so pass empty regressions/improvements and focus on bottleneck detection.
      const result = await ai.analyzePerformanceRegression([], [], slowest);
      setAiPerformance(result);
    } catch (e: any) {
      setPerfError(e.message ?? 'Failed');
    } finally {
      setLoadingPerformance(false);
    }
  }, [filteredTests]);

  // Don't render if Copilot not configured
  if (statusLoading || !configured) return null;
  if (!testData || !filteredTests.length) return null;

  const failedCount = filteredTests.filter(t => t.status === 'failed' || t.status === 'broken').length;

  return (
    <Card className={cn(
      'border-purple-500/20 bg-gradient-to-br from-purple-500/[0.03] via-transparent to-blue-500/[0.03] shadow-sm overflow-hidden',
      className,
    )}>
      {/* Collapsible Header */}
      <button
        onClick={() => setCollapsed(c => !c)}
        className="w-full flex items-center justify-between p-5 hover:bg-purple-500/[0.03] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-500/10 rounded-lg">
            <Brain className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="text-left">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              AI Insights
              <Badge className={cn('text-xs font-bold px-2 py-0.5 border', gradeStyles[health.grade])}>
                Score: {health.score} ({health.grade})
              </Badge>
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              AI-powered analysis of your test suite health, failures, and performance
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 mr-2">
            <Sparkles className="h-3.5 w-3.5 text-purple-500/50" />
            <span className="text-[10px] text-muted-foreground/60">Powered by GitHub Copilot</span>
          </div>
          {collapsed ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronUp className="h-5 w-5 text-slate-400" />}
        </div>
      </button>

      {!collapsed && (
        <CardContent className="px-5 pb-5 pt-0">
          <Tabs defaultValue="health" className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-4">
              <TabsTrigger value="health" className="text-xs gap-1.5">
                <Shield className="h-3.5 w-3.5" /> Health
              </TabsTrigger>
              <TabsTrigger value="failures" className="text-xs gap-1.5">
                <Bug className="h-3.5 w-3.5" /> Failures
                {failedCount > 0 && (
                  <Badge variant="destructive" className="text-[10px] px-1 py-0 h-4 ml-0.5">{failedCount}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="performance" className="text-xs gap-1.5">
                <Zap className="h-3.5 w-3.5" /> Performance
              </TabsTrigger>
              <TabsTrigger value="actions" className="text-xs gap-1.5">
                <Lightbulb className="h-3.5 w-3.5" /> AI Actions
              </TabsTrigger>
            </TabsList>

            {/* ── Health Tab ─────────────────────────────────────── */}
            <TabsContent value="health" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Score Circle */}
                <div className="flex flex-col items-center justify-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="relative">
                    <svg viewBox="0 0 100 100" className="h-28 w-28">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="8" />
                      <circle
                        cx="50" cy="50" r="42"
                        fill="none"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${(health.score / 100) * 264} 264`}
                        transform="rotate(-90 50 50)"
                        className={cn(
                          health.score >= 80 ? 'text-emerald-500' :
                          health.score >= 65 ? 'text-yellow-500' :
                          health.score >= 50 ? 'text-orange-500' : 'text-red-500',
                          'stroke-current transition-all duration-700',
                        )}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className={cn('text-3xl font-bold', gradeStyles[health.grade].split(' ')[0])}>{health.score}</span>
                      <span className="text-[10px] text-muted-foreground font-medium">/ 100</span>
                    </div>
                  </div>
                  <Badge className={cn('text-sm font-bold px-3 py-1 border', gradeStyles[health.grade])}>
                    Grade {health.grade}
                  </Badge>
                </div>

                {/* Factor Breakdown */}
                <div className="space-y-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-purple-500" /> Score Breakdown
                  </h4>
                  {health.factors.map((f, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-400">{f.label}</span>
                        <span className={cn('font-semibold', statusColor[f.status])}>{f.value}%</span>
                      </div>
                      <Progress
                        value={f.value}
                        className="h-1.5"
                      />
                    </div>
                  ))}
                  <p className="text-[10px] text-muted-foreground/60 pt-1">
                    Weighted composite score based on pass rate (40%), failure rate (25%), retry health (20%), and coverage (15%)
                  </p>
                </div>
              </div>

              {/* AI Summary Section */}
              <div className="p-4 rounded-lg border border-purple-500/20 bg-purple-500/[0.02]">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-purple-500" /> AI Health Assessment
                  </h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchAISummary}
                    disabled={loadingSummary}
                    className="h-7 text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                  >
                    {loadingSummary ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    {loadingSummary ? 'Analyzing…' : aiSummary ? 'Refresh' : 'Generate'}
                  </Button>
                </div>

                {summaryError && (
                  <p className="text-xs text-red-500 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {summaryError}
                  </p>
                )}

                {loadingSummary && !aiSummary && (
                  <div className="flex items-center gap-2 py-4 justify-center text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400" /> Generating AI health assessment…
                  </div>
                )}

                {aiSummary && (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{aiSummary.overallHealth}</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">Trend:</span>
                      <Badge className={cn(
                        'text-[10px] px-1.5 py-0 h-5 gap-0.5 bg-transparent border',
                        aiSummary.trendDirection === 'improving' ? 'text-green-600 dark:text-green-400 border-green-500/30' :
                        aiSummary.trendDirection === 'declining' ? 'text-red-600 dark:text-red-400 border-red-500/30' :
                        'text-yellow-600 dark:text-yellow-400 border-yellow-500/30',
                      )}>
                        {aiSummary.trendDirection === 'improving' ? <TrendingUp className="h-3 w-3" /> :
                         aiSummary.trendDirection === 'declining' ? <TrendingDown className="h-3 w-3" /> :
                         <Activity className="h-3 w-3" />}
                        {aiSummary.trendDirection}
                      </Badge>
                    </div>
                  </div>
                )}

                {!aiSummary && !loadingSummary && !summaryError && (
                  <p className="text-xs text-muted-foreground py-2">
                    Click "Generate" to get an AI-powered assessment of your test suite health.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* ── Failures Tab ───────────────────────────────────── */}
            <TabsContent value="failures" className="space-y-4">
              {clusters.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle className="h-10 w-10 text-emerald-500 mb-3" />
                  <h4 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">No Failures Detected</h4>
                  <p className="text-xs text-muted-foreground mt-1">All tests in the current filter are passing. Great job!</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                      Failure Clusters ({clusters.length})
                    </h4>
                    <span className="text-xs text-muted-foreground">{failedCount} failed / broken tests grouped by error</span>
                  </div>
                  <div className="space-y-2">
                    {clusters.map((c, i) => (
                      <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-mono text-red-600 dark:text-red-400 leading-snug line-clamp-2 flex-1">{c.error}</p>
                          <Badge className={cn('text-[10px] px-1.5 py-0 h-5 shrink-0 border', severityColors[c.severity])}>
                            {c.severity} · {c.count}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {c.tests.slice(0, 4).map((t, j) => (
                            <Badge key={j} variant="outline" className="text-[10px] px-1.5 py-0 h-4 max-w-[200px] truncate">
                              {t}
                            </Badge>
                          ))}
                          {c.tests.length > 4 && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-muted-foreground">
                              +{c.tests.length - 4} more
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* AI failure insights from the summary */}
              {aiSummary?.riskAreas && aiSummary.riskAreas.length > 0 && (
                <div className="p-3 rounded-lg border border-yellow-500/20 bg-yellow-500/[0.03]">
                  <h4 className="text-xs font-semibold text-yellow-600 dark:text-yellow-300 flex items-center gap-1 mb-2">
                    <AlertTriangle className="h-3 w-3" /> AI-Identified Risk Areas
                  </h4>
                  <ul className="space-y-1">
                    {aiSummary.riskAreas.map((r, i) => (
                      <li key={i} className="text-[11px] text-muted-foreground pl-3">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {!aiSummary && clusters.length > 0 && (
                <div className="flex items-center gap-2 p-3 rounded-lg border border-dashed border-purple-500/30 bg-purple-500/[0.02]">
                  <Sparkles className="h-4 w-4 text-purple-500 shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Generate an AI assessment in the <strong>Health</strong> tab to see AI-identified risk areas and recommendations for these failures.
                  </p>
                </div>
              )}
            </TabsContent>

            {/* ── Performance Tab ────────────────────────────────── */}
            <TabsContent value="performance" className="space-y-4">
              {/* Slowest Tests */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                    Slowest Tests (Top 10)
                  </h4>
                </div>
                {slowestTests.length > 0 ? (
                  <div className="space-y-1.5">
                    {slowestTests.map((t, i) => {
                      const maxDur = slowestTests[0]?.duration || 1;
                      const pct = ((t.duration || 0) / maxDur) * 100;
                      return (
                        <div key={i} className="flex items-center gap-3 text-xs">
                          <span className="text-muted-foreground w-4 text-right shrink-0">{i + 1}.</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="truncate text-slate-700 dark:text-slate-300 font-medium max-w-[70%]">
                                {t.name || t.fullName || 'Unknown'}
                              </span>
                              <span className="text-amber-600 dark:text-amber-400 font-mono shrink-0">
                                {((t.duration || 0) / 1000).toFixed(1)}s
                              </span>
                            </div>
                            <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  pct > 80 ? 'bg-red-500' : pct > 50 ? 'bg-amber-500' : 'bg-blue-500',
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground py-4 text-center">No duration data available.</p>
                )}
              </div>

              {/* AI Performance Analysis */}
              <div className="p-4 rounded-lg border border-purple-500/20 bg-purple-500/[0.02]">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-purple-500" /> AI Performance Analysis
                  </h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchAIPerformance}
                    disabled={loadingPerformance}
                    className="h-7 text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                  >
                    {loadingPerformance ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                    {loadingPerformance ? 'Analyzing…' : aiPerformance ? 'Refresh' : 'Analyze'}
                  </Button>
                </div>

                {perfError && (
                  <p className="text-xs text-red-500 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {perfError}
                  </p>
                )}

                {loadingPerformance && !aiPerformance && (
                  <div className="flex items-center gap-2 py-4 justify-center text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400" /> Analyzing performance bottlenecks…
                  </div>
                )}

                {aiPerformance && (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{aiPerformance.analysis}</p>

                    {aiPerformance.bottlenecks.length > 0 && (
                      <div>
                        <h5 className="text-[11px] font-semibold text-red-600 dark:text-red-300 mb-1 flex items-center gap-1">
                          <Target className="h-3 w-3" /> Bottlenecks
                        </h5>
                        <ul className="space-y-0.5">
                          {aiPerformance.bottlenecks.map((b, i) => (
                            <li key={i} className="text-[11px] text-muted-foreground pl-3">• {b}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {aiPerformance.optimizationSuggestions.length > 0 && (
                      <div>
                        <h5 className="text-[11px] font-semibold text-blue-600 dark:text-blue-300 mb-1 flex items-center gap-1">
                          <Zap className="h-3 w-3" /> Optimization Suggestions
                        </h5>
                        <ul className="space-y-0.5">
                          {aiPerformance.optimizationSuggestions.map((s, i) => (
                            <li key={i} className="text-[11px] text-muted-foreground pl-3">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {!aiPerformance && !loadingPerformance && !perfError && (
                  <p className="text-xs text-muted-foreground py-2">
                    Click "Analyze" to get AI-powered performance bottleneck detection and optimization suggestions.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* ── AI Actions Tab ─────────────────────────────────── */}
            <TabsContent value="actions" className="space-y-4">
              {!aiSummary && !aiPerformance ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Sparkles className="h-10 w-10 text-purple-500/30 mb-3" />
                  <h4 className="text-sm font-semibold text-slate-600 dark:text-slate-400">No AI Analysis Yet</h4>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    Generate AI assessments from the <strong>Health</strong> and <strong>Performance</strong> tabs first. Recommendations and action items will appear here.
                  </p>
                  <div className="flex gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchAISummary}
                      disabled={loadingSummary}
                      className="text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                    >
                      {loadingSummary ? <Loader2 className="h-3 w-3 animate-spin" /> : <Shield className="h-3 w-3" />}
                      Generate Health
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchAIPerformance}
                      disabled={loadingPerformance}
                      className="text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                    >
                      {loadingPerformance ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                      Analyze Performance
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Key Findings */}
                  {aiSummary?.keyFindings && aiSummary.keyFindings.length > 0 && (
                    <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03]">
                      <h4 className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 flex items-center gap-1.5 mb-2">
                        <CheckCircle className="h-3.5 w-3.5" /> Key Findings
                      </h4>
                      <ul className="space-y-1">
                        {aiSummary.keyFindings.map((f, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-400 pl-3 flex gap-1.5">
                            <span className="text-emerald-500 shrink-0">•</span> {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Risk Areas */}
                  {aiSummary?.riskAreas && aiSummary.riskAreas.length > 0 && (
                    <div className="p-3 rounded-lg border border-yellow-500/20 bg-yellow-500/[0.03]">
                      <h4 className="text-xs font-semibold text-yellow-600 dark:text-yellow-300 flex items-center gap-1.5 mb-2">
                        <AlertTriangle className="h-3.5 w-3.5" /> Risk Areas
                      </h4>
                      <ul className="space-y-1">
                        {aiSummary.riskAreas.map((r, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-400 pl-3 flex gap-1.5">
                            <span className="text-yellow-500 shrink-0">•</span> {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Recommendations */}
                  {aiSummary?.recommendations && aiSummary.recommendations.length > 0 && (
                    <div className="p-3 rounded-lg border border-blue-500/20 bg-blue-500/[0.03]">
                      <h4 className="text-xs font-semibold text-blue-600 dark:text-blue-300 flex items-center gap-1.5 mb-2">
                        <Lightbulb className="h-3.5 w-3.5" /> Recommendations
                      </h4>
                      <ul className="space-y-1">
                        {aiSummary.recommendations.map((r, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-400 pl-3 flex gap-1.5">
                            <span className="text-blue-500 shrink-0">{i + 1}.</span> {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Performance Optimizations */}
                  {aiPerformance?.optimizationSuggestions && aiPerformance.optimizationSuggestions.length > 0 && (
                    <div className="p-3 rounded-lg border border-purple-500/20 bg-purple-500/[0.03]">
                      <h4 className="text-xs font-semibold text-purple-600 dark:text-purple-300 flex items-center gap-1.5 mb-2">
                        <Zap className="h-3.5 w-3.5" /> Performance Optimizations
                      </h4>
                      <ul className="space-y-1">
                        {aiPerformance.optimizationSuggestions.map((s, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-400 pl-3 flex gap-1.5">
                            <span className="text-purple-500 shrink-0">{i + 1}.</span> {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Bottlenecks */}
                  {aiPerformance?.bottlenecks && aiPerformance.bottlenecks.length > 0 && (
                    <div className="p-3 rounded-lg border border-red-500/20 bg-red-500/[0.03]">
                      <h4 className="text-xs font-semibold text-red-600 dark:text-red-300 flex items-center gap-1.5 mb-2">
                        <Target className="h-3.5 w-3.5" /> Performance Bottlenecks
                      </h4>
                      <ul className="space-y-1">
                        {aiPerformance.bottlenecks.map((b, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-400 pl-3 flex gap-1.5">
                            <span className="text-red-500 shrink-0">•</span> {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Refresh All */}
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await Promise.all([fetchAISummary(), fetchAIPerformance()]);
                      }}
                      disabled={loadingSummary || loadingPerformance}
                      className="text-xs gap-1.5 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                    >
                      {(loadingSummary || loadingPerformance) ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Refresh All AI Insights
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      )}
    </Card>
  );
};
