import React, { useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Clock,
  Repeat,
  Sparkles,
  Ban,
  CheckCircle2,
  XCircle,
  AlertCircle,
  TrendingDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  Loader2,
  Image as ImageIcon,
  Video,
  Archive,
  ExternalLink,
} from "lucide-react";
import { isSameDay, format, formatDistanceToNow } from 'date-fns';
import { AttachmentGallery } from './AttachmentGallery';
import { BarChart, Bar, ResponsiveContainer, Cell, Tooltip as RechartsTooltip } from 'recharts';
import { pdf } from '@react-pdf/renderer';
import { useToast } from "@/hooks/use-toast";
import { extractPromptData, buildFullPrompt, buildAnalysisPrompt, type PromptData } from '@/utils/promptGenerator';
import { getPlaywrightReportUrl, openReportUrl } from '@/utils/reportLinks';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

import { TestBehavior } from '@/types/behaviors';
import { getErrorSignature } from '@/services/analysis/patternAnalysis';
import { useData } from '@/context/DataContext';
import { cn } from '@/lib/utils';
import { GlowingCard } from '@/components/ReactBitsAnimations';
import { AIAnalyzeButton } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AITestDiagnosis, type AITodaysFailuresBulkAnalysis } from '@/services/ai/observabilityAIService';
import TodaysFailuresPDF, { PDFFailureItem } from './TodaysFailuresPDF';

interface TodaysFailuresProps {
  tests: TestBehavior[];
}

type StreakStatus = 'new' | 'recurring' | 'regression';

