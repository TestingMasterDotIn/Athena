import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, Layers, Filter, AlertCircle, Zap, Gauge, GitBranch } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";
import TimelineGanttChart from "@/components/charts/TimelineGanttChart";
import ExecutionVelocityChart from "@/components/charts/ExecutionVelocityChart";
import DurationDistributionChart from "@/components/charts/DurationDistributionChart";
import SlowestTestsChart from "@/components/charts/SlowestTestsChart";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from "@/components/ReactBitsAnimations";
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIBottleneckAnalysis, type AIDurationAnomaly, type AIParallelizationAdvice } from '@/services/ai/observabilityAIService';

// Helper function to format duration
const formatDuration = (durationMs: number): string => {
  // Handle edge cases
  if (!durationMs || durationMs === 0) return '0s';
  if (durationMs < 0) return 'N/A';

  // Convert from milliseconds to seconds
  const seconds = durationMs / 1000;
  const minutes = seconds / 60;
  const hours = minutes / 60;
  const days = hours / 24;

  // Format based on the largest appropriate unit
  if (days >= 1) {
    return `${days.toFixed(1)}d`;
  } else if (hours >= 1) {
    return `${hours.toFixed(1)}h`;
  } else if (minutes >= 1) {
    return `${minutes.toFixed(1)}m`;
  } else {
    return `${seconds.toFixed(1)}s`;
  }
};

import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";

