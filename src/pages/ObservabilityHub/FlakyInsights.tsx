import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, TrendingUp, RotateCcw, Target, Tag, Activity, Zap, Calendar, Clock, FileText, Bug, CheckCircle, XCircle, Info, ExternalLink, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Sparkles, Loader2, Copy, AlertCircle } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  ReferenceLine,
} from 'recharts';
import { format } from 'date-fns';
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior, FlakyTest } from "@/types/behaviors";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from "@/components/ReactBitsAnimations";
import FlakinessTrendChart from "@/components/charts/FlakinessTrendChart";
import FailurePatternChart from "@/components/charts/FailurePatternChart";

import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";
import { TodaysFlaky } from "./components/TodaysFlaky";
import { TagsAnalysis } from "./components/TagsAnalysis";
import { PerformanceMonitor } from "./components/PerformanceMonitor";
import { cn } from '@/lib/utils';
import { AttachmentGallery } from './components/AttachmentGallery';
import { AIAnalyzeButton } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIFlakyInsight, type AITodaysFailuresBulkAnalysis } from '@/services/ai/observabilityAIService';
import { getPlaywrightReportUrl, openReportUrl } from '@/utils/reportLinks';
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const STATUS_COLORS: Record<string, string> = {
  passed: '#22c55e',
  failed: '#ef4444',
  broken: '#f97316',
  skipped: '#94a3b8',
};

