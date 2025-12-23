import { useState, useMemo, useEffect } from "react";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AlertTriangle, ChevronDown, TrendingUp, Bug, AlertCircle, XCircle, CalendarIcon, ChevronLeft, ChevronRight, BarChart2, PieChart } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior, FailureCluster } from "@/types/behaviors";
import { GlowingCard, PulsingDot } from "@/components/ReactBitsAnimations";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";
import FailureTrendChart from "@/components/charts/FailureTrendChart";
import ErrorCategoryChart from "@/components/charts/ErrorCategoryChart";

export default function Failures() {
  const { testData, loading } = useTestData();
  const { projectFilter } = useData();
  const [expandedClusters, setExpandedClusters] = useState<Set<number>>(new Set());
  const [expandedFailures, setExpandedFailures] = useState<Set<number>>(new Set());
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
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
      filtered = filtered.filter(test => test.packageName === projectFilter);
    }

    if (!dateRange?.from || !dateRange?.to) {
      return filtered;
    }

    return filtered.filter(test => {
      // Exclude tests without timestamps when date filtering
      if (!test.time?.start) return false;
      const testDate = new Date(test.time.start);
      if (isNaN(testDate.getTime())) return false;
      return testDate >= dateRange.from! && testDate <= dateRange.to!;
    });
  }, [testData?.tests, dateRange, projectFilter]);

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
      .map(([pattern, tests]) => ({
        errorType: pattern,
        count: tests.length,
        tests,
        pattern
      }))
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

  const toggleFailure = (index: number) => {
    const newExpanded = new Set(expandedFailures);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedFailures(newExpanded);
  };

  const handleDateRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range);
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

        {/* Date Range Filter */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 rounded-2xl p-4 shadow-lg border border-white/20 dark:border-gray-700/30">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-[280px] justify-start text-left font-normal backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30",
                    !dateRange && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      <>
                        {format(dateRange.from, "LLL dd, y")} -{" "}
                        {format(dateRange.to, "LLL dd, y")}
                      </>
                    ) : (
                      format(dateRange.from, "LLL dd, y")
                    )
                  ) : (
                    <span>Pick a date range</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                <Calendar
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange?.from}
                  selected={dateRange}
                  onSelect={handleDateRangeSelect}
                  numberOfMonths={2}
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>
          {dateRange && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDateRange(undefined)}
              className="text-gray-600 dark:text-gray-400"
            >
              Clear filter
            </Button>
          )}
        </div>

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

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="yellow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Error Patterns</CardTitle>
              <div className="p-2 bg-yellow-500/20 rounded-xl">
                <Bug className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{failureAnalysis.clusters.length}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-2">
                <PulsingDot color="yellow" size="sm" />
                Unique error types identified
              </p>
            </CardContent>
          </GlowingCard>
        </div>

        {/* Analytics Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="blue">
            <CardHeader className="border-b border-white/10 dark:border-white/5 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-3 text-lg font-bold text-slate-800 dark:text-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
                      <BarChart2 className="h-4 w-4 text-white" />
                    </div>
                    Failure Trends
                  </CardTitle>
                  <CardDescription className="text-slate-600 dark:text-slate-400">
                    Daily failure volume over time
                  </CardDescription>
                </div>
                <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
                  {[7, 14, 30, 'all'].map((days) => (
                    <button
                      key={days}
                      onClick={() => setTrendDays(days as number | 'all')}
                      className={cn(
                        "px-3 py-1 text-xs font-medium rounded-md transition-all",
                        trendDays === days
                          ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      )}
                    >
                      {days === 'all' ? 'All' : `${days}d`}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <FailureTrendChart days={trendDays} />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
            <CardHeader className="border-b border-white/10 dark:border-white/5 pb-4">
              <CardTitle className="flex items-center gap-3 text-lg font-bold text-slate-800 dark:text-slate-200">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center">
                  <PieChart className="h-4 w-4 text-white" />
                </div>
                Error Categories
              </CardTitle>
              <CardDescription className="text-slate-600 dark:text-slate-400">
                Top 5 most frequent error patterns
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <ErrorCategoryChart clusters={failureAnalysis.clusters} />
            </CardContent>
          </GlowingCard>
        </div>

        {/* Top Failed Tests List */}
        <Collapsible open={isTopFailuresExpanded}>
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="red">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-white/5 dark:hover:bg-white/5 transition-colors border-b border-white/10 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-400 to-orange-500 flex items-center justify-center shadow-lg shadow-red-500/20">
                      <AlertTriangle className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold text-slate-800 dark:text-slate-200">Top Failures</CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Tests with the highest failure frequency
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {totalFailurePages > 1 && isTopFailuresExpanded && (
                      <div className="text-sm font-medium text-slate-500 dark:text-slate-400 bg-white/10 dark:bg-black/10 px-3 py-1 rounded-full">
                        Page {failurePage} of {totalFailurePages}
                      </div>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsTopFailuresExpanded(!isTopFailuresExpanded);
                      }}
                      className="p-1 hover:bg-white/10 dark:hover:bg-white/10 rounded-full"
                    >
                      <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${isTopFailuresExpanded ? '' : '-rotate-90'}`} />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {paginatedFailures.map((item, index) => {
                    const globalIndex = (failurePage - 1) * failuresPerPage + index;
                    const isExpanded = expandedFailures.has(globalIndex);

                    return (
                      <Collapsible key={globalIndex} open={isExpanded}>
                        <CollapsibleTrigger asChild>
                          <div
                            className="group cursor-pointer border border-white/40 dark:border-white/10 rounded-xl bg-white/40 dark:bg-black/40 hover:bg-white/60 dark:hover:bg-white/5 transition-all duration-300 shadow-sm hover:shadow-md"
                            onClick={() => toggleFailure(globalIndex)}
                          >
                            <div className="flex items-center justify-between p-4">
                              <div className="flex-1 min-w-0 mr-4">
                                <div className="flex items-center gap-3 mb-1">
                                  <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-200/50 dark:border-red-800/50">
                                    {item.test.status}
                                  </Badge>
                                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-primary transition-colors">
                                    {item.test.name}
                                  </div>
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                  <span>Duration: {Math.round((item.test.duration || 0) / 1000)}s</span>
                                  {item.test.retryCount && item.test.retryCount > 0 && (
                                    <>
                                      <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                                      <span>{item.test.retryCount} retries</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-4">
                                <div className="text-right">
                                  <div className="text-2xl font-bold text-red-600 dark:text-red-400 leading-none">{item.count}</div>
                                  <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 mt-1">failures</div>
                                </div>
                                <div className={`p-1 rounded-full bg-white/20 dark:bg-white/5 transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-white/30 dark:bg-white/10' : ''}`}>
                                  <ChevronDown className="h-4 w-4 text-slate-500" />
                                </div>
                              </div>
                            </div>
                          </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="px-4 pb-4">
                            <div className="bg-slate-50/50 dark:bg-black/20 border-x border-b border-white/20 dark:border-white/5 rounded-b-xl p-4 space-y-3 backdrop-blur-sm -mt-1 pt-6">
                              {item.test.fullName && item.test.fullName !== item.test.name && (
                                <div>
                                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Full Name</span>
                                  <div className="text-sm text-slate-700 dark:text-slate-300 mt-1 font-mono bg-white/50 dark:bg-white/5 p-2 rounded border border-white/20 dark:border-white/5">
                                    {item.test.fullName}
                                  </div>
                                </div>
                              )}
                              {item.test.statusDetails?.message && (
                                <div>
                                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Error Message</span>
                                  <div className="text-sm text-red-600 dark:text-red-400 mt-1 font-mono bg-red-50/50 dark:bg-red-900/10 p-3 rounded border border-red-100 dark:border-red-900/30 overflow-x-auto">
                                    {item.test.statusDetails.message.split('\n')[0].substring(0, 300)}
                                    {item.test.statusDetails.message.length > 300 && '...'}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {totalFailurePages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6 pt-6 border-t border-white/10 dark:border-white/5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFailurePage(p => Math.max(1, p - 1))}
                      disabled={failurePage === 1}
                      className="h-8 w-8 p-0 rounded-full"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalFailurePages) }, (_, i) => {
                        let pageNum;
                        if (totalFailurePages <= 5) {
                          pageNum = i + 1;
                        } else if (failurePage <= 3) {
                          pageNum = i + 1;
                        } else if (failurePage >= totalFailurePages - 2) {
                          pageNum = totalFailurePages - 4 + i;
                        } else {
                          pageNum = failurePage - 2 + i;
                        }

                        return (
                          <Button
                            key={i}
                            variant={pageNum === failurePage ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setFailurePage(pageNum)}
                            className={cn(
                              "h-8 w-8 p-0 rounded-full transition-all",
                              pageNum === failurePage
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-lg scale-110"
                                : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            )}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFailurePage(p => Math.min(totalFailurePages, p + 1))}
                      disabled={failurePage === totalFailurePages}
                      className="h-8 w-8 p-0 rounded-full"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </GlowingCard>
        </Collapsible>

        {/* Error Patterns List */}
        <Collapsible open={isErrorPatternsExpanded}>
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-white/5 dark:hover:bg-white/5 transition-colors border-b border-white/10 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-yellow-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
                      <Bug className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold text-slate-800 dark:text-slate-200">Error Patterns</CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Common error patterns grouped by similarity
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {totalClusterPages > 1 && isErrorPatternsExpanded && (
                      <div className="text-sm font-medium text-slate-500 dark:text-slate-400 bg-white/10 dark:bg-black/10 px-3 py-1 rounded-full">
                        Page {clusterPage} of {totalClusterPages}
                      </div>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsErrorPatternsExpanded(!isErrorPatternsExpanded);
                      }}
                      className="p-1 hover:bg-white/10 dark:hover:bg-white/10 rounded-full"
                    >
                      <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${isErrorPatternsExpanded ? '' : '-rotate-90'}`} />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {paginatedClusters.map((cluster, index) => {
                    const globalIndex = (clusterPage - 1) * clustersPerPage + index;
                    const isExpanded = expandedClusters.has(globalIndex);

                    return (
                      <Collapsible key={globalIndex} open={isExpanded}>
                        <CollapsibleTrigger asChild>
                          <div
                            className="group cursor-pointer border border-white/40 dark:border-white/10 rounded-xl bg-white/40 dark:bg-black/40 hover:bg-white/60 dark:hover:bg-white/5 transition-all duration-300 shadow-sm hover:shadow-md"
                            onClick={() => toggleCluster(globalIndex)}
                          >
                            <div className="flex items-center justify-between p-4">
                              <div className="flex items-center gap-4 flex-1 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0">
                                  <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium text-sm text-slate-800 dark:text-slate-200 truncate group-hover:text-primary transition-colors">
                                    {cluster.errorType}
                                  </div>
                                  <div className="flex items-center gap-3 mt-1">
                                    <Badge variant="secondary" className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                      {cluster.count} tests affected
                                    </Badge>
                                    <span className="text-xs text-slate-500 dark:text-slate-500">
                                      {failureStats.total > 0 ? ((cluster.count / failureStats.total) * 100).toFixed(1) : '0'}% of total failures
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className={`p-1 rounded-full bg-white/20 dark:bg-white/5 transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-white/30 dark:bg-white/10' : ''}`}>
                                <ChevronDown className="h-4 w-4 text-slate-500" />
                              </div>
                            </div>
                          </div>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <div className="px-4 pb-4">
                            <div className="bg-slate-50/50 dark:bg-black/20 border-x border-b border-white/20 dark:border-white/5 rounded-b-xl p-4 space-y-3 backdrop-blur-sm -mt-1 pt-6">
                              <h4 className="font-medium text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Affected Tests</h4>
                              <div className="grid gap-2">
                                {cluster.tests.slice(0, 10).map((test, testIndex) => (
                                  <div key={testIndex} className="flex items-center justify-between p-2 bg-white/60 dark:bg-white/5 rounded-lg border border-white/20 dark:border-white/5 hover:bg-white/80 dark:hover:bg-white/10 transition-colors">
                                    <div className="flex-1 min-w-0 mr-4">
                                      <div className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{test.name}</div>
                                      <div className="text-xs text-slate-500 dark:text-slate-500 flex items-center gap-2">
                                        <span>{Math.round((test.duration || 0) / 1000)}s</span>
                                        {test.retryCount && test.retryCount > 0 && (
                                          <>
                                            <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                                            <span>{test.retryCount} retries</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    <Badge variant="outline" className={cn(
                                      "text-xs border-opacity-50",
                                      test.status === 'failed' ? "text-red-600 border-red-200 bg-red-50/50" : "text-orange-600 border-orange-200 bg-orange-50/50"
                                    )}>
                                      {test.status}
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                              {cluster.tests.length > 10 && (
                                <div className="text-xs text-center py-2">
                                  <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-3 py-1 rounded-full">
                                    + {cluster.tests.length - 10} more tests
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {totalClusterPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6 pt-6 border-t border-white/10 dark:border-white/5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setClusterPage(p => Math.max(1, p - 1))}
                      disabled={clusterPage === 1}
                      className="h-8 w-8 p-0 rounded-full"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalClusterPages) }, (_, i) => {
                        let pageNum;
                        if (totalClusterPages <= 5) {
                          pageNum = i + 1;
                        } else if (clusterPage <= 3) {
                          pageNum = i + 1;
                        } else if (clusterPage >= totalClusterPages - 2) {
                          pageNum = totalClusterPages - 4 + i;
                        } else {
                          pageNum = clusterPage - 2 + i;
                        }

                        return (
                          <Button
                            key={i}
                            variant={pageNum === clusterPage ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setClusterPage(pageNum)}
                            className={cn(
                              "h-8 w-8 p-0 rounded-full transition-all",
                              pageNum === clusterPage
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-lg scale-110"
                                : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            )}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setClusterPage(p => Math.min(totalClusterPages, p + 1))}
                      disabled={clusterPage === totalClusterPages}
                      className="h-8 w-8 p-0 rounded-full"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </GlowingCard>
        </Collapsible>
      </div>
    </div>
  );
}