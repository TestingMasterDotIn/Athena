import { useMemo } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";
import { cn } from "@/lib/utils";
import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";
import { FailureClusters } from "./components/FailureClusters";
import { TagsAnalysis } from "./components/TagsAnalysis";
import { PerformanceMonitor } from "./components/PerformanceMonitor";
import { TodaysFailures } from "./components/TodaysFailures";

export default function Failures() {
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
      // Exclude tests without timestamps when date filtering
      if (!test.time?.start) return false;
      const testDate = new Date(test.time.start);
      if (isNaN(testDate.getTime())) return false;

      const afterStart = !dateRange.start || testDate >= dateRange.start;
      const beforeEnd = !dateRange.end || testDate <= dateRange.end;

      return afterStart && beforeEnd;
    });
  }, [testData?.tests, dateRange, projectFilter, selectedCategories]);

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

        <Tabs defaultValue="patterns" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-[800px] mb-6">
            <TabsTrigger value="today" className="relative">
              Today's Failures
              <span className="ml-2 flex h-2 w-2 rounded-full bg-red-600 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="patterns" className="relative">
              Smart Pattern Analysis
              <span className="ml-2 flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            </TabsTrigger>
            <TabsTrigger value="tags">Tags Analysis</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="today">
            <TodaysFailures tests={filteredTests} />
          </TabsContent>

          <TabsContent value="patterns">
            <FailureClusters tests={filteredTests} />
          </TabsContent>

          <TabsContent value="tags">
            <TagsAnalysis tests={filteredTests} />
          </TabsContent>

          <TabsContent value="performance">
            <PerformanceMonitor tests={filteredTests} />
          </TabsContent>
        </Tabs>

      </div>
    </div>
  );
}