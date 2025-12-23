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
import ExportButtons from "@/components/widgets/ExportButtons";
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

export default function TestExplorer() {
  const { testData, loading } = useTestData();
  const { projectFilter } = useData();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  const [selectedTest, setSelectedTest] = useState<TestBehavior | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  // Debounced search for better performance
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  
  // Ref for table container
  const tableRef = useRef<HTMLDivElement>(null);

  // Optimized filtering with memoization
  const filteredTests = useMemo(() => {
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
        // Early return for performance
        if (!test) return false;
        
        // Check each field and return as soon as a match is found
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

    return filtered;
  }, [testData?.tests, debouncedSearchTerm, statusFilter, projectFilter]);

  // Separate sorting to avoid re-filtering when sort changes
  const sortedTests = useMemo(() => {
    const sorted = [...filteredTests];
    
    sorted.sort((a, b) => {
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
  }, [filteredTests, sortBy]);

  // Pagination calculations
  const totalPages = Math.ceil(sortedTests.length / itemsPerPage);
  const paginatedTests = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return sortedTests.slice(startIndex, endIndex);
  }, [sortedTests, currentPage, itemsPerPage]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, statusFilter, sortBy]);

  const formatDuration = useCallback((duration: number) => {
    return `${Math.round(duration / 1000)}s`;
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

  const renderTestRow = (test: TestBehavior, index: number) => (
    <TableRow key={test.uid || index}>
      <TableCell className="font-medium">
        <div>
          <div className="font-semibold">{test.name}</div>
          {test.fullName && test.fullName !== test.name && (
            <div className="text-xs text-muted-foreground truncate max-w-[300px]">
              {test.fullName}
            </div>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Badge className={statusColors[test.status]} variant="secondary">
          <div className="flex items-center gap-1">
            {statusIcons[test.status]}
            {test.status}
          </div>
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {formatDuration(test.duration || 0)}
        </div>
      </TableCell>
      <TableCell>
        {test.retryCount && test.retryCount > 0 ? (
          <div className="flex items-center gap-1">
            <RotateCcw className="h-3 w-3" />
            {test.retryCount}
          </div>
        ) : (
          "-"
        )}
      </TableCell>
      <TableCell>
        <span className="text-sm text-muted-foreground">
          {test.suiteName || test.packageName || "-"}
        </span>
      </TableCell>
      <TableCell>
        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTest(test)}
            >
              <Eye className="h-4 w-4" />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedTest?.name}</DialogTitle>
              <DialogDescription>Test execution details</DialogDescription>
            </DialogHeader>
            
            {selectedTest && (
              <div className="space-y-6">
                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Status</label>
                    <div className="mt-1">
                      <Badge className={statusColors[selectedTest.status]} variant="secondary">
                        <div className="flex items-center gap-1">
                          {statusIcons[selectedTest.status]}
                          {selectedTest.status}
                        </div>
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Duration</label>
                    <div className="mt-1 text-sm">{formatDuration(selectedTest.duration || 0)}</div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">UID</label>
                    <div className="mt-1 text-sm font-mono">{selectedTest.uid || "N/A"}</div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Thread</label>
                    <div className="mt-1 text-sm">{selectedTest.threadId || "N/A"}</div>
                  </div>
                </div>

                {/* Full Name */}
                {selectedTest.fullName && (
                  <div>
                    <label className="text-sm font-medium">Full Name</label>
                    <div className="mt-1 text-sm font-mono bg-muted p-2 rounded">
                      {selectedTest.fullName}
                    </div>
                  </div>
                )}

                {/* Parameters */}
                {selectedTest.parameters && selectedTest.parameters.length > 0 && (
                  <div>
                    <label className="text-sm font-medium">Parameters</label>
                    <div className="mt-1 space-y-1">
                      {selectedTest.parameters.map((param, idx) => (
                        <div key={idx} className="text-sm bg-muted p-2 rounded">
                          <span className="font-medium">{param.name}:</span> {param.value}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Error Details */}
                {selectedTest.statusDetails && (
                  <Collapsible>
                    <CollapsibleTrigger asChild>
                      <Button variant="outline" className="w-full">
                        <ChevronDown className="h-4 w-4 mr-2" />
                        Error Details
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-2">
                      {selectedTest.statusDetails.message && (
                        <div className="mb-4">
                          <label className="text-sm font-medium">Message</label>
                          <div className="mt-1 text-sm bg-red-50 dark:bg-red-900/20 p-3 rounded border">
                            {selectedTest.statusDetails.message}
                          </div>
                        </div>
                      )}
                      {selectedTest.statusDetails.trace && (
                        <div>
                          <label className="text-sm font-medium">Stack Trace</label>
                          <pre className="mt-1 text-xs bg-muted p-3 rounded overflow-x-auto">
                            {selectedTest.statusDetails.trace}
                          </pre>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                )}

                {/* Tags */}
                {selectedTest.tags && selectedTest.tags.length > 0 && (
                  <div>
                    <label className="text-sm font-medium">Tags</label>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {selectedTest.tags.map((tag, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </TableCell>
    </TableRow>
  );

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">
      
      <div className="max-w-7xl mx-auto space-y-4 relative z-10">
        {/* Header with Export Buttons */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
          <div className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 rounded-2xl p-4 shadow-lg border border-white/20 dark:border-gray-700/30">
            <div className="flex items-center gap-2">
              {testData && (
                <ExportButtons 
                  testData={testData} 
                  filteredTests={paginatedTests}
                />
              )}
            </div>
          </div>
        </div>

        {/* Enhanced Filters and Search */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="emerald">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900 dark:text-white">
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <Filter className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              Filters & Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tests by name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30"
                  />
                </div>
                
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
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
                  <SelectTrigger className="w-[150px] backdrop-blur-xl bg-white/60 dark:bg-slate-800/60 border-white/30 dark:border-gray-600/30">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="status">Status</SelectItem>
                    <SelectItem value="duration">Duration</SelectItem>
                    <SelectItem value="retries">Retries</SelectItem>
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Items per page:</span>
                  <Select value={itemsPerPage.toString()} onValueChange={(value) => setItemsPerPage(parseInt(value))}>
                    <SelectTrigger className="w-[100px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="200">200</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="text-sm text-gray-600 dark:text-gray-400">
                Showing {paginatedTests.length} of {sortedTests.length} filtered results ({testData?.totalTests || 0} total tests)
              </div>
            </div>
          </CardContent>
        </GlowingCard>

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
                  {paginatedTests.map((test, index) => renderTestRow(test, index))}
                  {paginatedTests.length === 0 && (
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
            {sortedTests.length > 0 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, sortedTests.length)} of {sortedTests.length} results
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