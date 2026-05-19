import React, { useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useData } from '@/context/DataContext';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIQueryResult, AIRootCauseChain, AICodeSuggestion } from '@/services/ai/aiHubTypes';
import {
  Brain, Search, Send, RefreshCw, Sparkles,
  ChevronRight, AlertTriangle, Code, ArrowDown,
  Lightbulb, CloudLightning, List, BookOpen,
  Copy, Check, X, Filter, Calendar as CalendarIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProjectSelector } from '@/components/widgets/ProjectSelector';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfDay } from 'date-fns';
import { renderContent } from '@/components/MarkdownRenderer';

const AIInsights = () => {
  const { testData, filteredTests, projectFilter, setProjectFilter, dateRange, setDateRange, selectedCategories, setSelectedCategories } = useData();
  const { configured } = useCopilotStatus();
  const service = getAIHubService();
  const inputRef = useRef<HTMLInputElement>(null);

  // NL Query state
  const [query, setQuery] = useState('');
  const [queryResult, setQueryResult] = useState<AIQueryResult | null>(null);
  const [queryLoading, setQueryLoading] = useState(false);

  // Root Cause state
  const [selectedTest, setSelectedTest] = useState<string>('');
  const [rootCause, setRootCause] = useState<AIRootCauseChain | null>(null);
  const [rootCauseLoading, setRootCauseLoading] = useState(false);

  // Code Suggestion state
  const [codeSuggestion, setCodeSuggestion] = useState<AICodeSuggestion | null>(null);
  const [codeSuggestionLoading, setCodeSuggestionLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Active tab
  const [tab, setTab] = useState<'query' | 'rootcause'>('query');

  const failedTests = filteredTests?.filter(t => t.status === 'failed' || t.status === 'broken') ?? [];

  /* ── Report dates for calendar highlights ── */
  const reportDates = useMemo(() => {
    let tests = testData?.tests || [];
    if (projectFilter !== 'all') {
      tests = tests.filter(t => t.project === projectFilter || t.packageName === projectFilter);
    }
    const dateSet = new Set<string>();
    tests.forEach(t => {
      if (t.time?.start) {
        const d = startOfDay(new Date(t.time.start));
        if (!isNaN(d.getTime())) dateSet.add(d.toISOString());
      }
    });
    return Array.from(dateSet).map(iso => new Date(iso));
  }, [testData, projectFilter]);

  const hasActiveFilters = projectFilter !== 'all' || !!dateRange.start || !!dateRange.end;

  const handleQuery = async () => {
    if (!query.trim() || !configured || !testData) return;
    setQueryLoading(true);
    setQueryResult(null);
    try {
      const result = await service.naturalLanguageQuery(query, testData);
      setQueryResult(result);
    } catch (e) {
      console.error('Query error:', e);
    } finally {
      setQueryLoading(false);
    }
  };

  const handleRootCause = async () => {
    if (!selectedTest || !configured || !testData) return;
    const test = filteredTests?.find(t => t.name === selectedTest || t.fullName === selectedTest);
    if (!test) return;
    setRootCauseLoading(true);
    setRootCause(null);
    setCodeSuggestion(null);
    try {
      const result = await service.buildRootCauseChain(test, testData);
      setRootCause(result);
    } catch (e) {
      console.error('Root cause error:', e);
    } finally {
      setRootCauseLoading(false);
    }
  };

  const handleCodeSuggestion = async () => {
    if (!selectedTest || !configured) return;
    const test = filteredTests?.find(t => t.name === selectedTest || t.fullName === selectedTest);
    if (!test) return;
    setCodeSuggestionLoading(true);
    try {
      const result = await service.suggestTestImprovement(test);
      setCodeSuggestion(result);
    } catch (e) {
      console.error('Code suggestion error:', e);
    } finally {
      setCodeSuggestionLoading(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const exampleQueries = [
    'What percentage of tests are flaky?',
    'Show me all tests that take longer than 10 seconds',
    'Which test suite has the highest failure rate?',
    'Compare pass rates across different categories',
    'What are the most common error messages?',
    'How many tests were retried in the last run?',
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
              <Brain className="h-6 w-6 text-violet-500" />
              AI Insights
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {hasActiveFilters
                ? `Querying ${filteredTests?.length ?? 0} tests · ${projectFilter !== 'all' ? projectFilter : 'All projects'}${dateRange.start ? ` · From ${format(dateRange.start, 'MMM dd')}` : ''}${dateRange.end ? ` to ${format(dateRange.end, 'MMM dd')}` : ''}`
                : 'Query your test data using natural language or explore root causes'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Filters bar */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="flex items-center gap-3 flex-wrap px-4 py-3 rounded-xl bg-white/40 dark:bg-zinc-900/40 border border-zinc-200/40 dark:border-zinc-800/40 backdrop-blur-sm"
      >
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <Filter className="h-3.5 w-3.5" /> Filters
        </div>

        <ProjectSelector
          reports={testData?.tests || []}
          selectedProject={projectFilter}
          onProjectChange={setProjectFilter}
          selectedCategories={selectedCategories}
          onCategoriesChange={setSelectedCategories}
          className="w-48"
        />

        <div className="flex items-center gap-1.5">
          <Popover>
            <PopoverTrigger asChild>
              <button className="flex items-center gap-1.5 h-9 px-3 text-xs rounded-lg border border-zinc-200/50 dark:border-zinc-700/40 bg-white/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-300 hover:border-violet-300 dark:hover:border-violet-600 transition-colors">
                <CalendarIcon className="h-3.5 w-3.5 text-zinc-400" />
                {dateRange.start ? format(dateRange.start, 'MMM dd') : 'Start date'}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateRange.start || undefined}
                onSelect={(date) => setDateRange({ ...dateRange, start: date || null })}
                disabled={(date) => date > new Date()}
                modifiers={{ hasReport: reportDates }}
                modifiersClassNames={{ hasReport: 'report-date-highlight' }}
              />
            </PopoverContent>
          </Popover>
          <span className="text-xs text-zinc-400">to</span>
          <Popover>
            <PopoverTrigger asChild>
              <button className="flex items-center gap-1.5 h-9 px-3 text-xs rounded-lg border border-zinc-200/50 dark:border-zinc-700/40 bg-white/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-300 hover:border-violet-300 dark:hover:border-violet-600 transition-colors">
                <CalendarIcon className="h-3.5 w-3.5 text-zinc-400" />
                {dateRange.end ? format(dateRange.end, 'MMM dd') : 'End date'}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateRange.end || undefined}
                onSelect={(date) => setDateRange({ ...dateRange, end: date || null })}
                disabled={(date) => date > new Date()}
                modifiers={{ hasReport: reportDates }}
                modifiersClassNames={{ hasReport: 'report-date-highlight' }}
              />
            </PopoverContent>
          </Popover>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center gap-1.5 ml-auto">
            {projectFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-medium">
                {projectFilter}
                <button onClick={() => setProjectFilter('all')} className="hover:text-red-500 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
            {dateRange.start && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-medium">
                From {format(dateRange.start, 'MMM dd')}
                <button onClick={() => setDateRange({ ...dateRange, start: null })} className="hover:text-red-500 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
            {dateRange.end && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-medium">
                To {format(dateRange.end, 'MMM dd')}
                <button onClick={() => setDateRange({ ...dateRange, end: null })} className="hover:text-red-500 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
            <button
              onClick={() => { setProjectFilter('all'); setDateRange({ start: null, end: null }); setSelectedCategories([]); }}
              className="text-xs text-zinc-400 hover:text-red-500 transition-colors font-medium"
            >
              Clear all
            </button>
          </div>
        )}
      </motion.div>

      {/* Tab switcher */}
      <div className="flex gap-2">
        {[
          { id: 'query' as const, label: 'Natural Language Query', icon: Search },
          { id: 'rootcause' as const, label: 'Root Cause Explorer', icon: CloudLightning },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
              tab === t.id
                ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20'
                : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 border border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800'
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* NL Query Tab */}
      {tab === 'query' && (
        <div className="space-y-6">
          {/* Search bar */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative">
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleQuery()}
                  placeholder="Ask anything about your test data..."
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-white/30 dark:border-white/10 backdrop-blur-sm text-zinc-900 dark:text-white placeholder-zinc-500 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
              </div>
              <Button
                onClick={handleQuery}
                disabled={queryLoading || !query.trim() || !configured || !testData}
                className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-6"
              >
                {queryLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </motion.div>

          {/* Example queries */}
          {!queryResult && (
            <div className="flex flex-wrap gap-2">
              {exampleQueries.map((eq, i) => (
                <button
                  key={i}
                  onClick={() => { setQuery(eq); inputRef.current?.focus(); }}
                  className="text-xs px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-violet-500/10 hover:text-violet-600 dark:hover:text-violet-400 border border-zinc-200/50 dark:border-zinc-700/50 hover:border-violet-500/20 transition-all"
                >
                  {eq}
                </button>
              ))}
            </div>
          )}

          {/* Query Result */}
          <AnimatePresence mode="wait">
            {queryResult && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="h-4 w-4 text-violet-500" />
                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                      AI Answer · {queryResult.confidence}% confidence
                    </span>
                  </div>
                  <div className="text-[15px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {renderContent(queryResult.answer)}
                  </div>
                </div>

                {queryResult.data && queryResult.data.length > 0 && (
                  <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden">
                    <div className="p-4 border-b border-zinc-200/50 dark:border-zinc-800/50">
                      <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                        <List className="h-3 w-3" /> Supporting Data
                      </h4>
                    </div>
                    <div className="divide-y divide-zinc-200/30 dark:divide-zinc-800/30 max-h-60 overflow-y-auto">
                      {queryResult.data.map((item, i) => (
                        <div key={i} className="px-4 py-3 flex items-center gap-4 text-sm">
                          <span className="text-zinc-400 w-6 text-right">{i + 1}</span>
                          <span className="text-zinc-700 dark:text-zinc-300 flex-1 truncate">{typeof item === 'string' ? item : JSON.stringify(item)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {queryResult.followUpQuestions && queryResult.followUpQuestions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs text-zinc-500 py-1.5">Ask next:</span>
                    {queryResult.followUpQuestions.map((fq, i) => (
                      <button
                        key={i}
                        onClick={() => { setQuery(fq); setQueryResult(null); }}
                        className="text-xs px-3 py-1.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20 hover:bg-violet-500/20 transition-all"
                      >
                        {fq}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Root Cause Tab */}
      {tab === 'rootcause' && (
        <div className="space-y-6">
          {/* Test Selector */}
          <div className="flex gap-3">
            <select
              value={selectedTest}
              onChange={e => setSelectedTest(e.target.value)}
              className="flex-1 py-3 px-4 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-white/30 dark:border-white/10 text-zinc-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            >
              <option value="">Select a failed test to investigate...</option>
              {failedTests.slice(0, 50).map((t, i) => (
                <option key={i} value={t.name}>{t.name} ({t.status})</option>
              ))}
            </select>
            <Button
              onClick={handleRootCause}
              disabled={rootCauseLoading || !selectedTest || !configured}
              className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-6"
            >
              {rootCauseLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CloudLightning className="h-4 w-4" />}
            </Button>
          </div>

          {/* Root Cause Chain */}
          <AnimatePresence mode="wait">
            {rootCause && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <CloudLightning className="h-5 w-5 text-red-500" />
                    <h3 className="font-semibold text-zinc-900 dark:text-white">Root Cause Chain: {rootCause.testName}</h3>
                  </div>

                  {/* Chain visualization */}
                  <div className="space-y-0">
                    {rootCause.chain.map((node, i) => {
                      const nodeType = node.type || (node.level === 0 ? 'root' : i < rootCause.chain.length - 1 ? 'intermediate' : 'effect');
                      return (
                      <div key={i} className="relative">
                        {i > 0 && (
                          <div className="flex items-center justify-center py-2">
                            <ArrowDown className="h-5 w-5 text-zinc-400" />
                          </div>
                        )}
                        <div className={cn(
                          'p-4 rounded-xl border',
                          nodeType === 'root' ? 'bg-red-50/50 dark:bg-red-900/10 border-red-200/50 dark:border-red-800/30'
                            : nodeType === 'intermediate' ? 'bg-amber-50/50 dark:bg-amber-900/10 border-amber-200/50 dark:border-amber-800/30'
                              : 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-200/50 dark:border-blue-800/30'
                        )}>
                          <div className="flex items-start gap-3">
                            <span className={cn(
                              'text-xs font-bold px-2 py-0.5 rounded-full mt-0.5',
                              nodeType === 'root' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                : nodeType === 'intermediate' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                  : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            )}>
                              {nodeType === 'root' ? 'ROOT' : nodeType === 'intermediate' ? 'CAUSE' : 'EFFECT'}
                            </span>
                            <div>
                              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{node.description}</p>
                              {node.evidence && (
                                <p className="text-xs text-zinc-500 mt-1">{node.evidence}</p>
                              )}
                              {(node.confidence || node.probability) && (
                                <span className="text-[10px] text-zinc-400 mt-1 block">Confidence: {node.confidence ?? node.probability}%</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>

                  {rootCause.suggestedFix && (
                    <div className="mt-4 p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-200/50 dark:border-emerald-800/30">
                      <div className="flex items-center gap-2 mb-2">
                        <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Suggested Fix</span>
                      </div>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300">{rootCause.suggestedFix.explanation}</p>
                    </div>
                  )}
                </div>

                {/* Code Suggestion Section */}
                <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden">
                  <div className="p-4 border-b border-zinc-200/50 dark:border-zinc-800/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Code className="h-4 w-4 text-violet-500" />
                      <h4 className="font-semibold text-zinc-900 dark:text-white text-sm">AI Code Suggestion</h4>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCodeSuggestion}
                      disabled={codeSuggestionLoading || !configured}
                      className="rounded-lg"
                    >
                      {codeSuggestionLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      <span className="ml-1">Generate</span>
                    </Button>
                  </div>

                  {codeSuggestion ? (
                    <div className="p-4 space-y-3">
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">{codeSuggestion.explanation}</p>
                      <div className="relative">
                        <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 text-sm overflow-x-auto font-mono leading-relaxed">
                          <code>{codeSuggestion.code || codeSuggestion.improved}</code>
                        </pre>
                        <button
                          onClick={() => copyCode(codeSuggestion.code || codeSuggestion.improved)}
                          className="absolute top-2 right-2 p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 transition-colors"
                        >
                          {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-zinc-400" />}
                        </button>
                      </div>
                      <span className="text-xs text-zinc-500 block">Language: {codeSuggestion.language}</span>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-zinc-500">
                      Click Generate to get AI-powered code suggestions
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Empty state */}
          {!rootCause && !rootCauseLoading && (
            <div className="text-center py-16">
              <CloudLightning className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-zinc-700 dark:text-zinc-300 mb-1">Root Cause Explorer</h3>
              <p className="text-sm text-zinc-500 max-w-md mx-auto">
                Select a failed test to trace the chain of events that led to the failure.
                The AI will build a visual root cause chain and suggest fixes.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Warnings */}
      {!configured && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            GitHub Copilot is not connected. Configure it in Settings to use AI insights.
          </p>
        </div>
      )}
    </div>
  );
};

export default AIInsights;
