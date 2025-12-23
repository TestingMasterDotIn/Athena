
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, AlertTriangle, CheckCircle, Activity, Gauge, Target, Clock, Zap, Layers } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import TestStatusChart from "@/components/charts/TestStatusChart";
import TestTimeSeriesChart from "@/components/charts/TestTimeSeriesChart";
import SuitePerformanceChart from "@/components/charts/SuitePerformanceChart";
import TestSuiteGrowthChart from "@/components/charts/TestSuiteGrowthChart";
import TopSlowestTestsChart from "@/components/charts/TopSlowestTestsChart";
import RetryDistributionChart from "@/components/charts/RetryDistributionChart";
import FailureAnalysisChart from "@/components/charts/FailureAnalysisChart";
import { GlowingCard, PulsingDot } from "@/components/ReactBitsAnimations";

import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";
import { QualityRadarWidget } from "@/components/dashboard/QualityRadarWidget";

export default function Dashboard() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  // Removed local dateRange state and handler

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Apply project filter to tests
  // Apply filters to tests
  const filteredTestData = testData?.tests ? testData.tests.filter(t => {
    // Project filter
    if (projectFilter !== 'all' && t.packageName !== projectFilter && t.project !== projectFilter) return false;

    // Category filter
    if (selectedCategories.length > 0 && (!t.category || !selectedCategories.includes(t.category))) return false;

    // Date filter
    if (dateRange.start || dateRange.end) {
      if (!t.time?.start) return false;
      const testDate = new Date(t.time.start);
      if (isNaN(testDate.getTime())) return false;
      if (dateRange.start && testDate < dateRange.start) return false;
      if (dateRange.end && testDate > dateRange.end) return false;
    }

    return true;
  }) : [];

  // Calculate flaky tests
  const flakyCount = (() => {
    if (!filteredTestData.length) return 0;

    const testGroups = new Map<string, any[]>();
    filteredTestData.forEach(test => {
      const key = String(test.name || '');
      if (!testGroups.has(key)) {
        testGroups.set(key, []);
      }
      testGroups.get(key)!.push(test);
    });

    let count = 0;
    testGroups.forEach((executions) => {
      const passCount = executions.filter(t => t.status === 'passed').length;
      const failCount = executions.filter(t => t.status === 'failed' || t.status === 'broken').length;
      const totalRetries = executions.reduce((sum, t) => sum + (t.retryCount || 0), 0);

      let flakinessScore = 0;
      if (passCount > 0 && failCount > 0) {
        flakinessScore = Math.min(passCount, failCount) / (passCount + failCount);
      }
      if (totalRetries > 0) {
        flakinessScore = Math.max(flakinessScore, totalRetries / executions.length);
      }

      if (flakinessScore > 0.1 || totalRetries > 0) {
        count++;
      }
    });
    return count;
  })();

  const stats = filteredTestData.length > 0 ? {
    total: filteredTestData.length,
    passed: filteredTestData.filter(t => t.status === 'passed').length,
    failed: filteredTestData.filter(t => t.status === 'failed').length,
    broken: filteredTestData.filter(t => t.status === 'broken').length,
    skipped: filteredTestData.filter(t => t.status === 'skipped').length,
    flaky: flakyCount,
    avgDuration: filteredTestData.length > 0 ?
      filteredTestData.reduce((sum, t) => sum + (t.duration || 0), 0) / filteredTestData.length : 0,
    passRate: (() => {
      const executed = filteredTestData.filter(t => t.status !== 'skipped').length;
      const passed = filteredTestData.filter(t => t.status === 'passed').length;
      return executed > 0 ? Math.round((passed / executed) * 100) : 0;
    })()
  } : {
    total: 0, passed: 0, failed: 0, broken: 0, skipped: 0, flaky: 0, avgDuration: 0, passRate: 0
  };

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">

      <div className="max-w-7xl mx-auto space-y-4 relative z-10">

        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>

        {/* Particle Field Background */}
        {/* <ParticleField particleCount={15} className="opacity-30" /> */}

        {/* <div className="space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-blue-200/30 dark:border-blue-400/20 animate-scale-in">
              <PulsingDot color="blue" size="sm" />
              <TypewriterText text="Analytics Dashboard - Live" delay={1000} speed={100} />
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light tracking-tight leading-none">
              <div className="animate-slide-in-left">
                <ShinyText 
                  text="Dashboard" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-900 dark:text-white"
                />
              </div>
              <span className="text-2xl md:text-3xl lg:text-4xl font-normal mt-4 block animate-slide-in-right">
                <ShinyText 
                  text="Real-time Analytics & Metrics Dashboard" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-600 dark:text-gray-400"
                />
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
              Interactive data visualization and performance analytics for test execution insights
            </p>
          </div> */}

        {/* iOS-style feature badges with staggered animations */}
        {/* <div className="flex items-center justify-center gap-3 flex-wrap">
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-1" glowColor="blue">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="blue" size="sm" />
                Data Visualization
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-2" glowColor="teal">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="teal" size="sm" />
                Metrics Analysis
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-3" glowColor="indigo">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="indigo" size="sm" />
                Performance Insights
              </div>
            </GlowingCard>
          </div> */}

        {/* Header with Date Filter */}




        {/* Enhanced Key Metrics Cards with iOS styling */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">

          <QualityRadarWidget tests={filteredTestData || []} />

          <GlowingCard className="bg-white dark:bg-gray-800 border border-blue-200/30 dark:border-blue-800/30" glowColor="blue">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-300">Total Tests</CardTitle>
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <CheckCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-700 dark:text-blue-300">{stats.total}</div>
              <div className="text-xs text-blue-600/70 dark:text-blue-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="blue" size="sm" />
                All test cases executed
              </div>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="bg-white dark:bg-gray-800 border border-green-200/30 dark:border-green-800/30" glowColor="emerald">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-green-700 dark:text-green-300">Pass Rate</CardTitle>
              <div className="p-2 bg-green-500/10 rounded-lg">
                <TrendingUp className="h-4 w-4 text-green-600 dark:text-green-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-700 dark:text-green-300">{stats.passRate}%</div>
              <div className="text-xs text-green-600/70 dark:text-green-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="emerald" size="sm" />
                {stats.passed} passed of {stats.total}
              </div>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="bg-white dark:bg-gray-800 border border-red-200/30 dark:border-red-800/30" glowColor="red">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-red-700 dark:text-red-300">Failed Tests</CardTitle>
              <div className="p-2 bg-red-500/10 rounded-lg">
                <TrendingDown className="h-4 w-4 text-red-600 dark:text-red-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-700 dark:text-red-300">{stats.failed + stats.broken}</div>
              <div className="text-xs text-red-600/70 dark:text-red-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="red" size="sm" />
                {stats.failed} failed, {stats.broken} broken
              </div>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="bg-white dark:bg-gray-800 border border-yellow-200/30 dark:border-orange-800/30" glowColor="orange">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-orange-700 dark:text-orange-300">Flaky Tests</CardTitle>
              <div className="p-2 bg-orange-500/10 rounded-lg">
                <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-700 dark:text-orange-300">{stats.flaky}</div>
              <div className="text-xs text-orange-600/70 dark:text-orange-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="orange" size="sm" />
                Tests with inconsistent results
              </div>
            </CardContent>
          </GlowingCard>

        </div>

        {/* Charts Section with iOS styling */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="purple">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <Activity className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Test Status Distribution</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Current test execution results breakdown
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <TestStatusChart
                passed={stats.passed}
                failed={stats.failed}
                broken={stats.broken}
                skipped={stats.skipped}
              />
            </CardContent>
          </GlowingCard>



          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Execution Trends</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Test results over time
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <TestTimeSeriesChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>

        </div>

        {/* New Charts Section - Performance & Stability */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="indigo">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-lg">
                  <Layers className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Suite Performance</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Test execution results by suite
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <SuitePerformanceChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="cyan">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Test Suite Growth</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Total tests over time
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <TestSuiteGrowthChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="orange">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/10 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Retry Distribution</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Tests requiring multiple attempts
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <RetryDistributionChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="red">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-500/10 rounded-lg">
                  <Target className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Top Failure Reasons</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Most common error messages
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <FailureAnalysisChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>
        </div>

        <div className="grid grid-cols-1 gap-6 mb-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="pink">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-pink-500/10 rounded-lg">
                  <Gauge className="h-5 w-5 text-pink-600 dark:text-pink-400" />
                </div>
                <div>
                  <CardTitle className="text-gray-900 dark:text-white">Slowest Tests</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Top 10 tests by execution duration
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <TopSlowestTestsChart tests={testData?.tests || []} />
            </CardContent>
          </GlowingCard>
        </div>

        {/* Enhanced Bottom Section with iOS styling */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          <GlowingCard className="bg-white dark:bg-gray-800 border border-indigo-200/30 dark:border-indigo-800/30" glowColor="indigo">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-lg">
                  <Clock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <CardTitle className="text-lg text-indigo-700 dark:text-indigo-300">Average Duration</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                {Math.round(stats.avgDuration / 1000)}s
              </div>
              <p className="text-sm text-indigo-600/70 dark:text-indigo-400/70 flex items-center gap-1 mt-1">
                <PulsingDot color="indigo" size="sm" />
                Per test execution
              </p>
            </CardContent>
          </GlowingCard>



          <GlowingCard className="bg-white dark:bg-gray-800 border border-pink-200/30 dark:border-pink-800/30" glowColor="pink">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-pink-500/10 rounded-lg">
                  <Layers className="h-5 w-5 text-pink-600 dark:text-pink-400" />
                </div>
                <CardTitle className="text-lg text-pink-700 dark:text-pink-300">Test Categories</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-pink-700 dark:text-pink-300">Functional</span>
                  <Badge variant="outline" className="border-pink-300 dark:border-pink-700 text-pink-700 dark:text-pink-300">75%</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-pink-700 dark:text-pink-300">Integration</span>
                  <Badge variant="outline" className="border-pink-300 dark:border-pink-700 text-pink-700 dark:text-pink-300">20%</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-pink-700 dark:text-pink-300">UI</span>
                  <Badge variant="outline" className="border-pink-300 dark:border-pink-700 text-pink-700 dark:text-pink-300">5%</Badge>
                </div>
              </div>
            </CardContent>
          </GlowingCard>



          <GlowingCard className="bg-white dark:bg-gray-800 border border-teal-200/30 dark:border-teal-800/30" glowColor="teal">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-500/10 rounded-lg">
                  <Zap className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                </div>
                <CardTitle className="text-lg text-teal-700 dark:text-teal-300">Execution Environment</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-teal-700 dark:text-teal-300">Threads</span>
                  <Badge variant="secondary" className="bg-teal-100/80 dark:bg-teal-900/80 text-teal-700 dark:text-teal-300">{testData?.threadCount || 1}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-teal-700 dark:text-teal-300">Parallel</span>
                  <Badge variant="secondary" className="bg-teal-100/80 dark:bg-teal-900/80 text-teal-700 dark:text-teal-300">{testData?.threadCount > 1 ? 'Yes' : 'No'}</Badge>
                </div>
              </div>
            </CardContent>
          </GlowingCard>

        </div>
      </div>
    </div>
  );
}