export default function FlakyInsights() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  const { configured: copilotReady } = useCopilotStatus();
  const { toast } = useToast();
  const [aiFlakyInsights, setAiFlakyInsights] = useState<Record<string, AIFlakyInsight>>({});
  const [flakyInsightDialogKey, setFlakyInsightDialogKey] = useState<string | null>(null);
  const [bulkFlakyAnalysis, setBulkFlakyAnalysis] = useState<AITodaysFailuresBulkAnalysis | null>(null);
  const [bulkFlakyOpen, setBulkFlakyOpen] = useState(false);
  const [isBulkAnalyzing, setIsBulkAnalyzing] = useState(false);
  // const [showKnownFlaky, setShowKnownFlaky] = useState(false); // Removed
  // const [knownFlakyTests, setKnownFlakyTests] = useState<Set<string>>(new Set()); // Removed
  const [expandedAnalysisTest, setExpandedAnalysisTest] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Reset to page 1 whenever filters change so the table doesn't show an empty slice
  useEffect(() => {
    setCurrentPage(1);
  }, [projectFilter, dateRange, selectedCategories]);

  const flakyAnalysis = useMemo(() => {
    if (!testData?.tests) return { flakyTests: [], overallScore: 0, heatmapData: [], testGroups: new Map() };

    // Apply project filter
    // Apply filters
    let testsToAnalyze = testData.tests;

    if (projectFilter !== 'all') {
      testsToAnalyze = testsToAnalyze.filter(test => test.packageName === projectFilter || test.project === projectFilter);
    }

    if (selectedCategories.length > 0) {
      testsToAnalyze = testsToAnalyze.filter(test => test.category && selectedCategories.includes(test.category));
    }

    if (dateRange.start || dateRange.end) {
      const startBoundary = dateRange.start ? new Date(new Date(dateRange.start).setHours(0, 0, 0, 0)) : null;
      const endBoundary = dateRange.end ? new Date(new Date(dateRange.end).setHours(23, 59, 59, 999)) : null;
      testsToAnalyze = testsToAnalyze.filter(test => {
        if (!test.time?.start) return false;
        const testDate = new Date(test.time.start);
        if (isNaN(testDate.getTime())) return false;
        if (startBoundary && testDate < startBoundary) return false;
        if (endBoundary && testDate > endBoundary) return false;
        return true;
      });
    }

    // Identify flaky tests: tests marked flaky by the parser or with
    // inconsistent results within the SAME run (retries with mixed statuses).
    // Tests that simply failed in one run and passed in a different run are NOT flaky.
    const testGroups = new Map<string, TestBehavior[]>();

    testsToAnalyze.forEach(test => {
      const key = String(test.name || '');
      if (!testGroups.has(key)) {
        testGroups.set(key, []);
      }
      testGroups.get(key)!.push(test);
    });

    const flakyTests: FlakyTest[] = [];

    testGroups.forEach((executions, testName) => {
      // A test is flaky if:
      // 1. Any execution is explicitly marked flaky by the parser (passed on retry)
      // 2. Within the same runId, the test has both pass and fail results (retried with mixed outcomes)
      // 3. The test has retryAttempts showing mixed statuses

      const hasParserFlaky = executions.some(t => t.flaky === true);

      // Group executions by runId and check for mixed statuses within each run
      const runGroups = new Map<string, TestBehavior[]>();
      executions.forEach(t => {
        const runKey = t.runId || 'default';
        if (!runGroups.has(runKey)) runGroups.set(runKey, []);
        runGroups.get(runKey)!.push(t);
      });

      let hasWithinRunFlakiness = false;
      runGroups.forEach(runExecs => {
        if (runExecs.length > 1) {
          const statuses = new Set(runExecs.map(t => t.status === 'broken' ? 'failed' : t.status));
          if (statuses.has('passed') && statuses.has('failed')) {
            hasWithinRunFlakiness = true;
          }
        }
        // Also check retryAttempts for mixed statuses within a single execution
        runExecs.forEach(t => {
          if (t.retryAttempts && t.retryAttempts.length > 0) {
            const attemptStatuses = new Set(t.retryAttempts.map(a => a.status === 'broken' ? 'failed' : a.status));
            // Include the final status too
            attemptStatuses.add(t.status === 'broken' ? 'failed' : t.status);
            if (attemptStatuses.has('passed') && attemptStatuses.has('failed')) {
              hasWithinRunFlakiness = true;
            }
          }
        });
      });

      if (!hasParserFlaky && !hasWithinRunFlakiness) return; // Not flaky

      const passCount = executions.filter(t => t.status === 'passed').length;
      const failCount = executions.filter(t => t.status === 'failed' || t.status === 'broken').length;
      const totalRetries = executions.reduce((sum, t) => sum + (t.retryCount || 0), 0);
      const totalExecutions = executions.length;

      // Calculate flakiness score
      const baseFlakiness = totalExecutions > 0 && passCount > 0 && failCount > 0
        ? Math.min(passCount, failCount) / totalExecutions
        : 0;

      // Retry factor: indicates instability
      const avgRetries = totalRetries / totalExecutions;
      const retryFactor = Math.min(avgRetries * 0.15, 0.3);

      // If parser marked flaky but all executions show same status (e.g. all passed after retries),
      // give a base score from retry frequency
      const flakinessScore = baseFlakiness > 0
        ? Math.min(baseFlakiness + retryFactor, 1.0)
        : Math.min(retryFactor + 0.1, 1.0); // Minimum 10% for parser-flagged flaky tests

      const validTimestamps = executions
        .filter(e => e.time?.stop)
        .map(e => e.time!.stop);

      flakyTests.push({
        testName,
        passCount,
        failCount,
        flakinessScore,
        lastExecution: validTimestamps.length > 0
          ? new Date(Math.max(...validTimestamps))
          : new Date(),
        totalRetries,
        totalExecutions
      });
    });

    flakyTests.sort((a, b) => b.flakinessScore - a.flakinessScore);

    const overallScore = flakyTests.length > 0 ?
      flakyTests.reduce((sum, t) => sum + t.flakinessScore, 0) / flakyTests.length : 0;

    // Create heatmap data (simplified for demo)
    const heatmapData = flakyTests.slice(0, 20).map((test, index) => ({
      testName: test.testName,
      day: index % 7,
      hour: Math.floor(index / 7),
      flakinessScore: test.flakinessScore
    }));

    return { flakyTests, overallScore, heatmapData, testGroups };
  }, [testData?.tests, projectFilter, dateRange, selectedCategories]);

  // Build enriched flaky analysis data with history for line charts
  const enrichedFlakyAnalysis = useMemo(() => {
    return flakyAnalysis.flakyTests.map(test => {
      const executions = flakyAnalysis.testGroups.get(String(test.testName || '')) || [];
      const history = executions
        .map(t => ({
          runId: t.runId || 'unknown',
          status: t.status,
          date: new Date(t.time?.start || 0),
          retryCount: t.retryCount || 0,
          duration: t.duration || t.time?.duration || 0,
          dateLabel: format(new Date(t.time?.start || 0), 'MMM dd HH:mm'),
        }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());

      const avgDuration = history.length > 0
        ? history.reduce((sum, h) => sum + h.duration, 0) / history.length
        : 0;

      const suiteName = executions[0]?.suiteName || '';

      return { test, executions, history, avgDuration, suiteName };
    });
  }, [flakyAnalysis]);

  // Build per-day flakiness trend from the filtered flaky executions
  const flakinessTrendData = useMemo(() => {
    // Collect all executions across filtered flaky tests
    const allExecs = flakyAnalysis.flakyTests.flatMap(t =>
      flakyAnalysis.testGroups.get(String(t.testName)) || []
    );

    if (allExecs.length === 0) return [];

    // Bucket by date
    const byDay = new Map<string, { total: number; flaky: number }>();
    allExecs.forEach(e => {
      if (!e.time?.start) return;
      const d = new Date(e.time.start);
      if (isNaN(d.getTime())) return;
      const key = format(d, 'MMM dd');
      if (!byDay.has(key)) byDay.set(key, { total: 0, flaky: 0 });
      const bucket = byDay.get(key)!;
      bucket.total += 1;
      if (e.flaky || (e.retryCount != null && e.retryCount > 0)) bucket.flaky += 1;
    });

    return Array.from(byDay.entries())
      .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
      .map(([date, { total, flaky }]) => ({
        date,
        score: total > 0 ? flaky / total : 0,
      }));
  }, [flakyAnalysis]);

  // Pagination for analysis tab
  const totalAnalysisPages = Math.ceil(enrichedFlakyAnalysis.length / itemsPerPage);
  const paginatedAnalysis = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return enrichedFlakyAnalysis.slice(start, start + itemsPerPage);
  }, [enrichedFlakyAnalysis, currentPage]);




  // Aggregate all flaky test executions for the FailurePatternChart
  const allFlakyExecutions = useMemo(() => {
    return flakyAnalysis.flakyTests.flatMap(t => flakyAnalysis.testGroups.get(String(t.testName)) || []);
  }, [flakyAnalysis]);

  // Broader instability-related tests: includes ALL tests that had retries
  // OR are explicitly flaky. This is wider than strict flaky detection
  // (which requires mixed pass/fail) and captures consistently-failing-with-retries
  // tests too — useful for tag & performance analysis of unstable test areas.
  const instabilityTests = useMemo(() => {
    if (!testData?.tests) return [];

    let tests = testData.tests;

    if (projectFilter !== 'all') {
      tests = tests.filter(t => t.packageName === projectFilter || t.project === projectFilter);
    }
    if (selectedCategories.length > 0) {
      tests = tests.filter(t => t.category && selectedCategories.includes(t.category));
    }
    if (dateRange.start || dateRange.end) {
      const startBoundary = dateRange.start ? new Date(new Date(dateRange.start).setHours(0, 0, 0, 0)) : null;
      const endBoundary = dateRange.end ? new Date(new Date(dateRange.end).setHours(23, 59, 59, 999)) : null;
      tests = tests.filter(t => {
        if (!t.time?.start) return false;
        const d = new Date(t.time.start);
        if (isNaN(d.getTime())) return false;
        if (startBoundary && d < startBoundary) return false;
        if (endBoundary && d > endBoundary) return false;
        return true;
      });
    }

    // Keep tests that had retries, are flagged flaky, or belong to a strictly-flaky test name
    const flakyNames = new Set(flakyAnalysis.flakyTests.map(f => String(f.testName)));
    return tests.filter(t =>
      (t.retryCount != null && t.retryCount > 0) ||
      t.flaky === true ||
      flakyNames.has(String(t.name || ''))
    );
  }, [testData?.tests, projectFilter, selectedCategories, dateRange, flakyAnalysis.flakyTests]);

  // Calculate retry metrics from filtered flaky tests only
  const retryMetrics = useMemo(() => {
    const flakyTests = flakyAnalysis.flakyTests;

    if (flakyTests.length === 0) {
      return {
        retrySuccessRate: 0,
        avgRetriesPerFlaky: 0,
        fixedBy1Retry: 0,
        retries2Passed: 0,
        retries2Failed: 0,
        stillFailingAfterRetries: 0,
        retryDistribution: { none: 0, one: 0, two: 0 }
      };
    }

    // Get all executions from flaky tests
    const allExecutions = flakyTests.flatMap(t =>
      flakyAnalysis.testGroups.get(String(t.testName)) || []
    );

    // Calculate retry success rate: Of all executions that had retries, how many ultimately passed?
    const executionsWithRetries = allExecutions.filter(e => (e.retryCount || 0) > 0);
    const retriedAndPassed = executionsWithRetries.filter(e => e.status === 'passed');
    const retrySuccessRate = executionsWithRetries.length > 0
      ? (retriedAndPassed.length / executionsWithRetries.length) * 100
      : 0;

    // Calculate average retries per flaky test
    let totalRetries = 0;
    flakyTests.forEach(t => { totalRetries += (t.totalRetries || 0); });
    const avgRetriesPerFlaky = flakyTests.length > 0 ? totalRetries / flakyTests.length : 0;

    // Analyze individual executions for detailed metrics
    const fixedBy1Retry = executionsWithRetries.filter(e =>
      e.retryCount === 1 && e.status === 'passed'
    ).length;

    const retries2 = executionsWithRetries.filter(e => e.retryCount === 2);
    const retries2Passed = retries2.filter(e => e.status === 'passed').length;
    const retries2Failed = retries2.filter(e =>
      e.status === 'failed' || e.status === 'broken'
    ).length;

    const stillFailingAfterRetries = executionsWithRetries.filter(e =>
      e.status === 'failed' || e.status === 'broken'
    ).length;

    // Calculate retry distribution (max 2 retries in configuration)
    // retryCount = 0: initial attempt (no retry)
    // retryCount = 1: 1 retry after initial failure
    // retryCount = 2: 2 retries after initial failure (max configured)
    const retryDistribution = {
      none: allExecutions.filter(e => (e.retryCount || 0) === 0).length,
      one: allExecutions.filter(e => e.retryCount === 1).length,
      two: allExecutions.filter(e => e.retryCount === 2).length
    };

    return {
      retrySuccessRate,
      avgRetriesPerFlaky,
      fixedBy1Retry,
      retries2Passed,
      retries2Failed,
      stillFailingAfterRetries,
      retryDistribution
    };
  }, [flakyAnalysis]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <ParticleField />
        <div className="backdrop-blur-xl bg-white/10 dark:bg-black/10 border border-white/20 dark:border-white/10 rounded-3xl p-8 text-center">
          <PulsingDot size="lg" className="mx-auto mb-4" />
          <div className="text-lg font-medium text-slate-700 dark:text-slate-300">
            Analyzing flaky patterns...
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">

      <div className="max-w-7xl mx-auto space-y-4 relative z-10">

        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>

        <Tabs defaultValue="analysis" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-[800px] mb-6">
            <TabsTrigger value="today" className="relative">
              Today's Flaky
              <span className="ml-2 flex h-2 w-2 rounded-full bg-amber-600 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="analysis" className="relative">
              Flaky Analysis
              <span className="ml-2 flex h-2 w-2 rounded-full bg-yellow-600 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="tags">Tags Analysis</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="today">
            <TodaysFlaky flakyTests={flakyAnalysis.flakyTests} testGroups={flakyAnalysis.testGroups} />
          </TabsContent>

          <TabsContent value="analysis">

            {/* Particle Field Background */}
            {/* <ParticleField particleCount={20} className="opacity-40" /> */}

            {/* <div className="space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-yellow-500/10 dark:bg-yellow-400/10 text-yellow-600 dark:text-yellow-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-yellow-200/30 dark:border-yellow-400/20 animate-scale-in">
              <PulsingDot color="yellow" size="sm" />
              <TypewriterText text="Flaky Test Analysis - Active" delay={1000} speed={100} />
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light tracking-tight leading-none">
              <div className="animate-slide-in-left">
                <ShinyText 
                  text="Flaky Insights" 
                  disabled={false} 
                  speed={3} 
                  className="bg-gradient-to-r from-yellow-600 via-orange-600 to-red-600 bg-clip-text text-transparent"
                />
              </div>
              <span className="text-2xl md:text-3xl lg:text-4xl font-normal mt-4 block animate-slide-in-right">
                <ShinyText 
                  text="Identify & Resolve Test Instability" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-600 dark:text-gray-400"
                />
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
              Advanced analytics to detect, analyze, and track flaky test patterns for improved test reliability
            </p>
          </div> */}

            {/* iOS-style feature badges with staggered animations */}
            {/* <div className="flex items-center justify-center gap-3 flex-wrap">
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-1" glowColor="yellow">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="yellow" size="sm" />
                Flakiness Detection
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-2" glowColor="orange">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="orange" size="sm" />
                Pattern Analysis
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-3" glowColor="red">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="red" size="sm" />
                Stability Insights
              </div>
            </GlowingCard>
          </div> */}



            {/* Flaky Overview with iOS glassmorphism cards */}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">Flaky Tests</CardTitle>
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-3xl font-bold bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent">
                    {flakyAnalysis.flakyTests.length}
                  </div>
                  <div className="flex items-center gap-2">
                    <PulsingDot size="sm" />
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Tests showing instability
                    </p>
                  </div>
                </CardContent>
              </GlowingCard>

              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">Flakiness Score</CardTitle>
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                    {(flakyAnalysis.overallScore * 100).toFixed(1)}%
                  </div>
                  <Progress
                    value={flakyAnalysis.overallScore * 100}
                    className="h-2 bg-white/20 [&>div]:bg-gradient-to-r [&>div]:from-orange-400 [&>div]:to-red-500"
                  />
                </CardContent>
              </GlowingCard>



              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">High Priority</CardTitle>
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                    <Target className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-3xl font-bold bg-gradient-to-r from-red-600 to-red-700 bg-clip-text text-transparent">
                    {flakyAnalysis.flakyTests.filter(t => t.flakinessScore > 0.5).length}
                  </div>
                  <div className="flex items-center gap-2">
                    <PulsingDot size="sm" />
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Score &gt; 50%
                    </p>
                  </div>
                </CardContent>
              </GlowingCard>
            </div>

            {/* Flakiness Trends & Insights */}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
                <CardHeader className="border-b border-white/20 dark:border-white/10 pb-4">
                  <CardTitle className="flex items-center gap-3 text-lg font-bold text-slate-800 dark:text-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4 text-white" />
                    </div>
                    Flakiness Trend
                  </CardTitle>
                  <CardDescription className="text-slate-600 dark:text-slate-400">
                    7-day flakiness score history
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <FlakinessTrendChart data={flakinessTrendData} />
                </CardContent>
              </GlowingCard>
              {/* Enhanced Retry Analysis*/}

              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden">
                <CardHeader className="border-b border-white/20 dark:border-white/10 pb-6">
                  <CardTitle className="flex items-center gap-3 text-xl font-bold text-slate-800 dark:text-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-400 to-cyan-500 flex items-center justify-center">
                      <RotateCcw className="h-4 w-4 text-white" />
                    </div>
                    Retry Analysis & Resolution Workflow
                  </CardTitle>
                  <CardDescription className="text-slate-600 dark:text-slate-400 text-base">
                    Understanding retry patterns and actionable fix strategies
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-6">

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Retry Effectiveness Analysis */}
                    <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                      <h4 className="font-semibold mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        Flaky Test Retry Analysis
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Retry patterns within flaky tests</p>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <div className="text-lg font-bold text-green-600 dark:text-green-400">
                              {Math.round(retryMetrics.retrySuccessRate)}%
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">Retry Success Rate</div>
                          </div>
                          <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                              {retryMetrics.avgRetriesPerFlaky.toFixed(1)}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">Avg Retries per Flaky</div>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between p-2.5 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <span className="text-xs text-slate-700 dark:text-slate-300">Fixed by 1 retry</span>
                            <span className="font-semibold text-green-600 dark:text-green-400 bg-white/20 dark:bg-black/20 px-2.5 py-1 rounded-lg text-xs">
                              {retryMetrics.fixedBy1Retry}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <span className="text-xs text-slate-700 dark:text-slate-300">2 retries (passed)</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400 bg-white/20 dark:bg-black/20 px-2.5 py-1 rounded-lg text-xs">
                              {retryMetrics.retries2Passed}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <span className="text-xs text-slate-700 dark:text-slate-300">2 retries (failed)</span>
                            <span className="font-semibold text-orange-600 dark:text-orange-400 bg-white/20 dark:bg-black/20 px-2.5 py-1 rounded-lg text-xs">
                              {retryMetrics.retries2Failed}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                            <span className="text-xs text-slate-700 dark:text-slate-300">Still failing after retries</span>
                            <span className="font-semibold text-red-600 dark:text-red-400 bg-white/20 dark:bg-black/20 px-2.5 py-1 rounded-lg text-xs">
                              {retryMetrics.stillFailingAfterRetries}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Retry Pattern Distribution */}
                    <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                      <h4 className="font-semibold mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Target className="h-4 w-4" />
                        Retry Pattern Distribution
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Execution breakdown by retry count</p>
                      <div className="space-y-3">
                        {[
                          { label: 'No retries', count: retryMetrics.retryDistribution.none, color: 'bg-slate-500', textColor: 'text-slate-600 dark:text-slate-400' },
                          { label: '1 retry', count: retryMetrics.retryDistribution.one, color: 'bg-blue-500', textColor: 'text-blue-600 dark:text-blue-400' },
                          { label: '2 retries', count: retryMetrics.retryDistribution.two, color: 'bg-amber-500', textColor: 'text-amber-600 dark:text-amber-400' }
                        ].map((item, idx) => {
                          const total = Object.values(retryMetrics.retryDistribution).reduce((a, b) => a + b, 0);
                          const percentage = total > 0 ? (item.count / total) * 100 : 0;
                          return (
                            <div key={idx} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                                <span className={`font-semibold ${item.textColor}`}>
                                  {item.count} ({percentage.toFixed(0)}%)
                                </span>
                              </div>
                              <div className="h-2 bg-white/20 dark:bg-black/20 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${item.color} transition-all duration-500`}
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-4 pt-4 border-t border-white/20 dark:border-white/10">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-400">Total Executions</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {Object.values(retryMetrics.retryDistribution).reduce((a, b) => a + b, 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                </CardContent>
              </GlowingCard >
            </div>



            {/* Flaky Tests List with expandable LineChart */}

            <Card className="backdrop-blur-xl bg-white/30 dark:bg-black/30 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden shadow-xl">
              <CardHeader className="border-b border-white/20 dark:border-white/10 pb-6">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-3 text-xl font-bold text-slate-800 dark:text-slate-200">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                        <AlertTriangle className="h-4 w-4 text-white" />
                      </div>
                      Flaky Test Analysis
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400 text-base mt-1">
                      Tests with inconsistent results and retry patterns — expand to see full history
                    </CardDescription>
                  </div>
                  {copilotReady && (
                    <div className="flex items-center gap-2">
                      {bulkFlakyAnalysis && !isBulkAnalyzing && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 border-purple-500/30 text-purple-600 dark:text-purple-400"
                          onClick={() => setBulkFlakyOpen(true)}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          View Analysis
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBulkAnalyzing}
                        onClick={async () => {
                          if (isBulkAnalyzing) return;
                          setIsBulkAnalyzing(true);
                          try {
                            const ai = getObservabilityAI();
                            const items = enrichedFlakyAnalysis.map(ef => ({
                              testName: ef.test.testName,
                              flakinessScore: ef.test.flakinessScore,
                              passCount: ef.test.passCount,
                              failCount: ef.test.failCount,
                              totalRetries: ef.test.totalRetries,
                              totalExecutions: ef.test.totalExecutions,
                              suiteName: ef.suiteName,
                            }));
                            const result = await ai.analyzeFlakyTests(items);
                            setBulkFlakyAnalysis(result);
                            setBulkFlakyOpen(true);
                          } catch (err) {
                            console.error('Bulk flaky analysis failed:', err);
                          } finally {
                            setIsBulkAnalyzing(false);
                          }
                        }}
                        className="gap-2 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                      >
                        {isBulkAnalyzing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {isBulkAnalyzing ? 'Analyzing…' : 'Analyze All Flaky Tests'}
                      </Button>
                    </div>
                  )}
                  <div className="text-sm text-slate-500 font-mono">
                    Showing {Math.min((currentPage - 1) * itemsPerPage + 1, enrichedFlakyAnalysis.length)} - {Math.min(currentPage * itemsPerPage, enrichedFlakyAnalysis.length)} of {enrichedFlakyAnalysis.length}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-white/20 dark:border-white/5 hover:bg-transparent">
                        <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Test</TableHead>
                        <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Executions</TableHead>
                        <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Pass/Fail</TableHead>
                        <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Retries</TableHead>
                        <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Flakiness</TableHead>
                        <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Last Run</TableHead>
                        <TableHead className="w-[60px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedAnalysis.map((ef) => {
                        const isExpanded = expandedAnalysisTest === ef.test.testName;
                        return (
                          <>
                            <TableRow
                              key={ef.test.testName}
                              className={cn(
                                "border-b border-white/10 dark:border-white/5 hover:bg-white/5 dark:hover:bg-white/5 transition-colors cursor-pointer",
                                isExpanded && "bg-white/10 dark:bg-white/10"
                              )}
                              onClick={() => setExpandedAnalysisTest(isExpanded ? null : ef.test.testName)}
                            >
                              <TableCell className="font-medium">
                                <div className="space-y-1">
                                  <span className="text-slate-800 dark:text-slate-200 text-sm" title={ef.test.testName}>
                                    {ef.test.testName}
                                  </span>
                                  {ef.suiteName && (
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                      {ef.suiteName}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="secondary" className="bg-slate-500/20 text-slate-700 dark:text-slate-300">
                                  {ef.test.totalExecutions}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                <div className="flex items-center justify-center gap-2">
                                  <span className="flex items-center gap-1 text-xs">
                                    <CheckCircle className="h-3 w-3 text-green-500" />
                                    {ef.test.passCount}
                                  </span>
                                  <span className="text-slate-400">/</span>
                                  <span className="flex items-center gap-1 text-xs">
                                    <XCircle className="h-3 w-3 text-red-500" />
                                    {ef.test.failCount}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                {ef.test.totalRetries > 0 ? (
                                  <Badge variant="secondary" className="bg-blue-500/20 text-blue-700 dark:text-blue-300">
                                    {ef.test.totalRetries}
                                  </Badge>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "font-semibold",
                                    ef.test.flakinessScore > 0.7
                                      ? "bg-red-500/20 text-red-700 dark:text-red-300"
                                      : ef.test.flakinessScore > 0.4
                                        ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                        : "bg-yellow-500/20 text-yellow-700 dark:text-yellow-300"
                                  )}
                                >
                                  {(ef.test.flakinessScore * 100).toFixed(0)}%
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center text-xs text-slate-500 dark:text-slate-400">
                                {ef.test.lastExecution.toLocaleDateString()}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedAnalysisTest(isExpanded ? null : ef.test.testName);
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
                                    {/* Baseline & Deviation */}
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

                                    {/* Historical Duration Chart */}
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
                                        <div className="text-lg font-bold text-green-600 dark:text-green-400">
                                          {ef.test.passCount}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">Total Passes</div>
                                      </div>
                                      <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                        <div className="text-lg font-bold text-red-600 dark:text-red-400">
                                          {ef.test.failCount}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">Total Failures</div>
                                      </div>
                                      <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                        <div className="text-lg font-bold text-orange-600 dark:text-orange-400">
                                          {ef.test.totalRetries}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">Total Retries</div>
                                      </div>
                                      <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                        <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                                          {ef.test.totalExecutions}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">Total Executions</div>
                                      </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex gap-2 pt-2 pb-2">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!ef.executions.length) return;
                                          const url = getPlaywrightReportUrl(ef.executions[0]);
                                          if (url) {
                                            openReportUrl(url);
                                          } else {
                                            toast({ title: "Report Not Found", description: "No report URL could be generated for this test.", variant: "destructive" });
                                          }
                                        }}
                                      >
                                        <ExternalLink className="h-3 w-3 mr-2 text-slate-500" />
                                        View Report
                                      </Button>
                                    </div>

                                    {/* Attachments — latest failed retry attempt only */}
                                    {(() => {
                                      // Find the most recent execution that had retries
                                      const mostRecentExec = ef.executions
                                        .filter(e => e.retryAttempts && e.retryAttempts.length > 0)
                                        .sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0))[0];

                                      if (!mostRecentExec) return null;

                                      // Find the last failed retry attempt (iterate in reverse)
                                      const attempts = mostRecentExec.retryAttempts!;
                                      let lastFailedAttempt: typeof attempts[0] | undefined;
                                      let lastFailedIdx = -1;
                                      for (let i = attempts.length - 1; i >= 0; i--) {
                                        if (attempts[i].status === 'failed' || attempts[i].status === 'broken') {
                                          lastFailedAttempt = attempts[i];
                                          lastFailedIdx = i;
                                          break;
                                        }
                                      }

                                      // If no failed attempt found, the test ultimately passed — no attachments to show
                                      if (!lastFailedAttempt?.attachments?.length) return null;

                                      return (
                                        <div className="mt-4">
                                          <AttachmentGallery
                                            attachments={lastFailedAttempt.attachments}
                                            project={mostRecentExec.project}
                                            folderName={mostRecentExec.folderName}
                                            title={
                                              <span className="flex items-center gap-2">
                                                <span>Attachments</span>
                                                <span className="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold">
                                                  Attempt {lastFailedIdx + 1}
                                                </span>
                                                <span className="text-red-500 font-normal">(Failed)</span>
                                              </span>
                                            }
                                          />
                                        </div>
                                      );
                                    })()}

                                    {/* AI Flaky Insight */}
                                    {copilotReady && !aiFlakyInsights[ef.test.testName] && (
                                      <div className="flex items-center gap-2 pt-2">
                                        <AIAnalyzeButton
                                          label="Explain Flakiness"
                                          disabled={!copilotReady}
                                          onAnalyze={async () => {
                                            const ai = getObservabilityAI();
                                            const errorMessages = ef.history
                                              .filter((h: any) => h.error)
                                              .map((h: any) => h.error as string);
                                            const recentHistory = ef.history.slice(-10).map((h: any) => ({
                                              status: h.status,
                                              duration: h.duration,
                                            }));
                                            const result = await ai.explainFlakiness(
                                              ef.test.testName,
                                              ef.test.passCount,
                                              ef.test.failCount,
                                              ef.test.flakinessScore * 100,
                                              recentHistory,
                                              errorMessages,
                                            );
                                            setAiFlakyInsights(prev => ({ ...prev, [ef.test.testName]: result }));
                                            setFlakyInsightDialogKey(ef.test.testName);
                                          }}
                                        />
                                        <span className="text-[10px] text-muted-foreground">Ask Copilot why this test is flaky</span>
                                      </div>
                                    )}
                                    {copilotReady && aiFlakyInsights[ef.test.testName] && (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 mt-2"
                                        onClick={(e) => { e.stopPropagation(); setFlakyInsightDialogKey(ef.test.testName); }}
                                      >
                                        <Sparkles className="h-3 w-3" />
                                        View AI Analysis
                                      </Button>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </>
                        );
                      })}
                      {paginatedAnalysis.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No flaky tests found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination Controls */}
                {totalAnalysisPages > 1 && (
                  <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 px-6 pb-6">
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, enrichedFlakyAnalysis.length)} of {enrichedFlakyAnalysis.length} flaky tests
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
                        {Array.from({ length: Math.min(5, totalAnalysisPages) }, (_, i) => {
                          let pageNum;
                          if (totalAnalysisPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalAnalysisPages - 2) {
                            pageNum = totalAnalysisPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          return (
                            <Button
                              key={pageNum}
                              variant={pageNum === currentPage ? "default" : "outline"}
                              size="sm"
                              className="w-8 h-8 p-0"
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        })}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalAnalysisPages, p + 1))}
                        disabled={currentPage === totalAnalysisPages}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

          </TabsContent>

          <TabsContent value="tags">
            <TagsAnalysis tests={instabilityTests} />
          </TabsContent>

          <TabsContent value="performance">
            <PerformanceMonitor tests={instabilityTests} />
          </TabsContent>
        </Tabs>

      </div >
    </div >

    {/* Per-test Flaky Insight Dialog */}
    {flakyInsightDialogKey && aiFlakyInsights[flakyInsightDialogKey] && (
      <Dialog open={!!flakyInsightDialogKey} onOpenChange={(open) => { if (!open) setFlakyInsightDialogKey(null); }}>
        <DialogContent className="max-w-5xl h-[82vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <Sparkles className="h-5 w-5 text-amber-500" />
              AI Flaky Test Analysis
            </DialogTitle>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">{flakyInsightDialogKey}</p>
          </DialogHeader>
          <div className="flex flex-1 min-h-0 divide-x divide-slate-200 dark:divide-slate-700">
            {/* Left: text analysis */}
            <div className="flex-1 overflow-auto">
              <div className="p-5 space-y-4">
                {(() => {
                  const insight = aiFlakyInsights[flakyInsightDialogKey];
                  return (
                    <>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400 mb-1">Explanation</p>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{insight.explanation}</p>
                      </div>
                      {insight.likelyCauses?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400 mb-1">Likely Causes</p>
                          <ul className="space-y-1">
                            {insight.likelyCauses.map((c, i) => (
                              <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex gap-2">
                                <span className="text-amber-500 mt-0.5">•</span>
                                <span>{c}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {insight.stabilizationSteps?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400 mb-1">Stabilization Steps</p>
                          <ol className="space-y-1.5">
                            {insight.stabilizationSteps.map((s, i) => (
                              <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex gap-2">
                                <span className="text-xs font-bold text-amber-500 mt-0.5 w-5 flex-shrink-0">{i + 1}.</span>
                                <span>{s}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-slate-500">Priority:</span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          insight.priority === 'critical' ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' :
                          insight.priority === 'high' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' :
                          insight.priority === 'medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' :
                          'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}>{insight.priority}</span>
                        {insight.estimatedEffort && (
                          <span className="text-xs text-slate-500">Effort: <span className="font-medium text-slate-700 dark:text-slate-300">{insight.estimatedEffort}</span></span>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
            {/* Right: code fix */}
            {aiFlakyInsights[flakyInsightDialogKey]?.codeSnippet && (
              <div className="w-[45%] flex-shrink-0 flex flex-col bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-700 flex-shrink-0">
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Suggested Fix</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 text-slate-400 hover:text-slate-200"
                    onClick={() => navigator.clipboard.writeText(aiFlakyInsights[flakyInsightDialogKey]?.codeSnippet ?? '')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  <pre className="text-sm text-slate-200 whitespace-pre-wrap break-words font-mono">{aiFlakyInsights[flakyInsightDialogKey].codeSnippet}</pre>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    )}

    {/* Bulk Flaky Analysis Modal */}
    <Dialog open={bulkFlakyOpen} onOpenChange={setBulkFlakyOpen}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <Sparkles className="h-5 w-5 text-purple-500" />
            AI Flaky Test Analysis — All Tests
          </DialogTitle>
          {bulkFlakyAnalysis?.summary && (
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{bulkFlakyAnalysis.summary}</p>
          )}
        </DialogHeader>
        <div className="flex-1 overflow-auto p-6 space-y-6">
          {bulkFlakyAnalysis?.failurePatterns?.length ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Flaky Patterns Detected</h3>
              {bulkFlakyAnalysis.failurePatterns.map((pattern, i) => (
                <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{pattern.pattern}</p>
                    <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                      {pattern.count} tests
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">{pattern.rootCause}</p>
                  <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Recommended Fix</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{pattern.fix}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {bulkFlakyAnalysis?.prioritizedActions?.length ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Prioritized Actions</h3>
              <ol className="space-y-2">
                {bulkFlakyAnalysis.prioritizedActions.map((action, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="text-xs font-bold text-purple-500 mt-0.5 w-5 flex-shrink-0">{i + 1}.</span>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{action.action}</span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 capitalize border-purple-500/30 text-purple-600">
                          {action.priority}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{action.impact}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {bulkFlakyAnalysis?.healthRecommendations?.length ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Health Recommendations</h3>
              <ul className="space-y-1.5">
                {bulkFlakyAnalysis.healthRecommendations.map((rec, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-700 dark:text-slate-300">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