interface EnrichedFailure {
  test: TestBehavior;
  totalRuns: number;
  totalFailures: number;
  failureRate: number;
  isRecurring: boolean;
  lastFailedDate: Date | null;
  consecutiveFailures: number;
  streakStatus: StreakStatus;
  matchingSignatureCount: number;
  history: Array<{ runId: string; status: string; date: Date; errorSignature?: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  passed: '#22c55e',
  failed: '#ef4444',
  broken: '#f97316',
  skipped: '#94a3b8',
};

export const TodaysFailures: React.FC<TodaysFailuresProps> = ({ tests }) => {
  const { projectFilter, testData } = useData();
  const { toast } = useToast();
  const { configured: copilotReady } = useCopilotStatus();
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState<Record<string, boolean>>({});
  const [aiDiagnoses, setAiDiagnoses] = useState<Record<string, AITestDiagnosis>>({});
  const [diagnosisDialogKey, setDiagnosisDialogKey] = useState<string | null>(null);
  const [bulkAnalysis, setBulkAnalysis] = useState<AITodaysFailuresBulkAnalysis | null>(null);
  const [bulkAnalysisOpen, setBulkAnalysisOpen] = useState(false);
  const [isBulkAnalyzing, setIsBulkAnalyzing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const itemsPerPage = 10;
  const today = useMemo(() => new Date(), []);

  // Build history map: group all tests by stable identity (fullName or name)
  const historyMap = useMemo(() => {
    const map = new Map<string, TestBehavior[]>();
    tests.forEach(test => {
      const key = test.fullName || test.name;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(test);
    });
    // Sort each history by time descending
    map.forEach(list => {
      list.sort((a, b) => (b.time?.start || 0) - (a.time?.start || 0));
    });
    return map;
  }, [tests]);

  // Get today's failed/broken tests
  const todaysFailures = useMemo(() => {
    return tests.filter(test => {
      if (test.status !== 'failed' && test.status !== 'broken') return false;
      if (!test.time?.start) return false;
      const testDate = new Date(test.time.start);
      return isSameDay(testDate, today);
    });
  }, [tests, today]);

  // Deduplicate today's failures by fullName (keep latest)
  const dedupedTodaysFailures = useMemo(() => {
    const map = new Map<string, TestBehavior>();
    todaysFailures.forEach(test => {
      const key = test.fullName || test.name;
      const existing = map.get(key);
      if (!existing || (test.time?.start || 0) > (existing.time?.start || 0)) {
        map.set(key, test);
      }
    });
    return Array.from(map.values());
  }, [todaysFailures]);

  // Enrich each today's failure with historical context and insights
  const enrichedFailures = useMemo((): EnrichedFailure[] => {
    return dedupedTodaysFailures.map(test => {
      const key = test.fullName || test.name;
      const allRuns = historyMap.get(key) || [test];

      // Build history entries
      const history = allRuns.map(t => ({
        runId: t.runId || 'unknown',
        status: t.status,
        date: new Date(t.time?.start || 0),
        errorSignature: t.statusDetails?.message ? getErrorSignature(t.statusDetails.message) : undefined,
      }));

      const totalRuns = allRuns.length;
      const totalFailures = allRuns.filter(t => t.status === 'failed' || t.status === 'broken').length;
      const failureRate = totalRuns > 0 ? Math.round((totalFailures / totalRuns) * 100) : 0;

      // Check for matching error signatures in previous runs
      const currentSignature = test.statusDetails?.message
        ? getErrorSignature(test.statusDetails.message)
        : null;

      const previousRuns = allRuns.filter(t =>
        t !== test && t.time?.start && !isSameDay(new Date(t.time.start), today)
      );

      let matchingSignatureCount = 0;
      let lastFailedDate: Date | null = null;

      if (currentSignature) {
        previousRuns.forEach(t => {
          if (
            (t.status === 'failed' || t.status === 'broken') &&
            t.statusDetails?.message &&
            getErrorSignature(t.statusDetails.message) === currentSignature
          ) {
            matchingSignatureCount++;
            const d = new Date(t.time?.start || 0);
            if (!lastFailedDate || d > lastFailedDate) {
              lastFailedDate = d;
            }
          }
        });
      }

      // If no matching signature but has some previous failures, find last failed date
      if (!lastFailedDate) {
        previousRuns
          .filter(t => t.status === 'failed' || t.status === 'broken')
          .forEach(t => {
            const d = new Date(t.time?.start || 0);
            if (!lastFailedDate || d > lastFailedDate) {
              lastFailedDate = d;
            }
          });
      }

      // Consecutive failures: count from most recent backwards
      let consecutiveFailures = 0;
      for (const run of history) {
        if (run.status === 'failed' || run.status === 'broken') {
          consecutiveFailures++;
        } else {
          break;
        }
      }

      // Determine streak status
      let streakStatus: StreakStatus = 'new';
      const previousFailedRuns = previousRuns.filter(
        t => t.status === 'failed' || t.status === 'broken'
      );

      if (previousFailedRuns.length === 0) {
        // No previous failures — check if there were passing runs before
        const hadPreviousPassingRuns = previousRuns.some(t => t.status === 'passed');
        streakStatus = hadPreviousPassingRuns ? 'regression' : 'new';
      } else if (matchingSignatureCount > 0) {
        streakStatus = 'recurring';
      } else {
        // Different error but test has failed before
        streakStatus = 'recurring';
      }

      return {
        test,
        totalRuns,
        totalFailures,
        failureRate,
        isRecurring: matchingSignatureCount > 0,
        lastFailedDate,
        consecutiveFailures,
        streakStatus,
        matchingSignatureCount,
        history: history.slice(0, 20), // Last 20 runs for timeline
      };
    }).sort((a, b) => {
      // Sort: recurring first, then by failure rate desc
      if (a.isRecurring !== b.isRecurring) return a.isRecurring ? -1 : 1;
      return b.failureRate - a.failureRate;
    });
  }, [dedupedTodaysFailures, historyMap, today]);

  // Summary stats
  const summary = useMemo(() => {
    const recurring = enrichedFailures.filter(f => f.streakStatus === 'recurring').length;
    const newIssues = enrichedFailures.filter(f => f.streakStatus === 'new').length;
    const regressions = enrichedFailures.filter(f => f.streakStatus === 'regression').length;
    const failedCount = enrichedFailures.filter(f => f.test.status === 'failed').length;
    const brokenCount = enrichedFailures.filter(f => f.test.status === 'broken').length;

    const todaysTests = tests.filter(t => {
      if (!t.time?.start) return false;
      return isSameDay(new Date(t.time.start), today);
    });
    const failureRate = todaysTests.length > 0
      ? ((enrichedFailures.length / todaysTests.length) * 100).toFixed(1)
      : '0.0';

    return { recurring, newIssues, regressions, failedCount, brokenCount, total: enrichedFailures.length, failureRate, todaysTotal: todaysTests.length };
  }, [enrichedFailures, tests, today]);

  // Pagination
  const totalPages = Math.ceil(enrichedFailures.length / itemsPerPage);
  const paginatedFailures = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return enrichedFailures.slice(start, start + itemsPerPage);
  }, [enrichedFailures, currentPage]);

  const generateInsight = useCallback((f: EnrichedFailure): string => {
    const parts: string[] = [];

    if (f.totalRuns <= 1) {
      parts.push(`This is the first recorded run of this test, and it failed.`);
    } else {
      parts.push(`This test has failed ${f.totalFailures} out of ${f.totalRuns} total runs (${f.failureRate}% failure rate).`);
    }

    if (f.consecutiveFailures > 1) {
      parts.push(`It has failed ${f.consecutiveFailures} consecutive times.`);
    }

    if (f.matchingSignatureCount > 0) {
      parts.push(`The same error pattern was seen ${f.matchingSignatureCount} time${f.matchingSignatureCount > 1 ? 's' : ''} before${f.lastFailedDate ? `, most recently on ${format(f.lastFailedDate, 'MMM d, yyyy')}` : ''}.`);
    } else if (f.lastFailedDate) {
      parts.push(`A different error caused failure previously, last on ${format(f.lastFailedDate, 'MMM d, yyyy')}.`);
    }

    if (f.streakStatus === 'regression') {
      parts.push('This appears to be a regression — the test was passing in recent runs.');
    } else if (f.streakStatus === 'new') {
      parts.push('This is a new failure with no prior history.');
    }

    return parts.join(' ');
  }, []);

