import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Clock, Layers, Filter, Play, CheckCircle, XCircle, AlertCircle, MinusCircle, Activity } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";
import TimelineGanttChart from "@/components/charts/TimelineGanttChart";
import ThreadUtilizationChart from "@/components/charts/ThreadUtilizationChart";
import ExecutionVelocityChart from "@/components/charts/ExecutionVelocityChart";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from "@/components/ReactBitsAnimations";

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

export default function Timeline() {
  const { testData, loading } = useTestData();
  const { projectFilter } = useData();
  const [groupBy, setGroupBy] = useState<'thread' | 'suite' | 'status'>('thread');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showConcurrency, setShowConcurrency] = useState(true);
  const [dateFilter, setDateFilter] = useState<'today' | '3d' | '7d' | '14d' | '30d' | 'all'>('7d');

  const calculateConcurrentPeaks = (tests: TestBehavior[]) => {
    const events: { time: number; type: 'start' | 'end' }[] = [];

    tests.forEach(test => {
      if (test.time && test.time.start && test.time.stop) {
        events.push({ time: test.time.start, type: 'start' });
        events.push({ time: test.time.stop, type: 'end' });
      }
    });

    events.sort((a, b) => a.time - b.time);

    let concurrent = 0;
    let maxConcurrent = 0;

    events.forEach(event => {
      if (event.type === 'start') {
        concurrent++;
        maxConcurrent = Math.max(maxConcurrent, concurrent);
      } else {
        concurrent--;
      }
    });

    return maxConcurrent;
  };

  const timelineData = useMemo(() => {
    // Use real test data only - no mock data
    let allTests = testData?.tests || [];

    // Apply project filter
    if (projectFilter !== 'all') {
      allTests = allTests.filter(test => test.packageName === projectFilter);
    }

    if (!allTests || allTests.length === 0) return { groups: [], stats: { totalDuration: 0, parallelEfficiency: 0 } };

    // Apply date filter
    const now = new Date();
    const dateFilterMs = {
      'today': 24 * 60 * 60 * 1000,
      '3d': 3 * 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '14d': 14 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      'all': Infinity
    };

    const cutoffTime = dateFilter === 'all' ? 0 : now.getTime() - dateFilterMs[dateFilter];

    const tests = allTests.filter(test => {
      // Apply status filter
      if (statusFilter !== 'all' && test.status !== statusFilter) return false;

      // Apply date filter
      if (dateFilter !== 'all') {
        if (!test.time?.start) return false; // Skip tests without timestamps
        const testTime = test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start;
        if (testTime < cutoffTime) return false;
      }

      return true;
    });

    const groups = new Map<string, TestBehavior[]>();

    tests.forEach(test => {
      let groupKey = '';

      switch (groupBy) {
        case 'thread':
          groupKey = test.threadId || 'main';
          break;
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

    // Calculate total duration properly
    const validTests = tests.filter(t => t.time?.start && t.time?.stop);
    let totalDuration = 0;
    let aggregatedDuration = 0;

    if (validTests.length > 0) {
      // Convert timestamps to milliseconds if needed
      const startTimes = validTests.map(t => {
        const start = t.time!.start;
        return start < 10000000000 ? start * 1000 : start;
      });
      const stopTimes = validTests.map(t => {
        const stop = t.time!.stop;
        return stop < 10000000000 ? stop * 1000 : stop;
      });

      const minStart = Math.min(...startTimes);
      const maxStop = Math.max(...stopTimes);
      totalDuration = maxStop - minStart;

      // Sum of individual test durations (use validTests which are already filtered)
      aggregatedDuration = validTests.reduce((sum, t) => {
        // If duration is provided, use it; otherwise calculate from time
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

    const parallelEfficiency = totalDuration > 0 ? (aggregatedDuration / totalDuration) * 100 : 0;

    return {
      groups: Array.from(groups.entries()).map(([name, tests]) => ({ name, tests })),
      stats: { totalDuration, parallelEfficiency }
    };
  }, [testData?.tests, groupBy, statusFilter, dateFilter, projectFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Use filtered tests for maxConcurrent calculation
  const filteredTestsForStats = timelineData.groups.flatMap(g => g.tests);
  const maxConcurrent = calculateConcurrentPeaks(filteredTestsForStats);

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
          </div> */}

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
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Date:</span>
                  <Select value={dateFilter} onValueChange={(value: 'today' | '3d' | '7d' | '14d' | '30d' | 'all') => setDateFilter(value)}>
                    <SelectTrigger className="w-[120px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="3d">Last 3 days</SelectItem>
                      <SelectItem value="7d">Last 7 days</SelectItem>
                      <SelectItem value="14d">Last 14 days</SelectItem>
                      <SelectItem value="30d">Last 30 days</SelectItem>
                      <SelectItem value="all">All time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Group by:</span>
                  <Select value={groupBy} onValueChange={(value: 'thread' | 'suite' | 'status') => setGroupBy(value)}>
                    <SelectTrigger className="w-[120px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                      <SelectItem value="thread">Thread</SelectItem>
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

              <div className="flex items-center gap-2">
                <Switch
                  checked={showConcurrency}
                  onCheckedChange={setShowConcurrency}
                  className="data-[state=checked]:bg-violet-600"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Show Concurrency</span>
              </div>
            </div>
          </CardContent>
        </GlowingCard>


        {/* Filter Summary */}
        {(dateFilter !== 'all' || statusFilter !== 'all') && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <div className="text-sm text-blue-700 dark:text-blue-300">
              <strong>Active Filters:</strong>
              {dateFilter !== 'all' && <span className="ml-2">Date: {dateFilter === 'today' ? 'Today' : `Last ${dateFilter}`}</span>}
              {statusFilter !== 'all' && <span className="ml-2">Status: {statusFilter}</span>}
              <span className="ml-2">• Showing {filteredTestsForStats.length} of {testData?.tests?.length || 0} tests</span>
            </div>
          </div>
        )}

        {/* Enhanced Stats with iOS styling */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">

          <GlowingCard className="bg-white dark:bg-gray-800 border border-violet-200/30 dark:border-violet-800/30" glowColor="violet">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-violet-700 dark:text-violet-300">Total Duration</CardTitle>
              <div className="p-2 bg-violet-500/10 rounded-lg">
                <Clock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-violet-700 dark:text-violet-300">
                {formatDuration(timelineData.stats.totalDuration)}
              </div>
              <p className="text-xs text-violet-600/70 dark:text-violet-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="purple" size="sm" />
                Wall clock time
              </p>
            </CardContent>
          </GlowingCard>



          <GlowingCard className="bg-white dark:bg-gray-800 border border-blue-200/30 dark:border-blue-800/30" glowColor="blue">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-300">Parallel Efficiency</CardTitle>
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                {Math.round(timelineData.stats.parallelEfficiency)}%
              </div>
              <p className="text-xs text-blue-600/70 dark:text-blue-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="blue" size="sm" />
                CPU utilization
              </p>
            </CardContent>
          </GlowingCard>



          <GlowingCard className="bg-white dark:bg-gray-800 border border-emerald-200/30 dark:border-emerald-800/30" glowColor="emerald">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Max Concurrent</CardTitle>
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <Play className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{maxConcurrent}</div>
              <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="emerald" size="sm" />
                Peak threads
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

        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="purple">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 rounded-lg">
                <Activity className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Execution Timeline</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">
                  Interactive Gantt chart showing test execution flow
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="w-full">
              <TimelineGanttChart
                data={timelineData.groups}
                groupBy={groupBy}
                showConcurrency={showConcurrency}
              />
            </div>
          </CardContent>
        </GlowingCard>


        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="cyan">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 rounded-lg">
                  <Layers className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Thread Utilization</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Load distribution across threads
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ThreadUtilizationChart tests={filteredTestsForStats} />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="pink">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-pink-500/10 rounded-lg">
                  <Activity className="h-5 w-5 text-pink-600 dark:text-pink-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Execution Velocity</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Tests completed over time
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ExecutionVelocityChart tests={filteredTestsForStats} />
            </CardContent>
          </GlowingCard>
        </div>

      </div>
    </div>
  );
}
