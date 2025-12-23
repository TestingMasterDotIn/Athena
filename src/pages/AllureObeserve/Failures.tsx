import { useState, useMemo, useEffect } from "react";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, ChevronDown, TrendingUp, Bug, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior, FailureCluster } from "@/types/behaviors";
import { GlowingCard } from "@/components/ReactBitsAnimations";
import { cn } from "@/lib/utils";
import FailureTrendChart from "@/components/charts/FailureTrendChart";
import ErrorCategoryChart from "@/components/charts/ErrorCategoryChart";
import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";
import { FailureClusters } from "./components/FailureClusters";
import { EnvironmentMatrix } from "./components/EnvironmentMatrix";
import { PerformanceMonitor } from "./components/PerformanceMonitor";

export default function Failures() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  const [expandedClusters, setExpandedClusters] = useState<Set<number>>(new Set());
  const [expandedFailures, setExpandedFailures] = useState<Set<number>>(new Set());
  const [isTopFailuresExpanded, setIsTopFailuresExpanded] = useState(true);
  const [isErrorPatternsExpanded, setIsErrorPatternsExpanded] = useState(true);
  const [trendDays, setTrendDays] = useState<number | 'all'>(7);

  // Pagination states
  const [clusterPage, setClusterPage] = useState(1);
  const [failurePage, setFailurePage] = useState(1);
  const clustersPerPage = 5;
  const failuresPerPage = 5;

  // Filter tests by date range and project
  const filteredTests = useMemo(() => {
    if (!testData?.tests) return [];

    let filtered = testData.tests;

    // Apply project filter
    if (projectFilter !== 'all') {
      filtered = filtered.filter(test => test.packageName === projectFilter || test.project === projectFilter);
    }

    // Apply category filter
    if (selectedCategories.length > 0) {
      filtered = filtered.filter(test => test.category && selectedCategories.includes(test.category));
    }

    if (!dateRange?.start && !dateRange?.end) {
      return filtered;
    }

    return filtered.filter(test => {
      // Exclude tests without timestamps when date filtering
      if (!test.time?.start) return false;
      const testDate = new Date(test.time.start);
      if (isNaN(testDate.getTime())) return false;

      const afterStart = !dateRange.start || testDate >= dateRange.start;
      const beforeEnd = !dateRange.end || testDate <= dateRange.end;

      return afterStart && beforeEnd;
    });
  }, [testData?.tests, dateRange, projectFilter, selectedCategories]);

  const failureAnalysis = useMemo(() => {
    if (!filteredTests.length) return { clusters: [], topFailedTests: [] };

    const failedTests = filteredTests.filter(test =>
      test.status === 'failed' || test.status === 'broken'
    );

    // Group by error message patterns for better analysis
    const errorGroups = new Map<string, TestBehavior[]>();

    failedTests.forEach(test => {
      let errorKey = 'Unknown Error';

      if (test.statusDetails?.message) {
        // Use the first line of the error message for grouping
        errorKey = test.statusDetails.message.split('\n')[0].substring(0, 150);
      } else if (test.statusDetails?.trace) {
        // If no message, try to extract from stack trace
        const traceLine = test.statusDetails.trace.split('\n')[0];
        errorKey = traceLine.substring(0, 150);
      } else {
        // Fallback to test name and status for grouping
        errorKey = `${test.status.toUpperCase()}: ${test.name}`;
      }

      if (!errorGroups.has(errorKey)) {
        errorGroups.set(errorKey, []);
      }
      errorGroups.get(errorKey)!.push(test);
    });

    const clusters: FailureCluster[] = Array.from(errorGroups.entries())
      .map(([pattern, tests]) => {
        // Deduplicate tests within the cluster by name
        const uniqueTestsMap = new Map<string, TestBehavior>();
        const testCounts = new Map<string, number>();

        tests.forEach(test => {
          // Count frequency
          testCounts.set(test.name, (testCounts.get(test.name) || 0) + 1);

          // Keep the latest execution for each test name
          if (!uniqueTestsMap.has(test.name) || (test.time?.start || 0) > (uniqueTestsMap.get(test.name)?.time?.start || 0)) {
            uniqueTestsMap.set(test.name, test);
          }
        });

        const uniqueTests = Array.from(uniqueTestsMap.values())
          .map(test => ({
            ...test,
            occurrenceCount: testCounts.get(test.name) || 1
          }))
          .sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));

        return {
          errorType: pattern,
          count: tests.length, // Keep total count of ALL failures
          tests: uniqueTests, // But show unique tests only
          pattern
        };
      })
      .sort((a, b) => b.count - a.count);

    // Top failed tests by frequency
    const testFailureCounts = new Map<string, { test: TestBehavior, count: number }>();
    failedTests.forEach(test => {
      const key = test.name;
      if (!testFailureCounts.has(key)) {
        testFailureCounts.set(key, { test, count: 0 });
      }
      testFailureCounts.get(key)!.count++;
    });

    const topFailedTests = Array.from(testFailureCounts.values())
      .sort((a, b) => b.count - a.count);

    return { clusters, topFailedTests };
  }, [filteredTests]);

  // Calculate correct failure statistics
  const failureStats = useMemo(() => {
    const failedCount = filteredTests.filter(t => t.status === 'failed').length;
    const brokenCount = filteredTests.filter(t => t.status === 'broken').length;
    const totalFailures = failedCount + brokenCount;
    const totalTests = filteredTests.length;

    // Calculate failure rate correctly (failures as percentage of total tests)
    const failureRate = totalTests > 0 ? ((totalFailures / totalTests) * 100).toFixed(1) : '0.0';

    return {
      failed: failedCount,
      broken: brokenCount,
      total: totalFailures,
      totalTests,
      failureRate
    };
  }, [filteredTests]);

  // Paginated data
  const paginatedClusters = useMemo(() => {
    const startIndex = (clusterPage - 1) * clustersPerPage;
    return failureAnalysis.clusters.slice(startIndex, startIndex + clustersPerPage);
  }, [failureAnalysis.clusters, clusterPage]);

  const paginatedFailures = useMemo(() => {
    const startIndex = (failurePage - 1) * failuresPerPage;
    return failureAnalysis.topFailedTests.slice(startIndex, startIndex + failuresPerPage);
  }, [failureAnalysis.topFailedTests, failurePage]);

  const totalClusterPages = Math.ceil(failureAnalysis.clusters.length / clustersPerPage);
  const totalFailurePages = Math.ceil(failureAnalysis.topFailedTests.length / failuresPerPage);

  // Reset pages when filters change
  useEffect(() => {
    setClusterPage(1);
    setFailurePage(1);
    setExpandedClusters(new Set());
    setExpandedFailures(new Set());
  }, [dateRange]);

  const toggleCluster = (index: number) => {
    const newExpanded = new Set(expandedClusters);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedClusters(newExpanded);
  };





  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto space-y-6 relative z-10">

        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-[800px] mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="patterns" className="relative">
              Smart Pattern Analysis
              <span className="ml-2 flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="environment">Environment Metric</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Failure Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="red">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
                  <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Total Failures</CardTitle>
                  <div className="p-2 bg-red-500/20 rounded-xl">
                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{failureStats.total}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-2">
                    <span className="flex items-center gap-1 bg-red-500/10 text-red-600 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                      {failureStats.failed} failed
                    </span>
                    <span className="flex items-center gap-1 bg-orange-500/10 text-orange-600 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                      {failureStats.broken} broken
                    </span>
                  </p>
                </CardContent>
              </GlowingCard>

              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
                  <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Failure Rate</CardTitle>
                  <div className="p-2 bg-orange-500/20 rounded-xl">
                    <TrendingUp className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{failureStats.failureRate}%</div>
                  <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(parseFloat(failureStats.failureRate), 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    {failureStats.total} of {failureStats.totalTests} tests executed
                  </p>
                </CardContent>
              </GlowingCard>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="red">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Failure Trends</CardTitle>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(trendDays === 7 && "bg-primary/20", "text-sm h-8 px-2")}
                        onClick={() => setTrendDays(7)}
                      >
                        7 Days
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(trendDays === 14 && "bg-primary/20", "text-sm h-8 px-2")}
                        onClick={() => setTrendDays(14)}
                      >
                        14 Days
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(trendDays === 'all' && "bg-primary/20", "text-sm h-8 px-2")}
                        onClick={() => setTrendDays('all')}
                      >
                        All Time
                      </Button>
                    </div>
                  </div>
                  <CardDescription>Failure counts over time</CardDescription>
                </CardHeader>
                <CardContent>
                  <FailureTrendChart days={trendDays === 'all' ? 30 : trendDays} />
                </CardContent>
              </GlowingCard>

              <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
                <CardHeader>
                  <CardTitle>Top Error Categories</CardTitle>
                  <CardDescription>Most frequent failure types</CardDescription>
                </CardHeader>
                <CardContent>
                  <ErrorCategoryChart clusters={failureAnalysis.clusters} />
                </CardContent>
              </GlowingCard>
            </div>

            {/* Error Patterns List */}
            <Collapsible open={isErrorPatternsExpanded} onOpenChange={setIsErrorPatternsExpanded}>
              <CollapsibleTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer group mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-orange-500/10 rounded-lg group-hover:bg-orange-500/20 transition-colors">
                      <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                        Error Patterns
                      </h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {failureAnalysis.clusters.length} unique error types detected
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors">
                    <ChevronDown className={cn("h-5 w-5 transition-transform duration-300", isErrorPatternsExpanded ? "rotate-180" : "")} />
                  </Button>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="space-y-4">
                  {paginatedClusters.map((cluster, index) => (
                    <GlowingCard
                      key={index}
                      className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl overflow-hidden group hover:bg-white/30 dark:hover:bg-black/30 transition-all duration-300"
                    >
                      <div
                        className="p-4 cursor-pointer"
                        onClick={() => toggleCluster(index)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 font-medium">
                                {cluster.count} occurrences
                              </Badge>
                              <Badge variant="outline" className="truncate max-w-[300px] border-slate-200 dark:border-slate-800">
                                {cluster.tests[0]?.packageName || 'Unknown Package'}
                              </Badge>
                            </div>
                            <p className="text-sm font-mono text-slate-700 dark:text-slate-300 line-clamp-2 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                              {cluster.errorType}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <ChevronDown className={cn("h-4 w-4 text-slate-400 transition-transform duration-300", expandedClusters.has(index) ? "rotate-180" : "")} />
                          </div>
                        </div>
                      </div>

                      {expandedClusters.has(index) && (
                        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/20 p-4 space-y-2 animate-in slide-in-from-top-2">
                          {cluster.tests.map((test, i) => (
                            <div key={i} className="flex items-center justify-between text-sm p-2 rounded-lg hover:bg-white dark:hover:bg-black/20 transition-colors">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "w-2 h-2 rounded-full",
                                  test.status === 'failed' ? "bg-red-500" : "bg-orange-500"
                                )} />
                                <span className="font-medium text-slate-700 dark:text-slate-200">{test.name}</span>
                                {test.occurrenceCount && test.occurrenceCount > 1 && (
                                  <Badge variant="outline" className="ml-2 text-[10px] h-5 border-slate-200 dark:border-slate-700">
                                    {test.occurrenceCount}x
                                  </Badge>
                                )}
                              </div>
                              <span className="text-slate-500 text-xs">{test.suiteName}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </GlowingCard>
                  ))}
                </div>

                {/* Pagination for Clusters */}
                {totalClusterPages > 1 && (
                  <div className="flex justify-center mt-6 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setClusterPage(p => Math.max(1, p - 1))}
                      disabled={clusterPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-1 text-sm font-medium">
                      Page {clusterPage} of {totalClusterPages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setClusterPage(p => Math.min(totalClusterPages, p + 1))}
                      disabled={clusterPage === totalClusterPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>

            {/* Top Failing Tests */}
            <Collapsible open={isTopFailuresExpanded} onOpenChange={setIsTopFailuresExpanded}>
              <CollapsibleTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer group mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-red-500/10 rounded-lg group-hover:bg-red-500/20 transition-colors">
                      <Bug className="h-5 w-5 text-red-600 dark:text-red-400" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold bg-gradient-to-r from-red-600 to-rose-600 bg-clip-text text-transparent">
                        Frequent Failures
                      </h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Tests failing most frequently
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors">
                    <ChevronDown className={cn("h-5 w-5 transition-transform duration-300", isTopFailuresExpanded ? "rotate-180" : "")} />
                  </Button>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="space-y-4">
                  {paginatedFailures.map((item, index) => (
                    <GlowingCard
                      key={index}
                      className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl overflow-hidden group hover:scale-[1.01] transition-all duration-300"
                    >
                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className="bg-red-500 hover:bg-red-600 border-0">
                              {item.count} Failures
                            </Badge>
                            <span className="text-xs text-slate-500 font-mono">{item.test.uid}</span>
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {item.test.name}
                          </div>
                          <div className="text-sm text-slate-500 truncate mt-1">
                            {item.test.suiteName}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {/* Add extra actions here if needed */}
                        </div>
                      </div>
                    </GlowingCard>
                  ))}
                </div>

                {/* Pagination for Failures */}
                {totalFailurePages > 1 && (
                  <div className="flex justify-center mt-6 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFailurePage(p => Math.max(1, p - 1))}
                      disabled={failurePage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-1 text-sm font-medium">
                      Page {failurePage} of {totalFailurePages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFailurePage(p => Math.min(totalFailurePages, p + 1))}
                      disabled={failurePage === totalFailurePages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>
          </TabsContent>

          <TabsContent value="patterns">
            <FailureClusters tests={filteredTests} />
          </TabsContent>

          <TabsContent value="environment">
            <EnvironmentMatrix tests={filteredTests} />
          </TabsContent>

          <TabsContent value="performance">
            <PerformanceMonitor tests={filteredTests} />
          </TabsContent>
        </Tabs>

      </div>
    </div>
  );
}