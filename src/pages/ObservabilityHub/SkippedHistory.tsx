import React, { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  MinusCircle,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Calendar,
  FolderOpen,
  Tag,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { format } from "date-fns";
import { TestBehavior } from "@/types/behaviors";
import { GlowingCard } from "@/components/ReactBitsAnimations";
import { cn } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  passed: "#22c55e",
  failed: "#ef4444",
  broken: "#f97316",
  skipped: "#94a3b8",
};

interface SkippedHistoryTabProps {
  tests: TestBehavior[];
}

export function SkippedHistoryTab({ tests: filteredTests }: SkippedHistoryTabProps) {
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [showTopN, setShowTopN] = useState(15);

  // Skipped-only tests
  const skippedTests = useMemo(
    () => filteredTests.filter((t) => t.status === "skipped"),
    [filteredTests]
  );

  // Daily skip trend data
  const dailyTrend = useMemo(() => {
    if (!filteredTests.length) return [];

    // Get all unique dates from tests with timestamps
    const dateMap = new Map<string, { date: Date; skipped: number; total: number; skipRate: number }>();

    filteredTests.forEach((t) => {
      if (!t.time?.start) return;
      const d = new Date(t.time.start);
      if (isNaN(d.getTime())) return;
      const key = format(d, "yyyy-MM-dd");
      if (!dateMap.has(key)) {
        dateMap.set(key, { date: d, skipped: 0, total: 0, skipRate: 0 });
      }
      const entry = dateMap.get(key)!;
      entry.total++;
      if (t.status === "skipped") entry.skipped++;
    });

    return Array.from(dateMap.values())
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((entry) => ({
        ...entry,
        label: format(entry.date, "MMM d"),
        skipRate: entry.total > 0 ? Math.round((entry.skipped / entry.total) * 100) : 0,
      }));
  }, [filteredTests]);

  // Most frequently skipped tests
  const topSkippedTests = useMemo(() => {
    const groups = new Map<string, { name: string; suiteName: string; allRuns: typeof filteredTests; skippedRuns: typeof filteredTests }>();

    filteredTests.forEach((t) => {
      const key = t.fullName || t.name;
      if (!groups.has(key)) {
        groups.set(key, {
          name: t.name,
          suiteName: t.suiteName || t.packageName || "-",
          allRuns: [],
          skippedRuns: [],
        });
      }
      const g = groups.get(key)!;
      g.allRuns.push(t);
      if (t.status === "skipped") g.skippedRuns.push(t);
    });

    return Array.from(groups.values())
      .filter((g) => g.skippedRuns.length > 0)
      .map((g) => {
        const skipRate = g.allRuns.length > 0 ? Math.round((g.skippedRuns.length / g.allRuns.length) * 100) : 0;
        const sortedSkipped = [...g.skippedRuns].sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));
        const latestSkip = sortedSkipped[0];
        const mostRecentSkipDate = latestSkip?.time?.start ? new Date(latestSkip.time.start) : null;
        const skipReason = latestSkip?.statusDetails?.message || "No reason provided";

        // Build mini history for last 20 runs
        const history = [...g.allRuns]
          .sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0))
          .slice(0, 20)
          .map((r) => ({ status: r.status, label: r.time?.start ? format(new Date(r.time.start), "MMM d") : "-" }));

        // Annotations from latest skipped run
        const annotations = latestSkip?.annotations || [];

        return {
          key: latestSkip?.fullName || latestSkip?.name || g.name,
          name: g.name,
          suiteName: g.suiteName,
          totalRuns: g.allRuns.length,
          skippedCount: g.skippedRuns.length,
          skipRate,
          mostRecentSkipDate,
          skipReason,
          history,
          annotations,
        };
      })
      .sort((a, b) => b.skippedCount - a.skippedCount);
  }, [filteredTests]);

  // Suite breakdown
  const suiteBreakdown = useMemo(() => {
    const suiteMap = new Map<string, { suite: string; skipped: number; total: number }>();
    filteredTests.forEach((t) => {
      const suite = t.suiteName || t.packageName || "Unknown";
      if (!suiteMap.has(suite)) suiteMap.set(suite, { suite, skipped: 0, total: 0 });
      const s = suiteMap.get(suite)!;
      s.total++;
      if (t.status === "skipped") s.skipped++;
    });
    return Array.from(suiteMap.values())
      .filter((s) => s.skipped > 0)
      .sort((a, b) => b.skipped - a.skipped)
      .slice(0, 10);
  }, [filteredTests]);

  // Summary stats
  const summary = useMemo(() => {
    const totalSkipped = skippedTests.length;
    const uniqueTests = topSkippedTests.length;
    const uniqueSuites = new Set(skippedTests.map((t) => t.suiteName || t.packageName || "Unknown")).size;
    const withReasons = topSkippedTests.filter((t) => t.skipReason !== "No reason provided").length;
    const skipRate =
      filteredTests.length > 0
        ? ((totalSkipped / filteredTests.length) * 100).toFixed(1)
        : "0.0";
    return { totalSkipped, uniqueTests, uniqueSuites, withReasons, skipRate };
  }, [skippedTests, filteredTests, topSkippedTests]);

  // Trend direction helper
  const getTrend = (data: number[]) => {
    if (data.length < 2) return { direction: "stable" as const, pct: 0 };
    const half = Math.max(1, Math.floor(data.length / 2));
    const recent = data.slice(-half).reduce((a, b) => a + b, 0) / half;
    const prev = data.slice(0, half).reduce((a, b) => a + b, 0) / half;
    if (prev === 0) return { direction: "stable" as const, pct: 0 };
    const change = ((recent - prev) / prev) * 100;
    return {
      direction: Math.abs(change) < 1 ? ("stable" as const) : change > 0 ? ("up" as const) : ("down" as const),
      pct: Math.abs(change),
    };
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ["Test Name", "Suite", "Skipped Count", "Total Runs", "Skip Rate (%)", "Last Skipped", "Skip Reason"];
    const rows = topSkippedTests.map((t) => [
      `"${t.name}"`,
      `"${t.suiteName}"`,
      t.skippedCount,
      t.totalRuns,
      t.skipRate,
      t.mostRecentSkipDate ? format(t.mostRecentSkipDate, "yyyy-MM-dd") : "N/A",
      `"${t.skipReason.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `skipped-history-${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const skipRateTrend = getTrend(dailyTrend.map((d) => d.skipRate));
  const skipCountTrend = getTrend(dailyTrend.map((d) => d.skipped));

  return (
    <div className="space-y-6">

        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold bg-gradient-to-r from-slate-600 to-slate-800 dark:from-slate-300 dark:to-slate-100 bg-clip-text text-transparent">
              Skipped Test History
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Track skip trends, frequently skipped tests, and suite breakdown over time
            </p>
          </div>
          <Button
            onClick={handleExportCSV}
            variant="outline"
            className="gap-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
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
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.totalSkipped}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Skip events in selected range</p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="blue">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Skip Rate</CardTitle>
              <div className="p-2 bg-blue-500/20 rounded-xl">
                <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.skipRate}%</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">of {filteredTests.length} total test runs</p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Unique Tests</CardTitle>
              <div className="p-2 bg-purple-500/20 rounded-xl">
                <BarChart3 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.uniqueTests}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Distinct tests that were skipped</p>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="amber">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
              <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Affected Suites</CardTitle>
              <div className="p-2 bg-amber-500/20 rounded-xl">
                <FolderOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.uniqueSuites}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Suites with at least one skip</p>
            </CardContent>
          </GlowingCard>
        </div>

        {/* Trend Cards */}
        {dailyTrend.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Skip Rate Trend</CardTitle>
                {skipRateTrend.direction === "up" ? (
                  <TrendingUp className="h-4 w-4 text-red-500" />
                ) : skipRateTrend.direction === "down" ? (
                  <TrendingDown className="h-4 w-4 text-green-600" />
                ) : (
                  <Activity className="h-4 w-4 text-gray-500" />
                )}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {dailyTrend[dailyTrend.length - 1]?.skipRate ?? 0}%
                </div>
                <p className="text-xs text-muted-foreground">
                  {skipRateTrend.direction === "up" ? "↗" : skipRateTrend.direction === "down" ? "↘" : "→"}{" "}
                  {skipRateTrend.pct.toFixed(1)}% from previous period
                </p>
              </CardContent>
            </Card>

            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Skip Count Trend</CardTitle>
                {skipCountTrend.direction === "up" ? (
                  <TrendingUp className="h-4 w-4 text-red-500" />
                ) : skipCountTrend.direction === "down" ? (
                  <TrendingDown className="h-4 w-4 text-green-600" />
                ) : (
                  <Activity className="h-4 w-4 text-gray-500" />
                )}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {dailyTrend[dailyTrend.length - 1]?.skipped ?? 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  {skipCountTrend.direction === "up" ? "↗" : skipCountTrend.direction === "down" ? "↘" : "→"}{" "}
                  {skipCountTrend.pct.toFixed(1)}% from previous period
                </p>
              </CardContent>
            </Card>

            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">With Reasons</CardTitle>
                <Tag className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {summary.withReasons} / {summary.uniqueTests}
                </div>
                <p className="text-xs text-muted-foreground">
                  Tests with documented skip reason
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Daily Skip Trend Chart */}
        {dailyTrend.length > 0 && (
          <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-500" />
                Daily Skip Trend
              </CardTitle>
              <CardDescription>Number of skipped tests per day over the selected range</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={dailyTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="skipGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RechartsTooltip
                    contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: "8px", fontSize: 12 }}
                    formatter={(val: number, name: string) => [val, name === "skipped" ? "Skipped" : name]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="skipped"
                    stroke="#94a3b8"
                    strokeWidth={2}
                    fill="url(#skipGrad)"
                    name="Skipped"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Skip Rate vs Total Chart */}
        {dailyTrend.length > 0 && (
          <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-500" />
                Skip Rate Over Time (%)
              </CardTitle>
              <CardDescription>Percentage of tests skipped each day</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={dailyTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} />
                  <RechartsTooltip
                    contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: "8px", fontSize: 12 }}
                    formatter={(val: number) => [`${val}%`, "Skip Rate"]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="skipRate"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    name="Skip Rate"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Two-column: Suite Breakdown + Top Suites */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Suite Breakdown Bar Chart */}
          {suiteBreakdown.length > 0 && (
            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-amber-500" />
                  Skips by Suite
                </CardTitle>
                <CardDescription>Top 10 suites with most skipped tests</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={suiteBreakdown} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-slate-200 dark:stroke-slate-700" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="suite"
                      tick={{ fontSize: 10 }}
                      width={100}
                      tickFormatter={(v: string) => v.length > 14 ? v.substring(0, 14) + "…" : v}
                    />
                    <RechartsTooltip
                      contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: "8px", fontSize: 12 }}
                      formatter={(val: number) => [val, "Skipped"]}
                    />
                    <Bar dataKey="skipped" fill="#94a3b8" radius={[0, 4, 4, 0]} name="Skipped" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Top Skipped by Count - mini list */}
          {topSkippedTests.length > 0 && (
            <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MinusCircle className="h-4 w-4 text-slate-500" />
                  Most Frequently Skipped
                </CardTitle>
                <CardDescription>Tests skipped the most times</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {topSkippedTests.slice(0, 8).map((t) => (
                    <div key={t.key} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-slate-700 dark:text-slate-300 flex-1" title={t.name}>{t.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="secondary" className="bg-slate-500/20 text-slate-700 dark:text-slate-300 text-xs">
                          {t.skippedCount}×
                        </Badge>
                        <span className="text-xs text-muted-foreground w-10 text-right">{t.skipRate}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Full Skipped Tests Table */}
        {topSkippedTests.length > 0 && (
          <Card className="backdrop-blur-xl bg-white/30 dark:bg-black/30 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-slate-500" />
                All Skipped Tests — Historical View
              </CardTitle>
              <CardDescription>
                Every test that has been skipped, sorted by frequency ({topSkippedTests.length} unique tests)
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-white/20 dark:border-white/5 hover:bg-transparent">
                      <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Test</TableHead>
                      <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Skip Reason</TableHead>
                      <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">History</TableHead>
                      <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Skipped</TableHead>
                      <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300">Skip Rate</TableHead>
                      <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Last Skipped</TableHead>
                      <TableHead className="w-[50px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topSkippedTests.slice(0, showTopN).map((t) => {
                      const isExpanded = expandedTest === t.key;
                      return (
                        <React.Fragment key={t.key}>
                          <TableRow
                            className={cn(
                              "border-b border-white/10 dark:border-white/5 hover:bg-white/5 dark:hover:bg-white/5 transition-colors cursor-pointer",
                              isExpanded && "bg-white/10 dark:bg-white/10"
                            )}
                            onClick={() => setExpandedTest(isExpanded ? null : t.key)}
                          >
                            <TableCell className="font-medium">
                              <div className="space-y-0.5">
                                <div className="text-sm text-slate-800 dark:text-slate-200">{t.name}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">{t.suiteName}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger>
                                    <span className="text-xs text-muted-foreground truncate max-w-[200px] inline-block">
                                      {t.skipReason.length > 60 ? t.skipReason.substring(0, 60) + "…" : t.skipReason}
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-[400px]">
                                    <p className="text-xs whitespace-pre-wrap">{t.skipReason}</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                {t.history.slice(-10).map((h, idx) => (
                                  <div
                                    key={idx}
                                    className="w-3 h-5 rounded-sm"
                                    style={{ backgroundColor: STATUS_COLORS[h.status] ?? "#d1d5db" }}
                                    title={`${h.label}: ${h.status}`}
                                  />
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="secondary" className="bg-slate-500/20 text-slate-700 dark:text-slate-300">
                                {t.skippedCount} / {t.totalRuns}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <span
                                className={cn(
                                  "text-sm font-semibold",
                                  t.skipRate >= 80 ? "text-red-500" : t.skipRate >= 40 ? "text-amber-500" : "text-slate-500"
                                )}
                              >
                                {t.skipRate}%
                              </span>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {t.mostRecentSkipDate ? format(t.mostRecentSkipDate, "MMM d, yyyy") : "—"}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedTest(isExpanded ? null : t.key);
                                }}
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </Button>
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                            <TableRow className="border-b border-white/10 dark:border-white/5 bg-white/5 dark:bg-white/5">
                              <TableCell colSpan={7} className="p-6">
                                <div className="space-y-4">
                                  {/* Skip Reason */}
                                  <div>
                                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                      Skip Reason
                                    </h4>
                                    <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono text-xs whitespace-pre-wrap">
                                      {t.skipReason}
                                    </div>
                                  </div>

                                  {/* Annotations */}
                                  {t.annotations.length > 0 && (
                                    <div>
                                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                        Annotations
                                      </h4>
                                      <div className="flex flex-wrap gap-2">
                                        {t.annotations.map((ann, idx) => (
                                          <TooltipProvider key={idx}>
                                            <Tooltip>
                                              <TooltipTrigger>
                                                <Badge
                                                  variant="outline"
                                                  className={cn(
                                                    "text-[10px] cursor-help",
                                                    ann.type === "skip" && "bg-slate-500/10 text-slate-600 border-slate-500/20",
                                                    ann.type === "fixme" && "bg-amber-500/10 text-amber-600 border-amber-500/20",
                                                    ann.type === "slow" && "bg-blue-500/10 text-blue-600 border-blue-500/20",
                                                    ann.type === "fail" && "bg-red-500/10 text-red-600 border-red-500/20",
                                                    !["skip", "fixme", "slow", "fail"].includes(ann.type) &&
                                                      "bg-purple-500/10 text-purple-600 border-purple-500/20"
                                                  )}
                                                >
                                                  {ann.type}
                                                </Badge>
                                              </TooltipTrigger>
                                              <TooltipContent className="max-w-[300px]">
                                                <p className="text-xs font-semibold">{ann.type}</p>
                                                {ann.description && <p className="text-xs mt-1">{ann.description}</p>}
                                              </TooltipContent>
                                            </Tooltip>
                                          </TooltipProvider>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Run history mini chart */}
                                  <div>
                                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                      Run History (last {t.history.length} runs)
                                    </h4>
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {t.history.map((h, idx) => (
                                        <div
                                          key={idx}
                                          className="w-4 h-6 rounded-sm"
                                          style={{ backgroundColor: STATUS_COLORS[h.status] ?? "#d1d5db" }}
                                          title={`${h.label}: ${h.status}`}
                                        />
                                      ))}
                                    </div>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                      {Object.entries(STATUS_COLORS).map(([status, color]) => (
                                        <span key={status} className="flex items-center gap-1">
                                          <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: color }} />
                                          {status}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {topSkippedTests.length > showTopN && (
                <div className="flex justify-center p-4 border-t border-white/10 dark:border-white/5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowTopN((n) => n + 15)}
                    className="gap-2"
                  >
                    <ChevronDown className="h-4 w-4" />
                    Load more ({topSkippedTests.length - showTopN} remaining)
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {topSkippedTests.length === 0 && (
          <div className="text-center p-12 text-gray-500">
            <div className="inline-flex p-4 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
              <MinusCircle className="h-8 w-8 text-slate-400 dark:text-slate-500" />
            </div>
            <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200">No Skipped Tests Found</h3>
            <p className="text-sm mt-2 text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              No skipped tests in the selected date range. Try expanding the range to see historical data.
            </p>
          </div>
        )}

    </div>
  );
}
