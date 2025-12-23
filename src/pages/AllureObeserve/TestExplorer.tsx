import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Search, Filter, Eye, ChevronDown, Clock, RotateCcw, AlertCircle, CheckCircle, XCircle, MinusCircle, TestTube, ChevronLeft, ChevronRight } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";

import { GlowingCard } from "@/components/ReactBitsAnimations";

const statusIcons = {
  passed: <CheckCircle className="h-4 w-4 text-green-600" />,
  failed: <XCircle className="h-4 w-4 text-red-600" />,
  broken: <AlertCircle className="h-4 w-4 text-orange-600" />,
  skipped: <MinusCircle className="h-4 w-4 text-gray-600" />
};

const statusColors = {
  passed: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  failed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  broken: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  skipped: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
};

// Debounce hook for search optimization
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";

export default function TestExplorer() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  // Change state to hold an array of executions (the history)
  const [selectedGroup, setSelectedGroup] = useState<TestBehavior[] | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Debounced search for better performance
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Ref for table container
  const tableRef = useRef<HTMLDivElement>(null);

  // Optimized filtering and grouping
  const groupedTests = useMemo(() => {
    if (!testData?.tests) return [];

    let filtered = testData.tests;

    // Apply project filter from context
    if (projectFilter !== 'all') {
      filtered = filtered.filter(test => test.packageName === projectFilter);
    }

    // Apply search filter with debounced term
    if (debouncedSearchTerm.trim()) {
      const searchLower = debouncedSearchTerm.toLowerCase();
      filtered = filtered.filter(test => {
        if (!test) return false;
        return (
          (test.name && test.name.toLowerCase().includes(searchLower)) ||
          (test.fullName && test.fullName.toLowerCase().includes(searchLower)) ||
          (test.suiteName && test.suiteName.toLowerCase().includes(searchLower)) ||
          (test.packageName && test.packageName.toLowerCase().includes(searchLower))
        );
      });
    }

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(test => test.status === statusFilter);
    }

    // GROUPING LOGIC: Group by fullName (or name as fallback)
    const groups = new Map<string, TestBehavior[]>();
    filtered.forEach(test => {
      const key = test.fullName || test.name;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(test);
    });

    // Convert map to array of groups, sorting each group's history by time (newest first)
    const result: TestBehavior[][] = [];
    groups.forEach(group => {
      // Sort executions within the group by start time descending
      group.sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));
      result.push(group);
    });

    return result;
  }, [testData?.tests, debouncedSearchTerm, statusFilter, projectFilter]);

  // Sorting logic for Groups
  const sortedGroups = useMemo(() => {
    const sorted = [...groupedTests];

    sorted.sort((groupA, groupB) => {
      // Compare based on the LATEST execution (index 0)
      const a = groupA[0];
      const b = groupB[0];

      switch (sortBy) {
        case "name":
          return (a.name || '').localeCompare(b.name || '');
        case "status":
          return (a.status || '').localeCompare(b.status || '');
        case "duration":
          return (b.duration || 0) - (a.duration || 0);
        case "retries":
          return (b.retryCount || 0) - (a.retryCount || 0);
        default:
          return 0;
      }
    });

    return sorted;
  }, [groupedTests, sortBy]);

  // Pagination calculations
  const totalPages = Math.ceil(sortedGroups.length / itemsPerPage);
  const paginatedGroups = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return sortedGroups.slice(startIndex, endIndex);
  }, [sortedGroups, currentPage, itemsPerPage]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, statusFilter, sortBy]);

  const formatDuration = useCallback((duration: number) => {
    return `${Math.round(duration / 1000)}s`;
  }, []);

  const formatDate = useCallback((timestamp?: number) => {
    if (!timestamp) return "-";
    return new Date(timestamp).toLocaleString();
  }, []);

  const handlePageChange = useCallback((newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      // Scroll to top of table
      tableRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [totalPages]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const renderTestRow = (group: TestBehavior[], index: number) => {
    const latestTest = group[0]; // The most recent execution
    const historyCount = group.length;

    // We use the latest test's UID or create a compound key if needed
    return (
      <TableRow key={latestTest.uid || index}>
        <TableCell className="font-medium">
          <div>
            <div className="font-semibold">{latestTest.name}</div>
            {latestTest.fullName && latestTest.fullName !== latestTest.name && (
              <div className="text-xs text-muted-foreground truncate max-w-[300px]">
                {latestTest.fullName}
              </div>
            )}
            {historyCount > 1 && (
              <Badge variant="outline" className="mt-1 text-[10px] h-5 border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-300">
                <RotateCcw className="h-3 w-3 mr-1" />
                {historyCount} executions
              </Badge>
            )}
          </div>
        </TableCell>
        <TableCell>
          <Badge className={statusColors[latestTest.status]} variant="secondary">
            <div className="flex items-center gap-1">
              {statusIcons[latestTest.status]}
              {latestTest.status}
            </div>
          </Badge>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(latestTest.duration || 0)}
          </div>
        </TableCell>
        <TableCell>
          {latestTest.retryCount && latestTest.retryCount > 0 ? (
            <div className="flex items-center gap-1">
              <RotateCcw className="h-3 w-3" />
              {latestTest.retryCount}
            </div>
          ) : (
            "-"
          )}
        </TableCell>
        <TableCell>
          <span className="text-sm text-muted-foreground">
            {latestTest.suiteName || latestTest.packageName || "-"}
          </span>
        </TableCell>
        <TableCell>
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedGroup(group)}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
              {selectedGroup && selectedGroup.some(g => g.uid === latestTest.uid) ? (
                <>
                  <DialogHeader>
                    <DialogTitle>{selectedGroup[0].name}</DialogTitle>
                    <DialogDescription>
                      Latest execution details and history
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-6 mt-2">
                    {/* Latest Execution Details */}
                    <div className="border rounded-lg p-4 bg-slate-50 dark:bg-slate-900/50">
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        Latest Execution
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Status</label>
                          <div className="mt-1">
                            <Badge className={statusColors[selectedGroup[0].status]} variant="secondary">
                              <div className="flex items-center gap-1">
                                {statusIcons[selectedGroup[0].status]}
                                {selectedGroup[0].status}
                              </div>
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Time</label>
                          <div className="mt-1 text-sm font-mono">{formatDate(selectedGroup[0].time?.start)}</div>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Duration</label>
                          <div className="mt-1 text-sm font-mono">{formatDuration(selectedGroup[0].duration || 0)}</div>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Thread</label>
                          <div className="mt-1 text-sm font-mono">{selectedGroup[0].threadId || "N/A"}</div>
                        </div>
                      </div>

                      {/* Error Details for Latest */}
                      {selectedGroup[0].statusDetails?.message && (
                        <div className="mt-4">
                          <label className="text-xs font-medium text-muted-foreground">Error Message</label>
                          <div className="mt-1 text-sm bg-red-50 dark:bg-red-900/20 p-3 rounded border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-mono text-xs whitespace-pre-wrap">
                            {selectedGroup[0].statusDetails.message}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Execution History Table */}
                    <div>
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <RotateCcw className="h-4 w-4 text-muted-foreground" />
                        Execution History
                      </h3>
                      <div className="border rounded-md overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50">
                              <TableHead className="h-8 text-xs">Time</TableHead>
                              <TableHead className="h-8 text-xs">Status</TableHead>
                              <TableHead className="h-8 text-xs">Duration</TableHead>
                              <TableHead className="h-8 text-xs">Error/Message</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {selectedGroup.map((run, idx) => (
                              <TableRow key={run.uid || idx} className="hover:bg-muted/30">
                                <TableCell className="py-2 text-xs font-mono">
                                  {formatDate(run.time?.start)}
                                </TableCell>
                                <TableCell className="py-2">
                                  <div className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full w-fit ${run.status === 'passed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                                    run.status === 'failed' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-gray-100 text-gray-700'
                                    }`}>
                                    {/* Tiny icons for history list */}
                                    {run.status === 'passed' && <CheckCircle className="h-3 w-3" />}
                                    {run.status === 'failed' && <XCircle className="h-3 w-3" />}
                                    {run.status}
                                  </div>
                                </TableCell>
                                <TableCell className="py-2 text-xs font-mono">
                                  {formatDuration(run.duration)}
                                </TableCell>
                                <TableCell className="py-2 text-xs max-w-[250px] truncate text-muted-foreground">
                                  {run.statusDetails?.message || "-"}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-8 text-center text-muted-foreground">
                  No details available
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">

      <div className="max-w-7xl mx-auto space-y-4 relative z-10">

        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>





        {/* Test Table with Pagination */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <TestTube className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Test Cases</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">
                  Page {currentPage} of {totalPages || 1}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Toolbar */}
            <div className="mb-6 space-y-4">
              <div className="flex flex-col xl:flex-row gap-4 justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tests..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[140px] bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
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

                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-[140px] bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Name</SelectItem>
                      <SelectItem value="status">Status</SelectItem>
                      <SelectItem value="duration">Duration</SelectItem>
                      <SelectItem value="retries">Retries</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">Rows:</span>
                    <Select value={itemsPerPage.toString()} onValueChange={(value) => setItemsPerPage(parseInt(value))}>
                      <SelectTrigger className="w-[70px] h-9 bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="text-xs text-muted-foreground">
                Showing {paginatedGroups.length} of {sortedGroups.length} unique tests ({testData?.totalTests || 0} executions)
              </div>
            </div>

            <div ref={tableRef} className="rounded-md border border-white/20 dark:border-gray-700/30">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Test Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Retries</TableHead>
                    <TableHead>Suite</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedGroups.map((group, index) => renderTestRow(group, index))}
                  {paginatedGroups.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No tests found matching your filters
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            {sortedGroups.length > 0 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, sortedGroups.length)} of {sortedGroups.length} results
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }

                      return (
                        <Button
                          key={i}
                          variant={pageNum === currentPage ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          className="w-10"
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </GlowingCard>
      </div>
    </div>
  );
}