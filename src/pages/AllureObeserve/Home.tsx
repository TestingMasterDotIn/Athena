import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useData } from '@/context/DataContext';
import { isFileSystemAccessSupported } from '@/services/fileService';
import { filterTestsByDateRange } from '@/utils/parseBehaviors';
import { allureObserveService } from '@/services/allureObserveService';
import { TestBehavior } from '@/types/behaviors';
import TestStatusChart from '@/components/charts/TestStatusChart';
import TestTimeSeriesChart from '@/components/charts/TestTimeSeriesChart';
import TestTable from '@/components/widgets/TestTable';
import AdvancedAnalytics from '@/components/widgets/AdvancedAnalytics';
import ExportButtons from '@/components/widgets/ExportButtons';
import {
  FolderOpen, RefreshCw, Calendar, AlertCircle, Loader2,
  BarChart2, CheckCircle, XCircle, Clock, Search,
  Filter, ChevronDown, ChevronUp, LayoutDashboard,
  ArrowUpRight, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { EmptyState } from '@/components/ObservabilityUX/EmptyStates';
import { StatsCardSkeleton, ChartSkeleton, TableSkeleton } from '@/components/ObservabilityUX/LoadingStates';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useFilterPersistence } from '@/hooks/useFilterPersistence';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const Home: React.FC = () => {
  const {
    testData,
    setTestData,
    dataSource,
    filteredTests,
    setFilteredTests,
    dateRange,
    setDateRange,
    projectFilter,
    setProjectFilter,
    isLoading,
    setIsLoading,
  } = useData();

  const [error, setError] = useState<string | null>(null);
  const [searchFilteredTests, setSearchFilteredTests] = useState<TestBehavior[]>([]);

  // States for merged Test Results with filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed' | 'broken' | 'skipped'>('all');
  const [resultLimit, setResultLimit] = useState<5 | 10 | 'all'>(5);
  const [isAnalyticsCollapsed, setIsAnalyticsCollapsed] = useState(false);
  const [isTestResultsCollapsed, setIsTestResultsCollapsed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { loadFilters, saveFilters } = useFilterPersistence();

  // Manual refresh function
  const handleRefreshData = async () => {
    let abortController: AbortController | null = null;

    try {
      setIsLoading(true);
      setError(null);

      // Create abort controller for cancelling request if needed
      abortController = new AbortController();

      const data = await allureObserveService.refreshAllureData();
      if (data) {
        setTestData(data);
        // Set date range to the data's date range
        if (data.dateRange) {
          setDateRange({
            start: data.dateRange.earliest,
            end: data.dateRange.latest
          });
        }
      }
    } catch (err: any) {
      // Don't set error if request was aborted
      if (err.name !== 'AbortError') {
        console.error('Failed to load Allure data:', err);
        setError('Failed to load test data. Please check the server connection.');
      }
    } finally {
      setIsLoading(false);
    }

    return () => {
      // Cleanup: abort any pending requests
      abortController?.abort();
    };
  };

  // Load persisted filters on mount
  useEffect(() => {
    const savedFilters = loadFilters();
    if (savedFilters) {
      if (savedFilters.projectFilter) setProjectFilter(savedFilters.projectFilter);
      if (savedFilters.dateRange) setDateRange(savedFilters.dateRange);
      if (savedFilters.searchQuery) setSearchQuery(savedFilters.searchQuery);
      if (savedFilters.statusFilter) setStatusFilter(savedFilters.statusFilter as any);
    }
  }, []);

  // Save filters when they change
  useEffect(() => {
    saveFilters({
      projectFilter,
      dateRange,
      searchQuery,
      statusFilter
    });
  }, [projectFilter, dateRange, searchQuery, statusFilter]);

  // Keyboard shortcuts
  useKeyboardShortcuts([
    {
      key: 'r',
      ctrl: true,
      handler: handleRefreshData,
      description: 'Refresh data'
    },
    {
      key: '/',
      handler: () => searchInputRef.current?.focus(),
      description: 'Focus search'
    },
    {
      key: 'c',
      ctrl: true,
      shift: true,
      handler: () => {
        setProjectFilter('all');
        setDateRange({ start: null, end: null });
        setSearchQuery('');
        setStatusFilter('all');
        setResultLimit(5);
      },
      description: 'Clear all filters'
    }
  ]);

  // Auto-refresh data when component mounts (only if no data exists)
  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      // Only load data if it doesn't already exist and component is still mounted
      if (!testData && mounted) {
        await handleRefreshData();
      }
    };

    loadData();

    // Cleanup function to prevent state updates on unmounted component
    return () => {
      mounted = false;
    };
  }, []); // Empty dependency array means this runs once on mount


  useEffect(() => {
    if (testData) {
      let filtered = filterTestsByDateRange(testData.tests, dateRange.start, dateRange.end);

      // Apply project filter at the top level
      if (projectFilter !== 'all') {
        filtered = filtered.filter(test => test.packageName === projectFilter);
      }

      // Filters applied successfully
      setFilteredTests(filtered);
    }
  }, [testData, dateRange, projectFilter, setFilteredTests]);

  // Update search filtered tests when filtered tests or filters change
  useEffect(() => {
    let filtered = [...filteredTests];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(test =>
        test.name?.toLowerCase().includes(query) ||
        test.fullName?.toLowerCase().includes(query) ||
        test.suiteName?.toLowerCase().includes(query) ||
        test.packageName?.toLowerCase().includes(query)
      );
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(test => test.status === statusFilter);
    }

    // Apply result limit
    if (resultLimit !== 'all') {
      filtered = filtered.slice(0, resultLimit);
    }

    setSearchFilteredTests(filtered);
  }, [filteredTests, searchQuery, statusFilter, resultLimit]);

  // Clear search and status filters when project filter changes (Bug #4 fix)
  useEffect(() => {
    if (projectFilter !== 'all') {
      setSearchQuery('');
      setStatusFilter('all');
      setResultLimit(5);
    }
  }, [projectFilter]);

  const getFilteredStats = () => {
    if (!searchFilteredTests.length) {
      return { passed: 0, failed: 0, broken: 0, skipped: 0, total: 0, duration: 0 };
    }

    const stats = {
      passed: searchFilteredTests.filter(t => t.status === 'passed').length,
      failed: searchFilteredTests.filter(t => t.status === 'failed').length,
      broken: searchFilteredTests.filter(t => t.status === 'broken').length,
      skipped: searchFilteredTests.filter(t => t.status === 'skipped').length,
      total: searchFilteredTests.length,
      duration: searchFilteredTests.reduce((sum, test) => sum + (test.duration || 0), 0),
    };

    return stats;
  };

  const stats = getFilteredStats();

  // Calculate stats based on date-filtered tests for the stat cards
  const dateFilteredStats = useMemo(() => {
    if (!filteredTests || filteredTests.length === 0) {
      return {
        totalTests: 0,
        totalDuration: 0,
        passedTests: 0,
        failedTests: 0,
        brokenTests: 0,
        skippedTests: 0,
        executedTests: 0,
        testPassRate: 0
      };
    }

    const stats = {
      totalTests: filteredTests.length,
      passedTests: filteredTests.filter(t => t.status === 'passed').length,
      failedTests: filteredTests.filter(t => t.status === 'failed').length,
      brokenTests: filteredTests.filter(t => t.status === 'broken').length,
      skippedTests: filteredTests.filter(t => t.status === 'skipped').length,
    };

    // Calculate total duration as sum of all test durations
    // This gives us the cumulative test execution time
    const totalDuration = filteredTests.reduce((sum, test) => sum + (test.duration || 0), 0);

    const executedTests = stats.totalTests - stats.skippedTests;
    const testPassRate = executedTests > 0
      ? Math.round((stats.passedTests / executedTests) * 100)
      : 0;

    return {
      ...stats,
      totalDuration,
      executedTests,
      testPassRate
    };
  }, [filteredTests]);

  // Get unique projects from all test data (not filtered)
  const projects = useMemo(() => {
    const projectSet = new Set<string>();
    if (testData && testData.tests) {
      testData.tests.forEach(test => {
        if (test.packageName) {
          projectSet.add(test.packageName);
        }
      });
    }
    const projectList = Array.from(projectSet).sort();
    return projectList;
  }, [testData]);

  // Calculate advanced analytics from filtered test data
  const calculateAnalytics = (testsToAnalyze: TestBehavior[]) => {
    if (!testsToAnalyze || testsToAnalyze.length === 0) {
      return null;
    }

    // Calculate flaky tests (tests that have both passed and failed)
    const testStatusMap = new Map();
    testsToAnalyze.forEach(test => {
      const key = test.name || test.fullName;
      if (!testStatusMap.has(key)) {
        testStatusMap.set(key, { passed: 0, failed: 0, broken: 0 });
      }
      const stats = testStatusMap.get(key);
      if (test.status === 'passed') stats.passed++;
      else if (test.status === 'failed') stats.failed++;
      else if (test.status === 'broken') stats.broken++;
    });

    const flakyTests: any[] = [];
    testStatusMap.forEach((stats, testName) => {
      if (stats.passed > 0 && (stats.failed > 0 || stats.broken > 0)) {
        const total = stats.passed + stats.failed + stats.broken;
        flakyTests.push({
          testName,
          passCount: stats.passed,
          failCount: stats.failed + stats.broken,
          flakinessScore: (stats.failed + stats.broken) / total,
          lastExecution: new Date()
        });
      }
    });

    // Calculate retry analysis
    const retriedTests = testsToAnalyze.filter(t => t.retryCount && t.retryCount > 0);
    const totalRetries = retriedTests.reduce((sum, t) => sum + (t.retryCount || 0), 0);

    // Calculate failure clusters
    const failureMap = new Map();
    testsToAnalyze.filter(t => t.status === 'failed' || t.status === 'broken').forEach(test => {
      const errorMessage = test.statusDetails?.message || 'Unknown error';
      const errorType = errorMessage.split('\n')[0].substring(0, 100); // First line, max 100 chars

      if (!failureMap.has(errorType)) {
        failureMap.set(errorType, []);
      }
      failureMap.get(errorType).push(test.name || test.fullName);
    });

    const clusters = Array.from(failureMap.entries())
      .map(([error, tests]) => ({
        commonError: error,
        tests: tests,
        similarity: 1.0
      }))
      .sort((a, b) => b.tests.length - a.tests.length);

    // Calculate performance metrics
    const durations = testsToAnalyze.map(t => t.duration || 0).filter(d => d > 0);
    const sortedTests = [...testsToAnalyze].sort((a, b) => (b.duration || 0) - (a.duration || 0));

    const enhancedTestData = {
      ...testData,
      flakiness: {
        flakyTests: flakyTests.sort((a, b) => b.flakinessScore - a.flakinessScore),
        overallFlakinessScore: flakyTests.length > 0
          ? flakyTests.reduce((sum, t) => sum + t.flakinessScore, 0) / flakyTests.length
          : 0
      },
      retryAnalysis: {
        totalRetries,
        retriedTests: retriedTests.length,
        successfulRetries: retriedTests.filter(t => t.status === 'passed').length,
        mostRetriedTests: retriedTests
          .sort((a, b) => (b.retryCount || 0) - (a.retryCount || 0))
          .slice(0, 5)
          .map(t => ({
            testName: t.name || t.fullName || 'Unknown',
            retryCount: t.retryCount || 0
          }))
      },
      failureClusters: {
        clusters: clusters.slice(0, 10),
        totalClusters: clusters.length
      },
      performanceMetrics: {
        averageDuration: durations.length > 0
          ? durations.reduce((sum, d) => sum + d, 0) / durations.length
          : 0,
        slowestTest: sortedTests[0] ? {
          name: sortedTests[0].name || sortedTests[0].fullName || 'Unknown',
          duration: sortedTests[0].duration || 0
        } : undefined,
        fastestTest: sortedTests[sortedTests.length - 1] && sortedTests[sortedTests.length - 1].duration ? {
          name: sortedTests[sortedTests.length - 1].name || sortedTests[sortedTests.length - 1].fullName || 'Unknown',
          duration: sortedTests[sortedTests.length - 1].duration || 0
        } : undefined
      }
    };

    return enhancedTestData;
  };

  // Calculate analytics based on filtered tests
  const analyticsData = useMemo(() => {
    const analytics = calculateAnalytics(filteredTests);
    return analytics || testData;
  }, [filteredTests, testData]);

  // Get dates with test data for calendar highlighting
  const datesWithTestData = useMemo(() => {
    const dates = new Set<string>();

    // First priority: Use reportDates if available (most accurate)
    if (testData?.reportDates && testData.reportDates.length > 0) {
      testData.reportDates.forEach(dateStr => {
        dates.add(dateStr);
      });
    }
    // Fallback: Extract dates from test timestamps
    else if (testData && testData.tests) {
      testData.tests.forEach(test => {
        if (test.time && test.time.start) {
          // test.time.start is in milliseconds (Unix timestamp)
          const date = new Date(test.time.start);
          // Check if the date is valid
          if (!isNaN(date.getTime())) {
            const dateStr = format(date, 'yyyy-MM-dd');
            dates.add(dateStr);
          }
        }
      });

      // Also add dates from the dateRange if available
      if (testData?.dateRange) {
        if (testData.dateRange.earliest) {
          const startDate = new Date(testData.dateRange.earliest);
          const endDate = testData.dateRange.latest ? new Date(testData.dateRange.latest) : startDate;

          // Add all dates between earliest and latest
          const currentDate = new Date(startDate);
          while (currentDate <= endDate) {
            const dateStr = format(currentDate, 'yyyy-MM-dd');
            dates.add(dateStr);
            currentDate.setDate(currentDate.getDate() + 1);
          }
        }
      }
    }

    // Dates with test data calculated
    return dates;
  }, [testData]);

  // Format duration into human-readable format
  const formatDuration = (milliseconds: number) => {
    // Handle edge cases
    if (!milliseconds || milliseconds < 0 || !isFinite(milliseconds) || isNaN(milliseconds)) {
      return '0s';
    }

    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      const remainingHours = hours % 24;
      if (remainingHours > 0) {
        return `${days}d ${remainingHours}h`;
      }
      return `${days}d`;
    }

    if (hours > 0) {
      const remainingMinutes = minutes % 60;
      if (remainingMinutes > 0) {
        return `${hours}h ${remainingMinutes}m`;
      }
      return `${hours}h`;
    }

    if (minutes > 0) {
      const remainingSeconds = seconds % 60;
      if (minutes < 10 && remainingSeconds > 0) {
        return `${minutes}m ${remainingSeconds}s`;
      }
      return `${minutes}m`;
    }

    return `${seconds}s`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 font-sans selection:bg-blue-100 dark:selection:bg-blue-900/30">
      <div className="max-w-[1600px] mx-auto p-6 space-y-8">

        {/* Header & Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
              {/* <LayoutDashboard className="h-8 w-8 text-blue-600 dark:text-blue-400" /> */}
              Observability Dashboard
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">
              Test Execution insights and metrics
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Project Filter */}
            <Select value={projectFilter} onValueChange={(value) => setProjectFilter(value)}>
              <SelectTrigger className="w-[220px] h-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-slate-500" />
                  <span className="truncate">{projectFilter === 'all' ? 'All Projects' : projectFilter}</span>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {projects.map(project => (
                  <SelectItem key={project} value={project}>{project}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Date Range */}
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" className="h-10 px-4 rounded-none border-r border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Calendar className="mr-2 h-4 w-4 text-slate-500" />
                    {dateRange.start ? format(dateRange.start, "MMM dd") : "Start"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={dateRange.start || undefined}
                    onSelect={(date) => setDateRange({ ...dateRange, start: date || null })}
                    disabled={(date) => date > new Date()}
                  />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" className="h-10 px-4 rounded-none hover:bg-slate-50 dark:hover:bg-slate-800">
                    {dateRange.end ? format(dateRange.end, "MMM dd") : "End"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={dateRange.end || undefined}
                    onSelect={(date) => setDateRange({ ...dateRange, end: date || null })}
                    disabled={(date) => date > new Date()}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Clear Filters */}
            {(projectFilter !== 'all' || dateRange.start || dateRange.end) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setProjectFilter('all');
                  setDateRange({ start: null, end: null });
                }}
                className="h-10 w-10 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                <X className="h-4 w-4" />
              </Button>
            )}

            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

            {/* Refresh */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleRefreshData}
                    disabled={isLoading}
                    className="h-10 w-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
                  >
                    <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Refresh Data</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* Export */}
            {testData && (
              <ExportButtons testData={testData} filteredTests={searchFilteredTests} />
            )}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <StatsCardSkeleton key={i} />)}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          </div>
        )}

        {/* Main Content */}
        {!isLoading && testData && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Tests</p>
                    <BarChart2 className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                      {dateFilteredStats.totalTests.toLocaleString()}
                    </h3>
                    <span className="text-xs font-medium text-slate-500">tests</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Pass Rate</p>
                    <CheckCircle className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                      {dateFilteredStats.testPassRate}%
                    </h3>
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {dateFilteredStats.passedTests} passed
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Failed Tests</p>
                    <XCircle className="h-4 w-4 text-rose-500" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                      {(dateFilteredStats.failedTests + dateFilteredStats.brokenTests).toLocaleString()}
                    </h3>
                    <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {dateFilteredStats.failedTests} failed
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Duration</p>
                    <Clock className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                      {formatDuration(dateFilteredStats.totalDuration)}
                    </h3>
                    <span className="text-xs font-medium text-slate-500">total time</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Status Distribution */}
              <Card className="lg:col-span-1 border-slate-200 dark:border-slate-800 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">Test Status</CardTitle>
                  <CardDescription>Distribution of test results</CardDescription>
                </CardHeader>
                <CardContent>
                  <TestStatusChart
                    passed={dateFilteredStats.passedTests}
                    failed={dateFilteredStats.failedTests}
                    broken={dateFilteredStats.brokenTests}
                    skipped={dateFilteredStats.skippedTests}
                    chartType="pie"
                  />
                </CardContent>
              </Card>

              {/* Execution Trends */}
              <Card className="lg:col-span-2 border-slate-200 dark:border-slate-800 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">Execution Trends</CardTitle>
                  <CardDescription>Test performance over time</CardDescription>
                </CardHeader>
                <CardContent>
                  <TestTimeSeriesChart tests={testData?.tests || []} />
                </CardContent>
              </Card>
            </div>

            {/* Timeline Gantt Chart */}
            {/* {filteredTests.length > 0 && (
              <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">Execution Timeline</CardTitle>
                  <CardDescription>Parallel execution visualization by thread</CardDescription>
                </CardHeader>
                <CardContent>
                  <TimelineGanttChart
                    data={Object.entries(
                      filteredTests.reduce((acc, test) => {
                        const thread = test.threadId || 'main-thread';
                        if (!acc[thread]) acc[thread] = [];
                        acc[thread].push(test);
                        return acc;
                      }, {} as Record<string, TestBehavior[]>)
                    ).map(([name, tests]) => ({ name, tests }))}
                    groupBy="thread"
                    showConcurrency={true}
                  />
                </CardContent>
              </Card>
            )} */}

            {/* Advanced Analytics */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <button
                onClick={() => setIsAnalyticsCollapsed(!isAnalyticsCollapsed)}
                className="w-full flex items-center justify-between p-6 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400">
                    <ArrowUpRight className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Advanced Analytics</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Deep dive into failure patterns and flakiness</p>
                  </div>
                </div>
                {isAnalyticsCollapsed ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronUp className="h-5 w-5 text-slate-400" />}
              </button>

              {!isAnalyticsCollapsed && (
                <div className="p-6 border-t border-slate-200 dark:border-slate-800">
                  <AdvancedAnalytics testData={analyticsData} />
                </div>
              )}
            </div>

            {/* Test Results Table */}
            <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-semibold">Test Results</CardTitle>
                    <CardDescription>Detailed list of all test executions</CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        ref={searchInputRef}
                        placeholder="Search tests..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 w-[200px] lg:w-[300px]"
                      />
                    </div>

                    <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                      <SelectTrigger className="w-[130px]">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="passed">Passed</SelectItem>
                        <SelectItem value="failed">Failed</SelectItem>
                        <SelectItem value="broken">Broken</SelectItem>
                        <SelectItem value="skipped">Skipped</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={String(resultLimit)} onValueChange={(v) => setResultLimit(v === 'all' ? 'all' : Number(v) as 5 | 10)}>
                      <SelectTrigger className="w-[100px]">
                        <SelectValue placeholder="Limit" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 rows</SelectItem>
                        <SelectItem value="10">10 rows</SelectItem>
                        <SelectItem value="all">All rows</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <TestTable tests={searchFilteredTests} categories={testData?.categories} />
              </CardContent>
            </Card>

          </div>
        )}

        {/* Empty State */}
        {!isLoading && !testData && (
          <EmptyState
            type="no-data"
            onAction={handleRefreshData}
            customMessage="No test data available. Click refresh to scan for Allure reports."
          />
        )}
      </div>
    </div>
  );
};

export default Home;
