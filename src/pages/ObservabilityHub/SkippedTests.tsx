import { useMemo } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";
import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";
import { TodaysSkipped } from "./components/TodaysSkipped";
import { TagsAnalysis } from "./components/TagsAnalysis";
import { PerformanceMonitor } from "./components/PerformanceMonitor";
import { SkippedHistoryTab } from "./SkippedHistory";

export default function SkippedTests() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();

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
      if (!test.time?.start) return false;
      const testDate = new Date(test.time.start);
      if (isNaN(testDate.getTime())) return false;

      const afterStart = !dateRange.start || testDate >= dateRange.start;
      const beforeEnd = !dateRange.end || testDate <= dateRange.end;

      return afterStart && beforeEnd;
    });
  }, [testData?.tests, dateRange, projectFilter, selectedCategories]);

  // Filter to only skipped tests for Tags/Performance
  const skippedTests = useMemo(() => {
    return filteredTests.filter(t => t.status === 'skipped');
  }, [filteredTests]);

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

        <Tabs defaultValue="today" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-[800px] mb-6">
            <TabsTrigger value="today" className="relative">
              Today&apos;s Skipped
              <span className="ml-2 flex h-2 w-2 rounded-full bg-slate-500 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="history">Skipped History</TabsTrigger>
            <TabsTrigger value="tags">Tags Analysis</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="today">
            <TodaysSkipped tests={filteredTests} />
          </TabsContent>

          <TabsContent value="history">
            <SkippedHistoryTab tests={filteredTests} />
          </TabsContent>

          <TabsContent value="tags">
            <TagsAnalysis tests={skippedTests} />
          </TabsContent>

          <TabsContent value="performance">
            <PerformanceMonitor tests={skippedTests} />
          </TabsContent>
        </Tabs>

      </div>
    </div>
  );
}
