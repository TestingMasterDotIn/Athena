import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarIcon, Search, FolderOpen, PlayCircle, CheckCircle, XCircle, Clock, Home, RefreshCw, BarChart3, ChevronDown, Eye, Activity, Gauge, Target, Database, Brain } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useToast } from '@/hooks/use-toast';
import ShinyText from '@/components/ShinyText';
import AnimatedAISvg from '@/components/AnimatedAISvg';
import {
  FloatingElement,
  GlowingCard,
  PulsingDot,
  TypewriterText,
  ParticleField,
  MorphingShape
} from '@/components/ReactBitsAnimations';
import NavigationTabs from '@/components/NavigationTabs';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import { ReportCard } from './components/ReportCard';
import { StatsOverview } from './components/StatsOverview';
import { FilterBar } from './components/FilterBar';

// Type definition for report structure
interface Report {
  project: string;
  name: string;
  date: string;
  runIndex: number;
  status: 'passed' | 'failed' | 'warning';
  tests: { total: number; passed: number; failed: number; skipped: number };
  duration: string;
}

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [dateFilterMode, setDateFilterMode] = useState<'single' | 'range'>('single');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [reports, setReports] = useState<Report[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasInitialLoad, setHasInitialLoad] = useState(false);
  const [lastRefreshTime, setLastRefreshTime] = useState<Date | null>(null);
  const [scanDirectory, setScanDirectory] = useState<string>('');
  const [isFlashing, setIsFlashing] = useState(false);
  // Popover state management
  const [singleDateOpen, setSingleDateOpen] = useState(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const { toast } = useToast();

  const [selectedReports, setSelectedReports] = useState<string[]>([]);

  // Toggle report selection
  const toggleReportSelection = (reportName: string) => {
    setSelectedReports(prev => {
      if (prev.includes(reportName)) {
        return prev.filter(name => name !== reportName);
      } else {
        if (prev.length >= 2) {
          return prev;
        }
        return [...prev, reportName];
      }
    });
  };

  // Navigate to comparison page
  const handleCompare = () => {
    if (selectedReports.length === 2) {
      navigate(`/compare?r1=${encodeURIComponent(selectedReports[0])}&r2=${encodeURIComponent(selectedReports[1])}`);
    }
  };

  // Clear selection
  const clearSelection = () => {
    setSelectedReports([]);
  };

  // Get unique projects
  const projects = useMemo(() => {
    return Array.from(new Set(reports.map(report => report.project)));
  }, [reports]);

  // Get dates with reports
  const datesWithReports = useMemo(() => {
    return new Set(reports.map(report => report.date));
  }, [reports]);

  // Filter reports based on selected date/range, project, and search
  const filteredReports = useMemo(() => {
    return reports.filter(report => {
      let matchesDate = true;

      if (dateFilterMode === 'single' && selectedDate) {
        matchesDate = report.date === format(selectedDate, 'yyyy-MM-dd');
      } else if (dateFilterMode === 'range' && (startDate || endDate)) {
        const reportDate = new Date(report.date);
        if (startDate && reportDate < startDate) {
          matchesDate = false;
        }
        if (endDate && reportDate > endDate) {
          matchesDate = false;
        }
      }

      const matchesProject = selectedProject === 'all' || report.project === selectedProject;
      const matchesSearch = !searchQuery ||
        report.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.project.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesDate && matchesProject && matchesSearch;
    });
  }, [selectedDate, startDate, endDate, dateFilterMode, selectedProject, searchQuery, reports]);

  // Calculate aggregated test statistics for filtered reports
  const testStatistics = useMemo(() => {
    const stats = filteredReports.reduce((acc, report) => {
      acc.totalTests += report.tests.total;
      acc.passedTests += report.tests.passed;
      acc.failedTests += report.tests.failed;
      acc.skippedTests += report.tests.skipped;
      acc.passedReports += report.status === 'passed' ? 1 : 0;
      acc.failedReports += report.status === 'failed' ? 1 : 0;
      return acc;
    }, {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      skippedTests: 0,
      passedReports: 0,
      failedReports: 0
    });

    // Calculate pass rate based on actual test results (excluding skipped tests)
    const executedTests = stats.totalTests - stats.skippedTests;
    const testPassRate = executedTests > 0
      ? Math.round((stats.passedTests / executedTests) * 100)
      : 0;

    // Calculate report-level pass rate
    const reportPassRate = filteredReports.length > 0
      ? Math.round((stats.passedReports / filteredReports.length) * 100)
      : 0;

    return {
      ...stats,
      testPassRate,
      reportPassRate,
      executedTests
    };
  }, [filteredReports]);

  // Function to clear all date filters
  const clearAllDateFilters = () => {
    setSelectedDate(undefined);
    setStartDate(undefined);
    setEndDate(undefined);
    setDateFilterMode('single');
  };

  // Function to handle navigation with flash effect
  const handleNavigation = (targetPath: string, hubName: string) => {
    const currentPath = location.pathname;

    // Check if user is already on the target page
    if (currentPath === targetPath) {
      // Flash effect
      setIsFlashing(true);

      // Show toast notification
      toast({
        title: `Already on ${hubName}`,
        description: `You are currently viewing the ${hubName} page.`,
        duration: 2000,
      });

      // Remove flash effect after animation
      setTimeout(() => {
        setIsFlashing(false);
      }, 600);
    } else {
      // Navigate to the target page
      navigate(targetPath);
    }
  };

  const handleReportClick = (reportName: string) => {
    // Open the HTML report from the scan directory with allure-report path
    // The URL should be /{scanDirectory}/reportName/allure-report/
    // In production, reports are served at /AutomationReports/* via express.static
    const reportUrl = `/${scanDirectory}/${reportName}/allure-report/`;
    console.log('Opening report URL:', reportUrl);
    window.open(reportUrl, '_blank');
  };

  // Fetch reports from disk by scanning parent directory
  const refreshReports = async () => {
    setIsRefreshing(true);
    try {
      console.log('=== CALLING UNIFIED API TO SCAN DIRECTORY ===');

      // Use relative URL in production, localhost:3000 for local testing
      const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
      const apiUrl = `${API_BASE_URL}/api/scan-allure-reports`;

      console.log('Making API call to:', apiUrl);

      // Call the unified backend API
      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('API Response:', data);

      // Use the scanned directory from API response
      const scanDirParam = data.scannedDirectory ? data.scannedDirectory.split(/[\\/]/).pop() : 'AutomationReports';
      setScanDirectory(scanDirParam);

      const rawReports = data.reports || [];

      // Map the new API response format to the Report interface
      const discoveredReports: Report[] = rawReports.map((r: any) => {
        // Calculate status
        let status: 'passed' | 'failed' | 'warning' = 'warning';
        const failedCount = (r.summary.failed || 0) + (r.summary.broken || 0);
        if (failedCount > 0) {
          status = 'failed';
        } else if (r.summary.passed > 0) {
          status = 'passed';
        }

        // Format duration
        const durationMs = r.summary.duration || 0;
        const hours = Math.floor(durationMs / 3600000);
        const minutes = Math.floor((durationMs % 3600000) / 60000);
        const seconds = Math.floor((durationMs % 60000) / 1000);
        let durationStr = `${seconds}s`;
        if (hours > 0) {
          durationStr = `${hours}hr ${minutes}min`;
        } else if (minutes > 0) {
          durationStr = `${minutes}min ${seconds}s`;
        }

        return {
          project: r.projectName,
          name: r.folderName,
          date: r.date,
          runIndex: r.runIndex,
          status: status,
          tests: {
            total: r.summary.total || 0,
            passed: r.summary.passed || 0,
            failed: failedCount,
            skipped: r.summary.skipped || 0
          },
          duration: durationStr
        };
      });

      // Sort reports by date (descending) and then by runIndex (descending)
      discoveredReports.sort((a, b) => {
        const dateComparison = b.date.localeCompare(a.date);
        if (dateComparison !== 0) return dateComparison;
        return b.runIndex - a.runIndex;
      });

      setReports(discoveredReports);
      setLastRefreshTime(new Date());
      setHasInitialLoad(true);

      // Show success toast
      toast({
        title: "Scan Complete",
        description: `Found ${discoveredReports.length} report(s).`,
        duration: 3000,
      });

    } catch (error) {
      console.error('Failed to scan directory:', error);
      console.error('Error details:', error instanceof Error ? error.message : String(error));

      const errorMessage = process.env.NODE_ENV === 'production'
        ? "Failed to scan directory. Check server logs."
        : "Make sure the backend server is running: npm run server";

      toast({
        title: "Scan Failed",
        description: errorMessage,
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Auto-refresh reports when component mounts
  useEffect(() => {
    // Automatically fetch reports when the component loads
    refreshReports();
  }, []); // Empty dependency array means this runs once on mount

  return (
    <div className={`min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 relative transition-all duration-300 ${isFlashing ? 'animate-pulse bg-blue-50/50 dark:bg-blue-950/30' : ''}`}>
      {/* Scrolling Navigation */}
      <ScrollingNavigation />

      {/* Flash overlay */}
      {isFlashing && (
        <div className="fixed inset-0 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 animate-ping z-50 pointer-events-none" />
      )}

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.1),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-purple-100/40 via-transparent to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />

      <div className="container mx-auto px-6 py-8 space-y-8 relative z-10 pt-5">

        {/* Header Section: Title (Left) and Filters (Right) */}
        <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6 mb-8">
          {/* Title and Subtitle */}
          <div className="space-y-2 text-center xl:text-left">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Reports Hub
            </h1>
            <p className="text-muted-foreground text-lg">
              Test Execution insights and metrics
            </p>
          </div>

          {/* Filter Bar - Now positioned on the right */}
          <div className="w-full xl:w-auto flex-1 xl:max-w-5xl">
            <FilterBar
              dateFilterMode={dateFilterMode}
              setDateFilterMode={setDateFilterMode}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
              selectedProject={selectedProject}
              setSelectedProject={setSelectedProject}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              projects={projects}
              reports={reports}
              filteredReports={filteredReports}
              datesWithReports={datesWithReports}
              clearAllDateFilters={clearAllDateFilters}
              singleDateOpen={singleDateOpen}
              setSingleDateOpen={setSingleDateOpen}
              startDateOpen={startDateOpen}
              setStartDateOpen={setStartDateOpen}
              endDateOpen={endDateOpen}
              setEndDateOpen={setEndDateOpen}
            />
          </div>
        </div>

        {/* Quick Stats Overview */}
        <StatsOverview stats={testStatistics} reportCount={filteredReports.length} />

        {/* Reports Grid */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold">Available Reports</h2>
              {lastRefreshTime && (
                <p className="text-sm text-muted-foreground">
                  Last refreshed: {format(lastRefreshTime, 'MMM dd, yyyy HH:mm:ss')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={refreshReports}
                disabled={isRefreshing}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <FolderOpen className="h-4 w-4" />
                Scans: ../ (parent directory)
              </div>

            </div>
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${isRefreshing ? 'opacity-50 pointer-events-none' : ''}`}>
            {filteredReports.map((report, index) => (
              <ReportCard
                key={report.name}
                report={report}
                onClick={handleReportClick}
                index={index}
                isSelected={selectedReports.includes(report.name)}
                isDisabled={selectedReports.length >= 2 && !selectedReports.includes(report.name)}
                onToggleSelect={toggleReportSelection}
              />
            ))}
          </div>
        </div>

        {filteredReports.length === 0 && (
          <Card className="text-center py-12 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
            <CardContent>
              <div className="space-y-4">
                <div className="mx-auto w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center">
                  <FolderOpen className="h-8 w-8 text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">
                    {!hasInitialLoad ? 'Ready to Scan for Reports' : 'No Reports Found'}
                  </h3>
                  <p className="text-muted-foreground max-w-md mx-auto">
                    {!hasInitialLoad
                      ? 'Click the Refresh button to scan the parent directory for automation reports.'
                      : 'No automation reports match your current filters. Try adjusting your search criteria or check if reports are available in the scanned folder structure.'
                    }
                  </p>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Expected folder structure:</strong></p>
                  <div className="bg-muted/30 p-3 rounded-lg text-left max-w-md mx-auto font-mono text-xs">
                    ../ (parent directory)<br />
                    ├── ProjectName-TestAutomation-20250801.1/<br />
                    ├── ProjectName-TestAutomation-YYYYMMDD.X/<br />
                    └── AnyFolder-YYYYMMDD.X/<br />
                    <br />
                    Pattern: *-YYYYMMDD.* (any folder ending with date.runindex)
                  </div>
                </div>
                {!hasInitialLoad && (
                  <Button
                    onClick={refreshReports}
                    disabled={isRefreshing}
                    className="mt-4"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                    {isRefreshing ? 'Scanning...' : 'Scan for Reports'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Comparison Floating Action Button */}
        {selectedReports.length > 0 && (
          <div className="fixed bottom-8 right-8 z-50 flex flex-col items-end gap-2 animate-in slide-in-from-bottom-4 fade-in duration-300">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-4 flex items-center gap-4">
              <div className="text-sm font-medium">
                {selectedReports.length} report{selectedReports.length !== 1 ? 's' : ''} selected
                {selectedReports.length < 2 && <span className="text-muted-foreground ml-1">(select 2 to compare)</span>}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSelection}
                  className="h-8 px-2 text-muted-foreground hover:text-foreground"
                >
                  Clear
                </Button>
                <Button
                  onClick={handleCompare}
                  disabled={selectedReports.length !== 2}
                  className="h-8 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Compare Reports
                </Button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};