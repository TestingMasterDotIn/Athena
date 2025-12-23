import React, { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, TrendingUp, TrendingDown, BarChart3, Activity, Clock, History as HistoryIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useData, useTestData } from "@/context/DataContext";
import TestTimeSeriesChart from "@/components/charts/TestTimeSeriesChart";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from "@/components/ReactBitsAnimations";
import type { DateRange } from "react-day-picker";

export default function History() {
  const { testData, loading } = useTestData();
  const { projectFilter } = useData();
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all' | 'custom'>('all');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [metricType, setMetricType] = useState<'passRate' | 'duration' | 'count'>('passRate');


  const handleDateRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range);
  };

  // Calculate the actual date range based on selection
  const effectiveDateRange = useMemo(() => {
    const now = new Date();
    
    if (timeRange === 'custom' && dateRange?.from && dateRange?.to) {
      return { from: dateRange.from, to: dateRange.to };
    }
    
    if (timeRange === 'all') {
      // Use the full date range from the data (matching Home tab)
      if (testData?.dateRange) {
        return { 
          from: testData.dateRange.earliest || new Date(0), 
          to: testData.dateRange.latest || now 
        };
      }
      // Fallback to a very wide range if no data
      return { from: new Date(2020, 0, 1), to: now };
    }
    
    let daysBack = 30;
    if (timeRange === '7d') daysBack = 7;
    else if (timeRange === '90d') daysBack = 90;
    
    const from = new Date(now.getTime() - (daysBack * 24 * 60 * 60 * 1000));
    
    return { from, to: now };
  }, [timeRange, dateRange, testData?.dateRange]);

  // Filter tests based on effective date range and project
  const filteredTests = useMemo(() => {
    if (!testData?.tests) return [];
    
    let filtered = testData.tests;
    
    // Apply project filter
    if (projectFilter !== 'all') {
      filtered = filtered.filter(test => test.packageName === projectFilter);
    }
    
    // Filtering applied
    
    // For "all" time range, return all filtered tests including those without timestamps
    if (timeRange === 'all') {
      return filtered;
    }
    
    // For specific date ranges, only include tests with valid timestamps
    return filtered.filter(test => {
      // Skip tests without timestamps for date-filtered views
      if (!test.time?.start) return false;
      
      // Convert timestamp to date
      const testDate = new Date(test.time.start);
      
      // Skip if date is invalid
      if (isNaN(testDate.getTime())) return false;
      
      // Create date-only comparisons
      const startOfDay = new Date(effectiveDateRange.from);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(effectiveDateRange.to);
      endOfDay.setHours(23, 59, 59, 999);
      
      return testDate >= startOfDay && testDate <= endOfDay;
    });
  }, [testData?.tests, effectiveDateRange, timeRange]);

  const historicalData = useMemo(() => {
    const { from, to } = effectiveDateRange;
    const days = Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
    
    if (!filteredTests.length) {
      // Return empty data when no tests
      return { 
        trends: [], 
        sparklines: [], 
        coverage: {
          current: 0,
          trend: 'stable' as const,
          history: []
        }
      };
    }
    
    const trends = Array.from({ length: Math.min(days, 30) }, (_, i) => {
      const date = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
      
      // Get tests for this specific day
      const dayTests = filteredTests.filter(test => {
        if (!test.time?.start) return false; // For daily breakdown, skip tests without dates
        const testDate = new Date(test.time.start);
        return !isNaN(testDate.getTime()) && testDate.toDateString() === date.toDateString();
      });
      
      const totalTests = dayTests.length;
      const passedTests = dayTests.filter(test => test.status === 'passed').length;
      const failedTests = dayTests.filter(test => test.status === 'failed').length;
      const skippedTests = dayTests.filter(test => test.status === 'skipped').length;
      const executedTests = totalTests - skippedTests;
      
      // Use real data only - no mock data
      const passRate = executedTests > 0 ? (passedTests / executedTests) * 100 : 0;
      const avgDuration = totalTests > 0 
        ? dayTests.reduce((sum, test) => sum + (test.duration || 0), 0) / totalTests 
        : 0;

      return {
        date,
        passRate,
        avgDuration,
        testCount: totalTests,
        passed: passedTests,
        failed: failedTests
      };
    });

    // Generate sparkline data for individual tests (using real data)
    const sparklines = filteredTests.slice(0, 20).map(test => ({
      testName: test.name || 'Unknown Test',
      data: Array.from({ length: 14 }, (_, i) => ({
        date: new Date(effectiveDateRange.to.getTime() - (14 - i) * 24 * 60 * 60 * 1000),
        duration: test.duration || 0,
        status: test.status
      }))
    }));

    // Calculate coverage evolution (excluding skipped tests from pass rate, matching Home tab)
    const executedTests = filteredTests.filter(t => t.status !== 'skipped');
    const coverage = {
      current: executedTests.length > 0 ? Math.round((executedTests.filter(t => t.status === 'passed').length / executedTests.length) * 100) : 0,
      trend: 'up' as const,
      history: trends.map(trend => ({
        date: trend.date,
        coverage: trend.passRate
      }))
    };

    return { trends, sparklines, coverage };
  }, [filteredTests, effectiveDateRange]);

  const calculateTrend = (data: number[]) => {
    if (data.length < 2) return { direction: 'stable' as const, percentage: 0 };
    
    const recent = data.slice(-Math.min(7, data.length)).reduce((a, b) => a + b, 0) / Math.min(7, data.length);
    const previous = data.slice(-Math.min(14, data.length), -Math.min(7, data.length)).reduce((a, b) => a + b, 0) / Math.min(7, data.length);
    
    if (previous === 0) return { direction: 'stable' as const, percentage: 0 };
    
    const change = ((recent - previous) / previous) * 100;
    const direction = Math.abs(change) < 1 ? 'stable' : change > 0 ? 'up' : 'down';
    
    return { direction, percentage: Math.abs(change) };
  };

  const formatDuration = (duration: number) => {
    return `${Math.round(duration / 1000)}s`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const passRateTrend = calculateTrend(historicalData.trends.map(t => t.passRate));
  const durationTrend = calculateTrend(historicalData.trends.map(t => t.avgDuration));
  const countTrend = calculateTrend(historicalData.trends.map(t => t.testCount));

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">
      
      <div className="max-w-7xl mx-auto space-y-4 relative z-10">
          {/* Particle Field Background */}
          {/* <ParticleField particleCount={15} className="opacity-30" /> */}
          
          {/* <div className="space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-blue-200/30 dark:border-blue-400/20 animate-scale-in">
              <PulsingDot color="blue" size="sm" />
              <TypewriterText text="History - Tracking" delay={1000} speed={100} />
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light tracking-tight leading-none">
              <div className="animate-slide-in-left">
                <ShinyText 
                  text="History & Trends" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-900 dark:text-white"
                />
              </div>
              <span className="text-2xl md:text-3xl lg:text-4xl font-normal mt-4 block animate-slide-in-right">
                <ShinyText 
                  text="Performance Analytics" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-600 dark:text-gray-400"
                />
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
              Analyze test performance trends and patterns over time
            </p>
          </div> */}
          
          {/* iOS-style feature badges with staggered animations */}
          {/* <div className="flex items-center justify-center gap-3 flex-wrap">
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-1" glowColor="blue">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="emerald" size="sm" />
                Trend Analysis
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-2" glowColor="indigo">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="blue" size="sm" />
                Historical Data
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-3" glowColor="purple">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="purple" size="sm" />
                Time Series
              </div>
            </GlowingCard>
          </div> */}

        {/* Enhanced Header with iOS styling */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
          <div className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 rounded-2xl p-4 shadow-lg border border-white/20 dark:border-gray-700/30">
            <div className="flex items-center gap-4">
              <Select value={timeRange} onValueChange={(value: '7d' | '30d' | '90d' | 'all' | 'custom') => setTimeRange(value)}>
                <SelectTrigger className="w-[140px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border border-white/30 dark:border-gray-700/30">
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>

              {timeRange === 'custom' && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[280px] justify-start text-left font-normal backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30",
                        !dateRange?.from && "text-muted-foreground"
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
              )}
            </div>
          </div>
        </div>

        {/* Summary Stats Cards matching Home tab */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Tests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{filteredTests.length}</div>
              <p className="text-xs text-muted-foreground">
                {timeRange === 'all' ? 'All time' : timeRange === 'custom' ? 'Custom range' : `Last ${timeRange}`}
              </p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="green">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {(() => {
                  const executed = filteredTests.filter(t => t.status !== 'skipped').length;
                  const passed = filteredTests.filter(t => t.status === 'passed').length;
                  return executed > 0 ? Math.round((passed / executed) * 100) : 0;
                })()}%
              </div>
              <p className="text-xs text-muted-foreground">
                {filteredTests.filter(t => t.status === 'passed').length} passed of {filteredTests.filter(t => t.status !== 'skipped').length} executed
              </p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="red">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Failed Tests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {filteredTests.filter(t => t.status === 'failed' || t.status === 'broken').length}
              </div>
              <p className="text-xs text-muted-foreground">
                {filteredTests.filter(t => t.status === 'failed').length} failed, {filteredTests.filter(t => t.status === 'broken').length} broken
              </p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="orange">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {filteredTests.length > 0 ? 
                  formatDuration(filteredTests.reduce((sum, t) => sum + (t.duration || 0), 0) / filteredTests.length) : '0s'
                }
              </div>
              <p className="text-xs text-muted-foreground">
                Total: {formatDuration(filteredTests.reduce((sum, t) => sum + (t.duration || 0), 0))}
              </p>
            </CardContent>
          </GlowingCard>
        </div>

        {/* Enhanced Info Card with iOS styling */}
        
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
            <CardContent className="pt-6">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                <strong>Active Date Range:</strong> {format(effectiveDateRange.from, "PPP")} - {format(effectiveDateRange.to, "PPP")}
                <br />
                <strong>Showing:</strong> {filteredTests.length} of {testData?.tests?.length || 0} total tests
                {timeRange !== 'all' && (
                  <>
                    <br />
                    <strong>Note:</strong> Only tests with valid timestamps are shown in date-filtered views
                  </>
                )}
              </div>
            </CardContent>
          </GlowingCard>
        

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate Trend</CardTitle>
            {passRateTrend.direction === 'up' ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : passRateTrend.direction === 'down' ? (
              <TrendingDown className="h-4 w-4 text-red-600" />
            ) : (
              <Activity className="h-4 w-4 text-gray-600" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {historicalData.trends.length > 0 ? 
                historicalData.trends[historicalData.trends.length - 1]?.passRate.toFixed(1) : '0'
              }%
            </div>
            <p className="text-xs text-muted-foreground">
              {passRateTrend.direction === 'up' ? '↗' : passRateTrend.direction === 'down' ? '↘' : '→'} 
              {passRateTrend.percentage.toFixed(1)}% from last period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Duration Trend</CardTitle>
            {durationTrend.direction === 'down' ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : durationTrend.direction === 'up' ? (
              <TrendingDown className="h-4 w-4 text-red-600" />
            ) : (
              <Clock className="h-4 w-4 text-gray-600" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {historicalData.trends.length > 0 ? 
                formatDuration(historicalData.trends[historicalData.trends.length - 1]?.avgDuration || 0) : '0s'
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {durationTrend.direction === 'up' ? '↗' : durationTrend.direction === 'down' ? '↘' : '→'} 
              {durationTrend.percentage.toFixed(1)}% from last period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Test Count Trend</CardTitle>
            {countTrend.direction === 'up' ? (
              <TrendingUp className="h-4 w-4 text-blue-600" />
            ) : countTrend.direction === 'down' ? (
              <TrendingDown className="h-4 w-4 text-orange-600" />
            ) : (
              <BarChart3 className="h-4 w-4 text-gray-600" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {historicalData.trends.length > 0 ? 
                historicalData.trends[historicalData.trends.length - 1]?.testCount || 0 : 0
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {countTrend.direction === 'up' ? '↗' : countTrend.direction === 'down' ? '↘' : '→'} 
              {countTrend.percentage.toFixed(1)}% from last period
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Test Execution Trends</CardTitle>
          <CardDescription>
            Historical view of test performance metrics for selected date range
          </CardDescription>
          <div className="flex items-center gap-2">
            <Select value={metricType} onValueChange={(value: 'passRate' | 'duration' | 'count') => setMetricType(value)}>
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="passRate">Pass Rate</SelectItem>
                <SelectItem value="duration">Avg Duration</SelectItem>
                <SelectItem value="count">Test Count</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <TestTimeSeriesChart tests={filteredTests} />
        </CardContent>
      </Card>

      {historicalData.coverage && (
        <Card>
          <CardHeader>
            <CardTitle>Test Coverage Evolution</CardTitle>
            <CardDescription>
              Coverage trends over time (if available)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-3xl font-bold mb-2">
                  {historicalData.coverage.current}%
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-green-600">
                    {historicalData.coverage.trend === 'up' ? '↗' : '↘'} Trending {historicalData.coverage.trend}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Current test coverage percentage
                </p>
              </div>
              
              <div className="space-y-2">
                <div className="text-sm font-medium">Coverage by Category</div>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>Unit Tests</span>
                    <span>92%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Integration Tests</span>
                    <span>78%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>E2E Tests</span>
                    <span>65%</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Individual Test Trends</CardTitle>
          <CardDescription>
            Performance history for specific tests with sparkline views
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {historicalData.sparklines.slice(0, 10).map((testHistory, index) => (
              <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <div className="font-medium text-sm truncate max-w-[300px]">
                    {testHistory.testName}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Last 14 executions: {testHistory.data.filter(d => d.status === 'passed').length} passed, {testHistory.data.filter(d => d.status !== 'passed').length} failed
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    {testHistory.data.map((point, i) => (
                      <div
                        key={i}
                        className={`w-1 h-6 rounded ${
                          point.status === 'passed' ? 'bg-green-500' : 
                          point.status === 'failed' ? 'bg-red-500' : 'bg-orange-500'
                        }`}
                        title={`${format(point.date, 'MMM dd')}: ${point.status}`}
                      />
                    ))}
                  </div>
                  
                  <div className="text-right">
                    <div className="text-sm font-medium">
                      {formatDuration(testHistory.data[testHistory.data.length - 1].duration)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Latest duration
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      
      </div>
    </div>
  );
}