  // PDF Export
  const handleExportPDF = useCallback(async () => {
    setIsExporting(true);
    try {
      const dateStr = format(today, 'MMMM d, yyyy');
      const pdfFailures: PDFFailureItem[] = enrichedFailures.map(f => ({
        name: f.test.name,
        suite: f.test.suiteName || 'N/A',
        packageName: f.test.packageName || 'N/A',
        status: f.test.status,
        errorMessage: f.test.statusDetails?.message || 'No error message',
        recurrenceLabel: f.streakStatus === 'recurring'
          ? `Recurring (${f.matchingSignatureCount}x)`
          : f.streakStatus === 'regression'
            ? 'Regression'
            : 'New',
        totalRuns: f.totalRuns,
        totalFailures: f.totalFailures,
        failureRate: f.failureRate,
        insight: generateInsight(f),
        lastFailedDate: f.lastFailedDate ? format(f.lastFailedDate, 'MMM d, yyyy') : null,
      }));

      const blob = await pdf(
        <TodaysFailuresPDF
          date={dateStr}
          projectFilter={projectFilter}
          totalFailures={summary.total}
          recurringCount={summary.recurring}
          newCount={summary.newIssues}
          overallFailureRate={summary.failureRate}
          failures={pdfFailures}
        />
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `failure-report-${format(today, 'yyyy-MM-dd')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setIsExporting(false);
    }
  }, [enrichedFailures, today, projectFilter, summary, generateInsight]);

  // CSV Export
  const handleExportCSV = useCallback(() => {
    const headers = [
      'Test Name',
      'Suite',
      'Package',
      'Status',
      'Recurrence',
      'Total Runs',
      'Total Failures',
      'Failure Rate (%)',
      'Consecutive Failures',
      'Last Failed Date',
      'Error Message',
      'Insight',
    ];

    const escapeCSV = (value: string) => {
      if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };

    const rows = enrichedFailures.map(f => [
      escapeCSV(f.test.name),
      escapeCSV(f.test.suiteName || 'N/A'),
      escapeCSV(f.test.packageName || 'N/A'),
      f.test.status,
      f.streakStatus === 'recurring'
        ? `Recurring (${f.matchingSignatureCount}x)`
        : f.streakStatus === 'regression'
          ? 'Regression'
          : 'New',
      String(f.totalRuns),
      String(f.totalFailures),
      String(f.failureRate),
      String(f.consecutiveFailures),
      f.lastFailedDate ? format(f.lastFailedDate, 'yyyy-MM-dd') : 'N/A',
      escapeCSV((f.test.statusDetails?.message || 'No error message').replace(/\n/g, ' ')),
      escapeCSV(generateInsight(f)),
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `failure-report-${format(today, 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [enrichedFailures, today, generateInsight]);

  const handleBulkAnalyze = useCallback(async () => {
    if (isBulkAnalyzing) return;
    setIsBulkAnalyzing(true);
    try {
      const ai = getObservabilityAI();
      const condensedFailures = enrichedFailures.map(f => ({
        name: f.test.name,
        suite: f.test.suiteName,
        status: f.test.status,
        errorMessage: f.test.statusDetails?.message,
        trace: f.test.statusDetails?.trace,
        failureRate: f.failureRate,
        consecutiveFailures: f.consecutiveFailures,
        streakStatus: f.streakStatus,
      }));
      const result = await ai.analyzeTodaysFailures(condensedFailures);
      setBulkAnalysis(result);
      setBulkAnalysisOpen(true);
    } catch (err) {
      console.error('Bulk analysis failed:', err);
    } finally {
      setIsBulkAnalyzing(false);
    }
  }, [enrichedFailures, isBulkAnalyzing]);

  const getStreakBadge = (status: StreakStatus, matchCount: number) => {
    switch (status) {
      case 'recurring':
        return (
          <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800 gap-1">
            <Repeat className="h-3 w-3" />
            Recurring ({matchCount}x)
          </Badge>
        );
      case 'regression':
        return (
          <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800 gap-1">
            <TrendingDown className="h-3 w-3" />
            Regression
          </Badge>
        );
      case 'new':
        return (
          <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800 gap-1">
            <Sparkles className="h-3 w-3" />
            New
          </Badge>
        );
    }
  };

  const copyToClipboard = async (text: string) => {
    // Attempt modern API first
    const isSecure = window.isSecureContext && navigator.clipboard;
    if (isSecure) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        console.warn('Modern Clipboard API failed, falling back...', err);
      }
    }

    // Fallback: document.execCommand('copy') in a hidden textarea
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      // Ensure the textarea is off-screen but visible to the browser to allow copying
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "0";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      return successful;
    } catch (err) {
      console.error('Fallback copy-to-clipboard failed:', err);
      return false;
    }
  };

  const getPromptData = useCallback(async (test: TestBehavior): Promise<PromptData | null> => {
    try {
      const baseUrl = process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:3000';

      const buildUrl = (path: string): string => {
        const parts = path.split('test-results');
        const tail = parts.length > 1
          ? parts.pop()?.replace(/^[/\\]+/, '')
          : path.split(/[/\\]/).pop();

        if (path.includes('AutomationReports')) {
          const arParts = path.split('AutomationReports');
          return `${baseUrl}/AutomationReports${arParts.pop()?.replace(/\\/g, '/')}`;
        }

        if (test.project && test.folderName && tail) {
          return `${baseUrl}/AutomationReports/${test.project}/${test.folderName}/test-results/${tail.replace(/\\/g, '/')}`;
        }
        return `${baseUrl}/AutomationReports/test-results/${tail?.replace(/\\/g, '/')}`;
      };

      const fetchContent = async (path: string): Promise<string | null> => {
        try {
          const url = buildUrl(path);
          const resp = await fetch(url);
          if (!resp.ok) return null;
          return await resp.text();
        } catch (e) {
          console.error('Failed to fetch attachment content', e);
          return null;
        }
      };

      return await extractPromptData(test, testData?.metadata, fetchContent);
    } catch (err) {
      console.error('Failed to extract prompt data:', err);
      return null;
    }
  }, [testData?.metadata]);

  const handleCopyPrompt = async (ef: EnrichedFailure) => {
    const testKey = ef.test.fullName || ef.test.name;
    setIsGeneratingPrompt(prev => ({ ...prev, [testKey]: true }));

    try {
      const promptData = await getPromptData(ef.test);

      if (promptData) {
        const fullPrompt = buildFullPrompt(promptData);
        const success = await copyToClipboard(fullPrompt);
        if (success) {
          toast({
            title: "Prompt Copied!",
            description: "AI debugging prompt has been copied to your clipboard.",
          });
        } else {
          throw new Error("Clipboard copy failed");
        }
      } else {
        toast({
          title: "No Prompt Data",
          description: "Could not find error-context or other details to generate a prompt.",
          variant: "destructive"
        });
      }
    } catch (err) {
      console.error('Failed to generate prompt:', err);
      toast({
        title: "Error",
        description: "Failed to generate prompt. See console for details.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingPrompt(prev => ({ ...prev, [testKey]: false }));
    }
  };

  // Empty state
  if (enrichedFailures.length === 0) {
    return (
      <div className="text-center p-12 text-gray-500">
        <div className="inline-flex p-4 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
          <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200">No Failures Today!</h3>
        <p className="text-sm mt-2 text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          All tests executed today are passing. If no tests have run yet today, results will appear here once available.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Export */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
            Today&apos;s Failures — {format(today, 'MMMM d, yyyy')}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Failed tests from today&apos;s runs with historical context and recurrence analysis
          </p>
        </div>
        <div className="flex items-center gap-2">
          {copilotReady && (
            <Button
              onClick={handleBulkAnalyze}
              disabled={isBulkAnalyzing}
              variant="outline"
              className="gap-2 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 hover:border-purple-400/50"
            >
              {isBulkAnalyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isBulkAnalyzing ? 'Analyzing…' : 'Analyze Today\'s Failures'}
            </Button>
          )}
          {bulkAnalysis && !isBulkAnalyzing && (
            <Button
              onClick={() => setBulkAnalysisOpen(true)}
              variant="outline"
              size="sm"
              className="gap-1.5 border-purple-500/30 text-purple-600 dark:text-purple-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              View Analysis
            </Button>
          )}
          <Button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="gap-2 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white shadow-lg"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            Export PDF
          </Button>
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
        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="red">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Today&apos;s Failures</CardTitle>
            <div className="p-2 bg-red-500/20 rounded-xl">
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.total}</div>
            <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-2">
              <span className="flex items-center gap-1 bg-red-500/10 text-red-600 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                {summary.failedCount} failed
              </span>
              <span className="flex items-center gap-1 bg-orange-500/10 text-orange-600 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                {summary.brokenCount} broken
              </span>
            </p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Recurring Issues</CardTitle>
            <div className="p-2 bg-orange-500/20 rounded-xl">
              <Repeat className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.recurring}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Same error seen in previous runs</p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="blue">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">New Issues</CardTitle>
            <div className="p-2 bg-blue-500/20 rounded-xl">
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.newIssues}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">First-time failures</p>
          </CardContent>
        </GlowingCard>

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-white/10 dark:border-white/5">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-300">Regressions</CardTitle>
            <div className="p-2 bg-purple-500/20 rounded-xl">
              <TrendingDown className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="text-4xl font-bold text-slate-800 dark:text-slate-100">{summary.regressions}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Was passing, now failing</p>
          </CardContent>
        </GlowingCard>
      </div>

      {/* Failed Tests List - Table Format */}
      <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <CardTitle className="text-gray-900 dark:text-white">Failed Tests</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                Page {currentPage} of {totalPages} - {enrichedFailures.length} failures detected
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-white/20 dark:border-gray-700/30">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead>Test Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Recurrence</TableHead>
                  <TableHead>Failure Rate</TableHead>
                  <TableHead>History</TableHead>
                  <TableHead>Suite</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedFailures.map((ef) => {
                  const testKey = ef.test.fullName || ef.test.name;
                  const isExpanded = expandedTest === testKey;

                  return (
                    <React.Fragment key={testKey}>
                      <TableRow 
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border-b-2 border-slate-200 dark:border-slate-800"
                        onClick={() => setExpandedTest(isExpanded ? null : testKey)}
                      >
                        <TableCell>
                          {isExpanded ? <ChevronUp className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400 transition-transform duration-300" />}
                        </TableCell>
                        <TableCell className="font-medium">
                          <div>
                            <div className="font-semibold">{ef.test.name}</div>
                            {ef.test.packageName && (
                              <div className="text-xs text-muted-foreground truncate max-w-[300px]">
                                {ef.test.packageName}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "text-xs font-medium",
                              ef.test.status === 'failed'
                                ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                : "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
                            )}
                            variant="secondary"
                          >
                            <div className="flex items-center gap-1">
                              <XCircle className="h-4 w-4" />
                              {ef.test.status}
                            </div>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {ef.consecutiveFailures > 1 && (
                              <Badge variant="outline" className="text-xs border-slate-200 dark:border-slate-700">
                                <Ban className="h-3 w-3 mr-1" />
                                {ef.consecutiveFailures}x
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                            {ef.failureRate}%
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {ef.totalFailures}/{ef.totalRuns} runs
                          </div>
                        </TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex items-center gap-0.5">
                                  {ef.history.slice(0, 10).map((h, i) => (
                                    <div
                                      key={i}
                                      className={cn(
                                        "w-2 h-5 rounded-sm transition-all",
                                        h.status === 'passed' ? 'bg-green-400' :
                                          h.status === 'failed' ? 'bg-red-400' :
                                            h.status === 'broken' ? 'bg-orange-400' : 'bg-slate-300'
                                      )}
                                    />
                                  ))}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">Last {Math.min(ef.history.length, 10)} runs</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
                            {ef.test.suiteName 
                              ? ef.test.suiteName.split('/').pop() || ef.test.suiteName
                              : "-"}
                          </span>
                        </TableCell>
                      </TableRow>

                      {/* Expanded Detail */}
                      {isExpanded && (
                        <TableRow key={`${testKey}-expanded`} className="bg-slate-50/50 dark:bg-slate-900/50">
                          <TableCell colSpan={7} className="p-0">
                            <div className="p-4 space-y-5 animate-in slide-in-from-top-2">
                              {/* Insight Banner */}
                              <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30">
                                <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                <p className="text-sm text-blue-800 dark:text-blue-300 leading-relaxed">
                                  {generateInsight(ef)}
                                </p>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Error Details */}
                                <div>
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    Error Details
                                  </h4>
                                  <ScrollArea className="h-[200px] w-full rounded-md border bg-slate-950 p-4">
                                    <pre className="text-xs font-mono whitespace-pre-wrap break-all">
                                      {ef.test.statusDetails?.trace
                                        ? (() => {
                                            const lines = ef.test.statusDetails.trace.split(/\r?\n/);
                                            return lines.map((line, i) => (
                                              <span
                                                key={i}
                                                className={line.trim().startsWith('at ') ? 'text-slate-400' : 'text-red-400'}
                                              >
                                                {line}{'\n'}
                                              </span>
                                            ));
                                          })()
                                        : <span className="text-red-400">{ef.test.statusDetails?.message || 'No error message available'}</span>
                                      }
                                    </pre>
                                  </ScrollArea>
                                    <div className="mt-2 flex gap-2">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const url = getPlaywrightReportUrl(ef.test);
                                          if (url) {
                                            openReportUrl(url);
                                          } else {
                                            toast({ title: "Report Not Found", description: "No report URL could be generated for this test.", variant: "destructive" });
                                          }
                                        }}
                                      >
                                        <ExternalLink className="h-3 w-3 mr-2 text-slate-500" />
                                        View Report
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const text = [
                                            ef.test.statusDetails?.message,
                                            ef.test.statusDetails?.trace,
                                          ].filter(Boolean).join('\n\n');
                                          copyToClipboard(text).then(success => {
                                            if (success) {
                                              toast({
                                                title: "Error Copied!",
                                                description: "Test error and trace copied to clipboard.",
                                              });
                                            }
                                          });
                                        }}
                                      >
                                        <Copy className="h-3 w-3 mr-2" />
                                        Copy Error
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-xs"
                                        disabled={isGeneratingPrompt[testKey]}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleCopyPrompt(ef);
                                        }}
                                      >
                                        {isGeneratingPrompt[testKey] ? (
                                          <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                                        ) : (
                                          <Sparkles className="h-3 w-3 mr-2" />
                                        )}
                                        Copy Prompt
                                      </Button>
                                      {copilotReady && !aiDiagnoses[testKey] && (
                                        <AIAnalyzeButton
                                          label="AI Fix Suggestion"
                                          disabled={!copilotReady}
                                          onAnalyze={async () => {
                                            const promptData = await getPromptData(ef.test);
                                            const usePremium = import.meta.env.VITE_USE_PREMIUM_MODELS === 'true';
                                            const currentModel = import.meta.env.VITE_COPILOT_MODEL || 'gpt-4o';
                                            const isPremiumModel = usePremium && !currentModel.includes('gpt-4o') && !currentModel.includes('4.1o');
                                            const prompt = promptData ? (isPremiumModel ? buildFullPrompt(promptData) : buildAnalysisPrompt(promptData)) : undefined;
                                            const ai = getObservabilityAI();
                                            const result = await ai.diagnoseTestFailure(ef.test, prompt);
                                            setAiDiagnoses(prev => ({ ...prev, [testKey]: result }));
                                            setDiagnosisDialogKey(testKey);
                                          }}
                                        />
                                      )}
                                      {copilotReady && aiDiagnoses[testKey] && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDiagnosisDialogKey(testKey);
                                          }}
                                        >
                                          <Sparkles className="h-3 w-3" />
                                          View AI Diagnosis
                                        </Button>
                                      )}
                                    </div>

                                    {/* Attachments UI */}
                                    <AttachmentGallery
                                      attachments={ef.test.attachments}
                                      project={ef.test.project}
                                      folderName={ef.test.folderName}
                                    />
                                  </div>

                                  {/* History Timeline */}
                                <div>
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                                    <Clock className="h-3.5 w-3.5" />
                                    Run History (Last {Math.min(ef.history.length, 20)} Runs)
                                  </h4>
                                  <div className="h-[160px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <BarChart data={ef.history.slice(0, 20).map((h, i) => ({
                                        run: i + 1,
                                        value: 1,
                                        status: h.status,
                                        date: format(h.date, 'MMM d, yyyy'),
                                        runId: h.runId,
                                      }))}>
                                        <RechartsTooltip
                                          cursor={false}
                                          content={({ active, payload }) => {
                                            if (active && payload?.[0]) {
                                              const d = payload[0].payload;
                                              return (
                                                <div className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg shadow-lg border text-xs">
                                                  <p className="font-medium capitalize">{d.status}</p>
                                                  <p className="text-slate-500">{d.date}</p>
                                                </div>
                                              );
                                            }
                                            return null;
                                          }}
                                        />
                                        <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                                          {ef.history.slice(0, 20).map((h, i) => (
                                            <Cell
                                              key={i}
                                              fill={STATUS_COLORS[h.status] || STATUS_COLORS.skipped}
                                            />
                                          ))}
                                        </Bar>
                                      </BarChart>
                                    </ResponsiveContainer>
                                  </div>

                                  {/* History Stats */}
                                  <div className="grid grid-cols-3 gap-3 mt-4">
                                    <div className="text-center p-2 rounded-lg bg-white dark:bg-black/20 border border-slate-200 dark:border-slate-800">
                                      <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{ef.totalRuns}</div>
                                      <div className="text-[10px] text-slate-500 uppercase tracking-wider">Total Runs</div>
                                    </div>
                                    <div className="text-center p-2 rounded-lg bg-white dark:bg-black/20 border border-slate-200 dark:border-slate-800">
                                      <div className="text-lg font-bold text-red-600 dark:text-red-400">{ef.totalFailures}</div>
                                      <div className="text-[10px] text-slate-500 uppercase tracking-wider">Failures</div>
                                    </div>
                                    <div className="text-center p-2 rounded-lg bg-white dark:bg-black/20 border border-slate-200 dark:border-slate-800">
                                      <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{ef.failureRate}%</div>
                                      <div className="text-[10px] text-slate-500 uppercase tracking-wider">Fail Rate</div>
                                    </div>
                                  </div>

                                  {/* Last failed info */}
                                  {ef.lastFailedDate && (
                                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                      <Calendar className="h-3.5 w-3.5" />
                                      <span>
                                        Last seen: {format(ef.lastFailedDate, 'MMM d, yyyy')} ({formatDistanceToNow(ef.lastFailedDate, { addSuffix: true })})
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
                {paginatedFailures.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No failures found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, enrichedFailures.length)} of {enrichedFailures.length} failures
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

      {/* ─── Per-Test AI Diagnosis Dialog ─────────────────────── */}
      {diagnosisDialogKey && aiDiagnoses[diagnosisDialogKey] && (() => {
        const diag = aiDiagnoses[diagnosisDialogKey];
        return (
          <Dialog open={true} onOpenChange={(open) => { if (!open) setDiagnosisDialogKey(null); }}>
            <DialogContent className="max-w-5xl w-[95vw] h-[82vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
              <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <div className="flex items-center gap-3 pr-8">
                  <div className="p-2 bg-purple-500/10 rounded-lg">
                    <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      AI Diagnosis — {diag.errorCategory}
                    </DialogTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono break-all">
                      {diagnosisDialogKey}
                    </p>
                  </div>
                  <Badge className="ml-auto shrink-0 bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30">
                    High Confidence
                  </Badge>
                </div>
              </DialogHeader>

              {/* Two-column body */}
              <div className="flex flex-1 min-h-0 divide-x divide-slate-200 dark:divide-slate-800">
                {/* Left — Diagnosis + Fix text */}
                <ScrollArea className="flex-1 min-w-0">
                  <div className="p-5 space-y-5">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Diagnosis
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {diag.diagnosis}
                      </p>
                    </div>

                    <Separator className="dark:bg-slate-800" />

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Suggested Fix
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {diag.suggestedFix}
                      </p>
                    </div>

                    {diag.stepsToReproduce && diag.stepsToReproduce.length > 0 && (
                      <>
                        <Separator className="dark:bg-slate-800" />
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                            <Repeat className="h-3.5 w-3.5" />
                            Steps to Reproduce
                          </h3>
                          <ol className="space-y-1.5">
                            {diag.stepsToReproduce.map((step, i) => (
                              <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex gap-2">
                                <span className="text-amber-600 dark:text-amber-400 font-semibold shrink-0">{i + 1}.</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </>
                    )}

                    {diag.relatedDocs && diag.relatedDocs.length > 0 && (
                      <>
                        <Separator className="dark:bg-slate-800" />
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                            Related Docs
                          </h3>
                          <ul className="space-y-1">
                            {diag.relatedDocs.map((doc, i) => (
                              <li key={i} className="text-xs text-blue-600 dark:text-blue-400 break-all">{doc}</li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}

                    <div className="flex items-center gap-1 pt-2">
                      <Sparkles className="h-2.5 w-2.5 text-purple-500/40" />
                      <span className="text-[10px] text-slate-400">Powered by GitHub Copilot</span>
                    </div>
                  </div>
                </ScrollArea>

                {/* Right — Code Fix */}
                <div className="flex flex-col w-[45%] min-w-0">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-900/60 shrink-0">
                    <span className="text-xs font-semibold text-violet-400 tracking-wide">
                      Code Fix (Playwright TypeScript)
                    </span>
                    {diag.codeSnippet && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs text-slate-400 hover:text-slate-100"
                        onClick={() => navigator.clipboard.writeText(diag.codeSnippet!)}
                      >
                        <Copy className="h-3 w-3 mr-1" />
                        Copy
                      </Button>
                    )}
                  </div>
                  <ScrollArea className="flex-1 bg-slate-950">
                    {diag.codeSnippet ? (
                      <pre className="p-4 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">
                        {diag.codeSnippet}
                      </pre>
                    ) : (
                      <div className="h-full flex items-center justify-center p-8 text-center">
                        <div>
                          <AlertCircle className="h-8 w-8 text-slate-600 mx-auto mb-2" />
                          <p className="text-sm text-slate-500">No code fix available for this failure.</p>
                        </div>
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs text-red-600 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950"
                  onClick={() => {
                    setAiDiagnoses(prev => {
                      const next = { ...prev };
                      delete next[diagnosisDialogKey];
                      return next;
                    });
                    setDiagnosisDialogKey(null);
                  }}
                >
                  Dismiss Diagnosis
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => setDiagnosisDialogKey(null)}
                >
                  Close
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* ─── Bulk Analysis Dialog ──────────────────────────────── */}
      {bulkAnalysis && (
        <Dialog open={bulkAnalysisOpen} onOpenChange={setBulkAnalysisOpen}>
          <DialogContent className="max-w-6xl w-[98vw] h-[90vh] flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 overflow-hidden">
            <DialogHeader className="p-5 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
              <div className="flex items-center gap-3 pr-8">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Today&apos;s Failure Analysis — {format(today, 'MMMM d, yyyy')}
                  </DialogTitle>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    AI-powered analysis of {enrichedFailures.length} failures — grouped patterns, root causes, and prioritized fixes
                  </p>
                </div>
                <Badge
                  className={cn(
                    "ml-auto shrink-0",
                    bulkAnalysis.overallRisk === 'critical' && "bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30",
                    bulkAnalysis.overallRisk === 'high' && "bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/30",
                    bulkAnalysis.overallRisk === 'medium' && "bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30",
                    bulkAnalysis.overallRisk === 'low' && "bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30",
                  )}
                >
                  {bulkAnalysis.overallRisk.toUpperCase()} RISK
                </Badge>
              </div>
            </DialogHeader>

            <ScrollArea className="flex-1 min-h-0">
              <div className="p-6 space-y-6">
                {/* Executive Summary */}
                <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/30">
                  <div className="flex items-start gap-3">
                    <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-purple-800 dark:text-purple-300 leading-relaxed">{bulkAnalysis.summary}</p>
                  </div>
                </div>

                {/* Failure Patterns */}
                {bulkAnalysis.failurePatterns.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      Failure Patterns ({bulkAnalysis.failurePatterns.length})
                    </h3>
                    <div className="space-y-4">
                      {bulkAnalysis.failurePatterns.map((fp, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                          {/* Pattern header */}
                          <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                            <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800 shrink-0">
                              {fp.count}x
                            </Badge>
                            <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">{fp.pattern}</span>
                            <div className="ml-auto flex flex-wrap gap-1">
                              {fp.affectedTests.slice(0, 3).map((t, i) => (
                                <Badge key={i} variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                                  {t.length > 40 ? t.slice(-40) : t}
                                </Badge>
                              ))}
                              {fp.affectedTests.length > 3 && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-slate-300 dark:border-slate-700 text-slate-500">
                                  +{fp.affectedTests.length - 3} more
                                </Badge>
                              )}
                            </div>
                          </div>
                          {/* Pattern body — two columns */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                            {/* Left: root cause + fix */}
                            <div className="p-4 space-y-3">
                              <div>
                                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Root Cause</h4>
                                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{fp.rootCause}</p>
                              </div>
                              <Separator className="dark:bg-slate-800" />
                              <div>
                                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">Recommended Fix</h4>
                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">{fp.fix}</p>
                              </div>
                            </div>
                            {/* Right: code snippet */}
                            <div className="flex flex-col">
                              <div className="flex items-center justify-between px-3 py-2 bg-slate-900/80 border-b border-slate-700 shrink-0">
                                <span className="text-xs font-semibold text-violet-400">Code Fix</span>
                                {fp.codeSnippet && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 px-2 text-[10px] text-slate-400 hover:text-slate-100"
                                    onClick={() => fp.codeSnippet && navigator.clipboard.writeText(fp.codeSnippet)}
                                  >
                                    <Copy className="h-3 w-3 mr-1" />
                                    Copy
                                  </Button>
                                )}
                              </div>
                              <div className="bg-slate-950 min-h-[120px] max-h-[280px] overflow-auto">
                                {fp.codeSnippet ? (
                                  <pre className="p-3 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">
                                    {fp.codeSnippet}
                                  </pre>
                                ) : (
                                  <div className="p-4 text-xs text-slate-500 italic">No code snippet available</div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Prioritized Actions + Health Recommendations side-by-side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {bulkAnalysis.prioritizedActions.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <TrendingDown className="h-4 w-4 text-orange-500" />
                          Prioritized Actions
                        </h3>
                      </div>
                      <div className="p-4 space-y-3">
                        {bulkAnalysis.prioritizedActions.map((action, i) => (
                          <div key={i} className="flex gap-3">
                            <Badge
                              className={cn(
                                "text-[10px] h-5 px-1.5 shrink-0 mt-0.5",
                                action.priority === 'immediate' && "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
                                action.priority === 'high' && "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
                                action.priority === 'medium' && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                                action.priority === 'low' && "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
                              )}
                            >
                              {action.priority}
                            </Badge>
                            <div>
                              <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">{action.action}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{action.impact}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {bulkAnalysis.healthRecommendations.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          Health Recommendations
                        </h3>
                      </div>
                      <div className="p-4 space-y-2">
                        {bulkAnalysis.healthRecommendations.map((rec, i) => (
                          <div key={i} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
                            <span className="text-green-600 dark:text-green-400 shrink-0 mt-0.5">•</span>
                            <span>{rec}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 pb-2">
                  <Sparkles className="h-2.5 w-2.5 text-purple-500/40" />
                  <span className="text-[10px] text-slate-400">Powered by GitHub Copilot</span>
                </div>
              </div>
            </ScrollArea>

            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="text-xs gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400"
                onClick={handleBulkAnalyze}
                disabled={isBulkAnalyzing}
              >
                {isBulkAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                Re-analyze
              </Button>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setBulkAnalysisOpen(false)}>
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default TodaysFailures;
