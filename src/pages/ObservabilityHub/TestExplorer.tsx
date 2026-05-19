import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Search, Filter, ChevronDown, Clock, RotateCcw, AlertCircle, CheckCircle, XCircle, MinusCircle, TestTube, ChevronLeft, ChevronRight, AlertTriangle, Sparkles, Copy, Loader2, Repeat, ExternalLink } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior } from "@/types/behaviors";
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AITestDiagnosis } from '@/services/ai/observabilityAIService';
import { extractPromptData, buildFullPrompt, buildAnalysisPrompt, type PromptData } from '@/utils/promptGenerator';
import { getPlaywrightReportUrl, openReportUrl } from '@/utils/reportLinks';
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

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
import { AttachmentGallery } from "./components/AttachmentGallery";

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
  const { configured: copilotReady } = useCopilotStatus();
  const [aiDiagnosis, setAiDiagnosis] = useState<Record<string, AITestDiagnosis>>({});
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState<Record<string, boolean>>({});
  const [diagnosisDialogKey, setDiagnosisDialogKey] = useState<string | null>(null);
  const { toast } = useToast();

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
      filtered = filtered.filter(test => test.packageName === projectFilter || test.project === projectFilter);
    }

    // Apply category filter from context
    if (selectedCategories.length > 0) {
      filtered = filtered.filter(test => test.category && selectedCategories.includes(test.category));
    }

    // Apply date range filter from context
    if (dateRange.start || dateRange.end) {
      filtered = filtered.filter(test => {
        if (!test.time?.start) return false;
        const testDate = new Date(test.time.start);
        if (isNaN(testDate.getTime())) return false;
        if (dateRange.start && testDate < dateRange.start) return false;
        if (dateRange.end && testDate > dateRange.end) return false;
        return true;
      });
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
  }, [testData?.tests, debouncedSearchTerm, statusFilter, projectFilter, dateRange, selectedCategories]);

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
  }, [debouncedSearchTerm, statusFilter, sortBy, projectFilter, dateRange, selectedCategories]);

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

  const copyToClipboard = async (text: string) => {
    // console.log('[Clipboard] Attempting to copy text of length:', text?.length);
    if (!text) {
      // console.warn('[Clipboard] No text to copy');
      return false;
    }

    // Attempt modern API first
    const isSecure = window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function';
    if (isSecure) {
      try {
        await navigator.clipboard.writeText(text);
        // console.log('[Clipboard] Modern API copy successful');
        return true;
      } catch (err) {
        // console.warn('[Clipboard] Modern API failed, falling back...', err);
      }
    }

    // Fallback: document.execCommand('copy') in a hidden textarea
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      // Ensure it's part of the DOM and not completely hidden from everything
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "0";
      textArea.style.width = "2em";
      textArea.style.height = "2em";
      textArea.style.padding = "0";
      textArea.style.border = "none";
      textArea.style.outline = "none";
      textArea.style.boxShadow = "none";
      textArea.style.background = "transparent";

      document.body.appendChild(textArea);

      // Use both select() and a Range/Selection fallback
      textArea.focus();
      textArea.select();

      // Secondary selection method for stubborn environments
      const range = document.createRange();
      range.selectNode(textArea);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }

      const successful = document.execCommand('copy');

      if (selection) {
        selection.removeAllRanges();
      }
      document.body.removeChild(textArea);
      // console.log('[Clipboard] Fallback copy successful:', successful);
      return successful;
    } catch (err) {
      // console.error('[Clipboard] Fallback copy-to-clipboard failed:', err);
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

  const handleCopyPrompt = async (test: TestBehavior) => {
    const testKey = test.uid || test.fullName || test.name;
    setIsGeneratingPrompt(prev => ({ ...prev, [testKey]: true }));

    try {
      const promptData = await getPromptData(test);

      if (promptData) {
        const fullPrompt = buildFullPrompt(promptData);
        const success = await copyToClipboard(fullPrompt);
        if (success) {
          toast({
            title: "Prompt Copied!",
            description: "AI debugging prompt has been copied to your clipboard.",
          });
        } else {
          toast({
            title: "Copy Failed",
            description: "Failed to copy prompt to clipboard. Check console for details.",
            variant: "destructive"
          });
        }
      } else {
        toast({
          title: "Error",
          description: "Could not generate rich prompt. Check console/network for details.",
          variant: "destructive"
        });
      }
    } finally {
      setIsGeneratingPrompt(prev => ({ ...prev, [testKey]: false }));
    }
  };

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
      <Dialog key={latestTest.uid || latestTest.fullName || `group-${index}`}>
        <DialogTrigger asChild>
          <TableRow
            className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            onClick={() => setSelectedGroup(group)}
          >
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
          </TableRow>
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
                  <div className="grid grid-cols-3 gap-4">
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
                  </div>

                  {/* Collapsible Tags + Annotations */}
                  {((selectedGroup[0].tags && selectedGroup[0].tags.length > 0) || (selectedGroup[0].annotations && selectedGroup[0].annotations.length > 0)) && (
                    <Collapsible className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                      <CollapsibleTrigger className="flex items-center justify-between w-full group">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {selectedGroup[0].tags && selectedGroup[0].tags.length > 0 && (
                            <span className="flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                              {selectedGroup[0].tags.length} tag{selectedGroup[0].tags.length !== 1 ? 's' : ''}
                            </span>
                          )}
                          {selectedGroup[0].tags && selectedGroup[0].tags.length > 0 && selectedGroup[0].annotations && selectedGroup[0].annotations.length > 0 && (
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                          )}
                          {selectedGroup[0].annotations && selectedGroup[0].annotations.length > 0 && (
                            <span className="flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                              {selectedGroup[0].annotations.length} annotation{selectedGroup[0].annotations.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-3 space-y-3">
                        {selectedGroup[0].tags && selectedGroup[0].tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedGroup[0].tags.map((tag, i) => (
                              <span key={i} className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {selectedGroup[0].annotations && selectedGroup[0].annotations.length > 0 && (
                          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                            {selectedGroup[0].annotations.map((ann, i) => (
                              <React.Fragment key={`ann-${i}`}>
                                <dt className="text-xs font-medium text-muted-foreground self-center">{ann.type}</dt>
                                <dd className="text-xs font-mono text-slate-800 dark:text-slate-200 self-center">{ann.description || '—'}</dd>
                              </React.Fragment>
                            ))}
                          </dl>
                        )}
                      </CollapsibleContent>
                    </Collapsible>
                  )}

                  {/* Error Details Section */}
                  {(selectedGroup[0].status === 'failed' || selectedGroup[0].status === 'broken') && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-2">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Error Details
                      </h3>
                      <div className="relative group">
                        <ScrollArea className="bg-slate-950 rounded-xl border border-slate-800 h-[280px] w-full shadow-2xl">
                          <pre className="p-4 text-[11px] font-mono leading-relaxed text-red-400 whitespace-pre-wrap">
                            {selectedGroup[0].statusDetails?.trace || selectedGroup[0].statusDetails?.message || 'No error details available'}
                          </pre>
                        </ScrollArea>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-10 rounded-xl px-4 gap-2 text-xs font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
                          onClick={() => {
                            const url = getPlaywrightReportUrl(latestTest);
                            if (url) {
                              openReportUrl(url);
                            } else {
                              toast({ title: "Report Not Found", description: "No report URL could be generated for this test.", variant: "destructive" });
                            }
                          }}
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                          View Report
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-10 rounded-xl px-4 gap-2 text-xs font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
                          onClick={async () => {
                            const text = selectedGroup?.[0]?.statusDetails?.trace || selectedGroup?.[0]?.statusDetails?.message || '';
                            const success = await copyToClipboard(text);
                            if (success) {
                              toast({ title: "Error Copied", description: "Error details have been copied to clipboard." });
                            } else {
                              toast({ title: "Copy Failed", description: "Failed to copy text. Check console for details.", variant: "destructive" });
                            }
                          }}
                        >
                          <Copy className="h-3.5 w-3.5 text-slate-500" />
                          Copy Error
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-10 rounded-xl px-4 gap-2 text-xs font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
                          disabled={isGeneratingPrompt[latestTest.uid || latestTest.fullName || latestTest.name]}
                          onClick={() => handleCopyPrompt(latestTest)}
                        >
                          {isGeneratingPrompt[latestTest.uid || latestTest.fullName || latestTest.name] ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                          )}
                          Copy Prompt
                        </Button>

                        {copilotReady && !aiDiagnosis[latestTest.uid || latestTest.fullName || latestTest.name] && (
                          <AIAnalyzeButton
                            label="AI Fix Suggestion"
                            disabled={!copilotReady}
                            onAnalyze={async () => {
                              const testKey = latestTest.uid || latestTest.fullName || latestTest.name;
                              const promptData = await getPromptData(latestTest);
                              const usePremium = import.meta.env.VITE_USE_PREMIUM_MODELS === 'true';
                              // default to gpt-4o so empty/undefined environment resolves to non-premium
                              const currentModel = import.meta.env.VITE_COPILOT_MODEL || 'gpt-4o';
                              const isPremiumModel = usePremium && !currentModel.includes('gpt-4o') && !currentModel.includes('4.1o');
                              const prompt = promptData ? (isPremiumModel ? buildFullPrompt(promptData) : buildAnalysisPrompt(promptData)) : undefined;
                              const ai = getObservabilityAI();
                              const result = await ai.diagnoseTestFailure(latestTest, prompt);
                              setAiDiagnosis(prev => ({ ...prev, [testKey]: result }));
                              setDiagnosisDialogKey(testKey);
                            }}
                          />
                        )}
                        {copilotReady && aiDiagnosis[latestTest.uid || latestTest.fullName || latestTest.name] && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-10 rounded-xl px-4 gap-2 text-xs font-semibold border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 transition-all shadow-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDiagnosisDialogKey(latestTest.uid || latestTest.fullName || latestTest.name);
                            }}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            View AI Fix Suggestion
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Attachments */}
                  <AttachmentGallery
                    attachments={selectedGroup[0].attachments}
                    project={selectedGroup[0].project}
                    folderName={selectedGroup[0].folderName}
                  />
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
        <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30">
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedGroups.map((group, index) => renderTestRow(group, index))}
                  {paginatedGroups.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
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
        </Card>

        {/* ─── Per-Test AI Diagnosis Dialog ─────────────────────── */}
        {diagnosisDialogKey && aiDiagnosis[diagnosisDialogKey] && (() => {
          const diag = aiDiagnosis[diagnosisDialogKey];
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
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-all">
                        {selectedGroup?.[0]?.fullName || selectedGroup?.[0]?.name || diagnosisDialogKey}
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
                          onClick={() => copyToClipboard(diag.codeSnippet!)}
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
                      setAiDiagnosis(prev => {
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
      </div>
    </div>
  );
}