import React, { useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  MinusCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  Loader2,
  FolderOpen,
  Tag,
  BookmarkIcon,
  MapPin,
} from "lucide-react";
import { isSameDay, format, formatDistanceToNow } from 'date-fns';
import { BarChart, Bar, ResponsiveContainer, Cell, Tooltip as RechartsTooltip } from 'recharts';

import { TestBehavior } from '@/types/behaviors';
import { useData } from '@/context/DataContext';
import { cn } from '@/lib/utils';
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { AttachmentGallery } from './AttachmentGallery';

interface TodaysSkippedProps {
  tests: TestBehavior[];
}

interface EnrichedSkipped {
  test: TestBehavior;
  allRuns: TestBehavior[];
  todaysRuns: TestBehavior[];
  skipReason: string;
  suiteName: string;
  historyData: Array<{ status: string; label: string }>;
}

export const TodaysSkipped: React.FC<TodaysSkippedProps> = ({ tests }) => {
  const { projectFilter } = useData();
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const itemsPerPage = 15;
  const today = useMemo(() => new Date(), []);

  // Group and filter skipped tests
  const enrichedSkipped = useMemo((): EnrichedSkipped[] => {
    const skippedTests: EnrichedSkipped[] = [];

    // Group by test name
    const testGroups = new Map<string, TestBehavior[]>();
    tests.forEach(test => {
      const key = test.fullName || test.name;
      if (!testGroups.has(key)) testGroups.set(key, []);
      testGroups.get(key)!.push(test);
    });

    testGroups.forEach((allRuns, testName) => {
      // Find runs where the test was skipped
      const skippedRuns = allRuns.filter(t => t.status === 'skipped');
      if (skippedRuns.length === 0) return;

      // Today's skipped runs
      const todaysRuns = skippedRuns.filter(t => {
        if (!t.time?.start) return false;
        return isSameDay(new Date(t.time.start), today);
      });

      // Only include tests that were skipped today
      if (todaysRuns.length === 0) return;

      // Use the most recent today's skipped run
      const sortedRuns = [...todaysRuns].sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));
      const latestRun = sortedRuns[0];

      const skipReason = latestRun.statusDetails?.message || 'No reason provided';
      const suiteName = latestRun.suiteName || latestRun.packageName || '-';

      // Build history data (last 20 runs) — newest first (left to right = latest to oldest)
      const historySorted = [...allRuns].sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0)).slice(0, 20);
      const historyData = historySorted.map(run => ({
        status: run.status,
        label: run.time?.start ? format(new Date(run.time.start), 'MMM dd') : '-',
      }));

      skippedTests.push({
        test: latestRun,
        allRuns,
        todaysRuns,
        skipReason,
        suiteName,
        historyData,
      });
    });

    // Sort by most recently skipped
    return skippedTests.sort((a, b) => (b.test.time?.start || 0) - (a.test.time?.start || 0));
  }, [tests, today]);

  // Summary stats
  const summary = useMemo(() => {
    const total = enrichedSkipped.length;
    const todaysTests = tests.filter(t => {
      if (!t.time?.start) return false;
      return isSameDay(new Date(t.time.start), today);
    });
    const skipRate = todaysTests.length > 0
      ? ((total / todaysTests.length) * 100).toFixed(1)
      : '0.0';
    const uniqueSuites = new Set(enrichedSkipped.map(ef => ef.suiteName)).size;
    const withReasons = enrichedSkipped.filter(ef => ef.skipReason !== 'No reason provided').length;
    return { total, skipRate, uniqueSuites, withReasons, todaysTotal: todaysTests.length };
  }, [enrichedSkipped, tests, today]);

  // Pagination
  const totalPages = Math.ceil(enrichedSkipped.length / itemsPerPage);
  const paginatedSkipped = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return enrichedSkipped.slice(start, start + itemsPerPage);
  }, [enrichedSkipped, currentPage]);

  // CSV Export
  const handleExportCSV = useCallback(() => {
    const headers = ['Test Name', 'Suite', 'Skip Reason', 'Last Skipped', 'Total Skipped Runs', 'Total Runs'];
    const rows = enrichedSkipped.map(ef => [
      ef.test.fullName || ef.test.name,
      ef.suiteName,
      ef.skipReason,
      ef.test.time?.start ? new Date(ef.test.time.start).toLocaleString() : '-',
      ef.allRuns.filter(r => r.status === 'skipped').length,
      ef.allRuns.length,
    ]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skipped-tests-${format(today, 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [enrichedSkipped, today]);

  const statusBarColor = (status: string) => {
    switch (status) {
      case 'passed': return '#22c55e';
      case 'failed': return '#ef4444';
      case 'broken': return '#f97316';
      case 'skipped': return '#94a3b8';
      default: return '#d1d5db';
    }
  };

  // Empty state
  if (enrichedSkipped.length === 0) {
    return (
      <div className="text-center p-12 text-gray-500">
        <div className="inline-flex p-4 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
          <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200">No Skipped Tests Today!</h3>
        <p className="text-sm mt-2 text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          All tests executed today are running. If no tests have run yet today, results will appear here once available.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Export */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-slate-600 to-slate-800 dark:from-slate-300 dark:to-slate-100 bg-clip-text text-transparent">
            Today&apos;s Skipped — {format(today, 'MMMM d, yyyy')}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Skipped tests from today&apos;s runs with historical context
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleExportCSV}
            variant="outline"
            className="gap-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="slate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Total Skipped</CardTitle>
            <div className="p-2 bg-slate-500/20 rounded-xl">
              <MinusCircle className="h-4 w-4 text-slate-600 dark:text-slate-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.total}</div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
              Unique tests skipped today
            </p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="blue">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Skip Rate</CardTitle>
            <div className="p-2 bg-blue-500/20 rounded-xl">
              <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.skipRate}%</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">of {summary.todaysTotal} tests run today</p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Affected Suites</CardTitle>
            <div className="p-2 bg-purple-500/20 rounded-xl">
              <FolderOpen className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.uniqueSuites}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Unique suites with skips</p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="amber">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">With Reason</CardTitle>
            <div className="p-2 bg-amber-500/20 rounded-xl">
              <Tag className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.withReasons}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Tests with skip reason annotation</p>
          </CardContent>
        </GlowingCard>
      </div>

      {/* Skipped Tests Table */}
      <Card className="backdrop-blur-xl bg-white/30 dark:bg-black/30 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden shadow-xl">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-white/20 dark:border-white/5 hover:bg-transparent">
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Test</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Skip Reason</TableHead>
                  <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Annotations</TableHead>
                  <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">History</TableHead>
                  <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Total Runs</TableHead>
                  <TableHead className="w-[100px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedSkipped.map((ef) => {
                  const isExpanded = expandedTest === (ef.test.fullName || ef.test.name);
                  const testKey = ef.test.fullName || ef.test.name;
                  return (
                    <React.Fragment key={testKey}>
                      <TableRow
                        className={cn(
                          "border-b border-white/10 dark:border-white/5 hover:bg-white/5 dark:hover:bg-white/5 transition-colors cursor-pointer",
                          isExpanded && "bg-white/10 dark:bg-white/10"
                        )}
                        onClick={() => setExpandedTest(isExpanded ? null : testKey)}
                      >
                        <TableCell className="font-medium">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-slate-800 dark:text-slate-200 text-sm">
                                {ef.test.name}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {ef.suiteName}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <span className="text-xs text-muted-foreground truncate max-w-[200px] inline-block">
                                  {ef.skipReason.length > 60 ? ef.skipReason.substring(0, 60) + '...' : ef.skipReason}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-[400px]">
                                <p className="text-xs whitespace-pre-wrap">{ef.skipReason}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {ef.test.annotations && ef.test.annotations.length > 0 ? (
                              ef.test.annotations.map((ann, annIdx) => (
                                <TooltipProvider key={annIdx}>
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "text-[10px] cursor-help",
                                          ann.type === 'skip' && "bg-slate-500/10 text-slate-600 border-slate-500/20",
                                          ann.type === 'fixme' && "bg-amber-500/10 text-amber-600 border-amber-500/20",
                                          ann.type === 'slow' && "bg-blue-500/10 text-blue-600 border-blue-500/20",
                                          ann.type === 'fail' && "bg-red-500/10 text-red-600 border-red-500/20",
                                          !['skip', 'fixme', 'slow', 'fail'].includes(ann.type) && "bg-purple-500/10 text-purple-600 border-purple-500/20"
                                        )}
                                      >
                                        {ann.type}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-[300px]">
                                      <p className="text-xs font-semibold">{ann.type}</p>
                                      {ann.description && <p className="text-xs mt-1">{ann.description}</p>}
                                      {ann.location && (
                                        <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                                          {ann.location.file.split('/').pop()}:{ann.location.line}
                                        </p>
                                      )}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-0.5">
                            {ef.historyData.slice(-10).map((h, idx) => (
                              <div
                                key={idx}
                                className="w-3 h-5 rounded-sm"
                                style={{ backgroundColor: statusBarColor(h.status) }}
                                title={`${h.label}: ${h.status}`}
                              />
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary" className="bg-slate-500/20 text-slate-700 dark:text-slate-300">
                            {ef.allRuns.length}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedTest(isExpanded ? null : testKey);
                            }}
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow className="border-b border-white/10 dark:border-white/5 bg-white/5 dark:bg-white/5">
                          <TableCell colSpan={6} className="p-6">
                            <div className="space-y-4">
                              {/* Skip Reason */}
                              <div>
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Skip Reason</h4>
                                <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono text-xs whitespace-pre-wrap">
                                  {ef.skipReason}
                                </div>
                              </div>

                              {/* Annotations Detail */}
                              {ef.test.annotations && ef.test.annotations.length > 0 && (
                                <div>
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                                    <BookmarkIcon className="h-3.5 w-3.5" />
                                    Annotations ({ef.test.annotations.length})
                                  </h4>
                                  <div className="space-y-2">
                                    {ef.test.annotations.map((ann, annIdx) => (
                                      <div key={annIdx} className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "shrink-0 mt-0.5",
                                            ann.type === 'skip' && "bg-slate-500/10 text-slate-600 border-slate-500/20",
                                            ann.type === 'fixme' && "bg-amber-500/10 text-amber-600 border-amber-500/20",
                                            ann.type === 'slow' && "bg-blue-500/10 text-blue-600 border-blue-500/20",
                                            ann.type === 'fail' && "bg-red-500/10 text-red-600 border-red-500/20",
                                            !['skip', 'fixme', 'slow', 'fail'].includes(ann.type) && "bg-purple-500/10 text-purple-600 border-purple-500/20"
                                          )}
                                        >
                                          {ann.type}
                                        </Badge>
                                        <div className="flex-1 min-w-0">
                                          {ann.description && (
                                            <p className="text-sm text-slate-700 dark:text-slate-300">{ann.description}</p>
                                          )}
                                          {ann.location && (
                                            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
                                              <MapPin className="h-3 w-3 shrink-0" />
                                              <span className="font-mono truncate">
                                                {ann.location.file.split('/').pop()}:{ann.location.line}:{ann.location.column}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Details */}
                              <div className="grid grid-cols-4 gap-4">
                                <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                  <div className="text-lg font-bold text-slate-600 dark:text-slate-300">
                                    {ef.allRuns.filter(r => r.status === 'skipped').length}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">Times Skipped</div>
                                </div>
                                <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                  <div className="text-lg font-bold text-green-600 dark:text-green-400">
                                    {ef.allRuns.filter(r => r.status === 'passed').length}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">Times Passed</div>
                                </div>
                                <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                  <div className="text-lg font-bold text-red-600 dark:text-red-400">
                                    {ef.allRuns.filter(r => r.status === 'failed' || r.status === 'broken').length}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">Times Failed</div>
                                </div>
                                <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                  <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                    {ef.allRuns.length}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Runs</div>
                                </div>
                              </div>

                              {/* History Bar Chart */}
                              <div>
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Run History</h4>
                                <div className="h-[100px] w-full bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={ef.historyData}>
                                      <RechartsTooltip
                                        content={({ payload }) => {
                                          if (!payload?.[0]) return null;
                                          const data = payload[0].payload;
                                          return (
                                            <div className="bg-white dark:bg-slate-800 p-2 rounded-lg shadow-lg border text-xs">
                                              <p className="capitalize font-semibold" style={{ color: statusBarColor(data.status) }}>{data.status}</p>
                                              <p className="text-muted-foreground">{data.label}</p>
                                            </div>
                                          );
                                        }}
                                      />
                                      <Bar dataKey={() => 1} radius={[2, 2, 0, 0]}>
                                        {ef.historyData.map((entry, index) => (
                                          <Cell key={index} fill={statusBarColor(entry.status)} />
                                        ))}
                                      </Bar>
                                    </BarChart>
                                  </ResponsiveContainer>
                                </div>
                              </div>

                              {/* Attachments */}
                              <AttachmentGallery
                                attachments={ef.test.attachments}
                                project={ef.test.project}
                                folderName={ef.test.folderName}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
                {paginatedSkipped.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No skipped tests found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 px-6 pb-6">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, enrichedSkipped.length)} of {enrichedSkipped.length} skipped tests
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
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
                        onClick={() => setCurrentPage(pageNum)}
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
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TodaysSkipped;