export default function Timeline() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  const [groupBy, setGroupBy] = useState<'suite' | 'status'>('suite');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { configured: copilotReady } = useCopilotStatus();
  const [aiBottleneck, setAiBottleneck] = useState<AIBottleneckAnalysis | null>(null);
  const [aiAnomaly, setAiAnomaly] = useState<AIDurationAnomaly | null>(null);
  const [aiParallel, setAiParallel] = useState<AIParallelizationAdvice | null>(null);

  const timelineData = useMemo(() => {
    // Use real test data only - no mock data
    let allTests = testData?.tests || [];

    // Apply project filter
    // Apply project filter
    if (projectFilter !== 'all') {
      allTests = allTests.filter(test => test.packageName === projectFilter || test.project === projectFilter);
    }

    // Apply category filter
    if (selectedCategories.length > 0) {
      allTests = allTests.filter(test => test.category && selectedCategories.includes(test.category));
    }

    if (!allTests || allTests.length === 0) return { groups: [], stats: { aggregatedDuration: 0 } };

    const tests = allTests.filter(test => {
      // Apply status filter
      if (statusFilter !== 'all' && test.status !== statusFilter) return false;

      // Apply date filter
      if (dateRange.start || dateRange.end) {
        if (!test.time?.start) return false;
        const testTime = test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start;
        const testDate = new Date(testTime);

        if (isNaN(testDate.getTime())) return false;
        if (dateRange.start && testDate < dateRange.start) return false;
        if (dateRange.end && testDate > dateRange.end) return false;
      }

      return true;
    });

    const groups = new Map<string, TestBehavior[]>();

    tests.forEach(test => {
      let groupKey = '';

      switch (groupBy) {
        case 'suite':
          groupKey = test.suiteName || 'Unknown Suite';
          break;
        case 'status':
          groupKey = test.status || 'unknown';
          break;
      }

      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }
      groups.get(groupKey)?.push(test);
    });

    // Sum of individual test durations
    const validTests = tests.filter(t => t.time?.start && t.time?.stop);
    let aggregatedDuration = 0;

    if (validTests.length > 0) {
      aggregatedDuration = validTests.reduce((sum, t) => {
        if (t.duration) {
          return sum + t.duration;
        } else if (t.time?.start && t.time?.stop) {
          const start = t.time.start < 10000000000 ? t.time.start * 1000 : t.time.start;
          const stop = t.time.stop < 10000000000 ? t.time.stop * 1000 : t.time.stop;
          return sum + (stop - start);
        }
        return sum;
      }, 0);
    }

    return {
      groups: Array.from(groups.entries()).map(([name, tests]) => ({ name, tests })),
      stats: { aggregatedDuration }
    };
  }, [testData?.tests, groupBy, statusFilter, dateRange, projectFilter, selectedCategories]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const filteredTestsForStats = timelineData.groups.flatMap(g => g.tests);

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">

      <div className="max-w-7xl mx-auto space-y-4 relative z-10">
        {/* Particle Field Background */}
        {/* <ParticleField particleCount={15} className="opacity-30" /> */}

        {/* <div className="space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-violet-500/10 dark:bg-violet-400/10 text-violet-600 dark:text-violet-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-violet-200/30 dark:border-violet-400/20 animate-scale-in">
              <PulsingDot color="purple" size="sm" />
              <TypewriterText text="Timeline - Live" delay={1000} speed={100} />
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light tracking-tight leading-none">
              <div className="animate-slide-in-left">
                <ShinyText 
                  text="Timeline View" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-900 dark:text-white"
                />
              </div>
              <span className="text-2xl md:text-3xl lg:text-4xl font-normal mt-4 block animate-slide-in-right">
                <ShinyText 
                  text="Execution Analysis" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-600 dark:text-gray-400"
                />
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
              Visualize test execution flow and parallel processing efficiency
            </p>
          </div> */}

        {/* iOS-style feature badges with staggered animations */}
        {/* <div className="flex items-center justify-center gap-3 flex-wrap">
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-1" glowColor="violet">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="purple" size="sm" />
                Parallel Processing
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-2" glowColor="blue">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="blue" size="sm" />
                Execution Flow
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-3" glowColor="indigo">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="indigo" size="sm" />
                Time Analysis
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-4" glowColor="cyan">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="cyan" size="sm" />
                Wait Time
              </div>
            </GlowingCard>
          </div> */}

        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>

        {/* Enhanced Controls with iOS styling */}

        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="violet">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900 dark:text-white">
              <div className="p-2 bg-violet-500/10 rounded-lg">
                <Filter className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              Timeline Controls
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4 items-center">
              <div className="flex items-center gap-4 flex-wrap">

                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Group by:</span>
                  <Select value={groupBy} onValueChange={(value: 'suite' | 'status') => setGroupBy(value)}>
                    <SelectTrigger className="w-[120px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                      <SelectItem value="suite">Suite</SelectItem>
                      <SelectItem value="status">Status</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Status:</span>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[120px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="passed">Passed</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                      <SelectItem value="broken">Broken</SelectItem>
                      <SelectItem value="skipped">Skipped</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

            </div>
          </CardContent>
        </GlowingCard>


        {/* Filter Summary */}
        {(statusFilter !== 'all') && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <div className="text-sm text-blue-700 dark:text-blue-300">
              <strong>Active Filters:</strong>
              {statusFilter !== 'all' && <span className="ml-2">Status: {statusFilter}</span>}
              <span className="ml-2">• Showing {filteredTestsForStats.length} of {testData?.tests?.length || 0} tests</span>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          <GlowingCard className="bg-white dark:bg-gray-800 border border-violet-200/30 dark:border-violet-800/30" glowColor="violet">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-violet-700 dark:text-violet-300">Total Duration</CardTitle>
              <div className="p-2 bg-violet-500/10 rounded-lg">
                <Clock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-violet-700 dark:text-violet-300">
                {formatDuration(timelineData.stats.aggregatedDuration)}
              </div>
              <p className="text-xs text-violet-600/70 dark:text-violet-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="purple" size="sm" />
                Sum of all test durations
              </p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="bg-white dark:bg-gray-800 border border-indigo-200/30 dark:border-indigo-800/30" glowColor="indigo">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-indigo-700 dark:text-indigo-300">Test Groups</CardTitle>
              <div className="p-2 bg-indigo-500/10 rounded-lg">
                <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{timelineData.groups.length}</div>
              <p className="text-xs text-indigo-600/70 dark:text-indigo-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="indigo" size="sm" />
                {filteredTestsForStats.length} tests
              </p>
            </CardContent>
          </GlowingCard>

        </div>

        {/* Enhanced Timeline Chart with iOS styling */}


        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="cyan">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 rounded-lg">
                  <Layers className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Duration Distribution</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Test duration breakdown by time buckets
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <DurationDistributionChart tests={filteredTestsForStats} />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="red">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-500/10 rounded-lg">
                  <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Top 10 Slowest Tests</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Review bottlenecks and performance issues
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <SlowestTestsChart tests={filteredTestsForStats} />
            </CardContent>
          </GlowingCard>
        </div>

        {/* AI-Powered Analysis Section */}
        {copilotReady && (
          <div className="space-y-6">
            {/* AI Bottleneck Analyzer */}
            <Card className="border-orange-200/50 dark:border-orange-800/30 bg-gradient-to-r from-orange-50/50 to-amber-50/50 dark:from-orange-950/20 dark:to-amber-950/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-500/10 rounded-lg">
                      <Gauge className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium text-orange-600 dark:text-orange-400">AI Bottleneck Analyzer</CardTitle>
                      <CardDescription>Identify performance bottlenecks and get optimization suggestions</CardDescription>
                    </div>
                  </div>
                  <AIAnalyzeButton
                    label="Analyze Bottlenecks"
                    disabled={!copilotReady || filteredTestsForStats.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const testPayload = filteredTestsForStats.map(t => ({
                        name: t.name || t.testName || 'Unknown',
                        duration: t.duration || 0,
                        status: t.status || 'unknown',
                        suite: t.suiteName || undefined,
                      }));
                      const result = await ai.analyzeBottlenecks(testPayload);
                      setAiBottleneck(result);
                    }}
                    size="sm"
                  />
                </div>
              </CardHeader>
              {aiBottleneck && (
                <CardContent className="pt-0">
                  <AIInsightPanel
                    title="Bottleneck Analysis"
                    content={aiBottleneck.narrative}
                    items={[
                      { label: 'Potential Time Savings', value: aiBottleneck.totalTimeSavings },
                      ...(aiBottleneck.bottlenecks || []).map(b => ({
                        label: b.testName.length > 50 ? b.testName.substring(0, 50) + '…' : b.testName,
                        value: `${b.severity} — ${b.suggestion}`,
                      })),
                    ]}
                    secondaryItems={(aiBottleneck.actionItems || []).map((a, i) => ({ label: `Action ${i + 1}`, value: a }))}
                    onDismiss={() => setAiBottleneck(null)}
                  />
                </CardContent>
              )}
            </Card>

            {/* AI Duration Anomaly Detector */}
            <Card className="border-rose-200/50 dark:border-rose-800/30 bg-gradient-to-r from-rose-50/50 to-pink-50/50 dark:from-rose-950/20 dark:to-pink-950/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-rose-500/10 rounded-lg">
                      <Zap className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium text-rose-600 dark:text-rose-400">AI Duration Anomaly Detector</CardTitle>
                      <CardDescription>Spot tests with unusual duration patterns using statistical analysis</CardDescription>
                    </div>
                  </div>
                  <AIAnalyzeButton
                    label="Detect Anomalies"
                    disabled={!copilotReady || filteredTestsForStats.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const testPayload = filteredTestsForStats.map(t => ({
                        name: t.name || t.testName || 'Unknown',
                        duration: t.duration || 0,
                        status: t.status || 'unknown',
                        suite: t.suiteName || undefined,
                      }));
                      const result = await ai.detectDurationAnomalies(testPayload);
                      setAiAnomaly(result);
                    }}
                    size="sm"
                  />
                </div>
              </CardHeader>
              {aiAnomaly && (
                <CardContent className="pt-0">
                  <AIInsightPanel
                    title="Duration Anomalies"
                    content={aiAnomaly.narrative}
                    items={[
                      { label: 'Trend', value: aiAnomaly.trend },
                      ...(aiAnomaly.anomalies || []).map(a => ({
                        label: a.testName.length > 50 ? a.testName.substring(0, 50) + '…' : a.testName,
                        value: `Expected ${a.expectedDuration}, got ${a.actualDuration} (${a.deviation})`,
                      })),
                    ]}
                    secondaryItems={(aiAnomaly.actionItems || []).map((a, i) => ({ label: `Action ${i + 1}`, value: a }))}
                    onDismiss={() => setAiAnomaly(null)}
                  />
                </CardContent>
              )}
            </Card>

            {/* AI Parallelization Advisor */}
            <Card className="border-teal-200/50 dark:border-teal-800/30 bg-gradient-to-r from-teal-50/50 to-emerald-50/50 dark:from-teal-950/20 dark:to-emerald-950/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-teal-500/10 rounded-lg">
                      <GitBranch className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium text-teal-600 dark:text-teal-400">AI Parallelization Advisor</CardTitle>
                      <CardDescription>Get recommendations on optimal test distribution across workers</CardDescription>
                    </div>
                  </div>
                  <AIAnalyzeButton
                    label="Advise Parallelization"
                    disabled={!copilotReady || filteredTestsForStats.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const testPayload = filteredTestsForStats.map(t => ({
                        name: t.name || t.testName || 'Unknown',
                        duration: t.duration || 0,
                        suite: t.suiteName || undefined,
                      }));
                      const groupPayload = timelineData.groups.map(g => ({
                        name: g.name,
                        testCount: g.tests.length,
                        totalDuration: g.tests.reduce((s, t) => s + (t.duration || 0), 0),
                      }));
                      const result = await ai.adviseParallelization(testPayload, groupPayload);
                      setAiParallel(result);
                    }}
                    size="sm"
                  />
                </div>
              </CardHeader>
              {aiParallel && (
                <CardContent className="pt-0">
                  <AIInsightPanel
                    title="Parallelization Recommendations"
                    content={aiParallel.narrative}
                    items={[
                      { label: 'Current Efficiency', value: aiParallel.currentEfficiency },
                      { label: 'Optimal Workers', value: String(aiParallel.optimalWorkerCount) },
                      ...(aiParallel.recommendations || []).map(r => ({
                        label: `${r.impact} impact / ${r.effort} effort`,
                        value: `${r.action} — saves ${r.estimatedSaving}`,
                      })),
                    ]}
                    secondaryItems={(aiParallel.actionItems || []).map((a, i) => ({ label: `Action ${i + 1}`, value: a }))}
                    onDismiss={() => setAiParallel(null)}
                  />
                </CardContent>
              )}
            </Card>
          </div>
        )}

      </div>
    </div>
  );
}
