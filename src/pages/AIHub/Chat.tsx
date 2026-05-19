import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User, Send, Sparkles, TrendingDown, AlertTriangle, Clock,
  BarChart3, Activity, Lightbulb, Bot, RefreshCw, MoreHorizontal,
  FileText, AlertCircle, Gauge, Trash2, Download, Copy, Check,
  ArrowDown, StopCircle, Plus, Calendar as CalendarIcon, X, Filter,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useData } from '@/context/DataContext';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIChatMessage } from '@/services/ai/aiHubTypes';
import { ProjectSelector } from '@/components/widgets/ProjectSelector';
import { format, startOfDay } from 'date-fns';
import type { TestData } from '@/types/behaviors';
import { renderContent } from '@/components/MarkdownRenderer';

/* ─── Types ──────────────────────────────────────────────────── */
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

/* ─── Typing indicator ───────────────────────────────────────── */
const TypingIndicator = () => (
  <div className="flex items-center gap-3 py-1">
    <div className="flex items-center gap-1">
      {[0, 1, 2].map(j => (
        <motion.div
          key={j}
          className="w-[7px] h-[7px] rounded-full bg-violet-500/70"
          animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 1.2, delay: j * 0.15, ease: 'easeInOut' }}
        />
      ))}
    </div>
    <span className="text-xs text-zinc-400 dark:text-zinc-500 font-medium">Thinking...</span>
  </div>
);

/* ─── Scroll-to-bottom button ────────────────────────────────── */
const ScrollToBottomBtn = ({ visible, onClick }: { visible: boolean; onClick: () => void }) => (
  <AnimatePresence>
    {visible && (
      <motion.button
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
        onClick={onClick}
        className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 shadow-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 transition-all backdrop-blur-sm"
      >
        <ArrowDown className="h-3.5 w-3.5" /> New messages
      </motion.button>
    )}
  </AnimatePresence>
);


/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const AIChat = () => {
  const navigate = useNavigate();
  const {
    testData,
    dateRange, setDateRange,
    projectFilter, setProjectFilter,
    selectedCategories, setSelectedCategories,
  } = useData();
  const { configured } = useCopilotStatus();
  const service = getAIHubService();

  /* ── Filter test data by project + date range ── */
  const filteredTestData = useMemo((): TestData | null => {
    if (!testData) return null;

    let tests = testData.tests;

    // Filter by project
    if (projectFilter && projectFilter !== 'all') {
      tests = tests.filter(t => t.project === projectFilter || t.packageName === projectFilter);
    }

    // Filter by date range
    if (dateRange.start || dateRange.end) {
      tests = tests.filter(t => {
        if (!t.time?.start) return true;
        const testDate = new Date(t.time.start);
        if (dateRange.start && testDate < startOfDay(dateRange.start)) return false;
        if (dateRange.end) {
          const endOfDay = new Date(dateRange.end);
          endOfDay.setHours(23, 59, 59, 999);
          if (testDate > endOfDay) return false;
        }
        return true;
      });
    }

    // Recompute summary counts
    const passedTests = tests.filter(t => t.status === 'passed').length;
    const failedTests = tests.filter(t => t.status === 'failed').length;
    const brokenTests = tests.filter(t => t.status === 'broken').length;
    const skippedTests = tests.filter(t => t.status === 'skipped').length;
    const totalDuration = tests.reduce((s, t) => s + t.duration, 0);
    const flakyTests = tests.filter(t => t.flaky).length;
    const retriedTests = tests.filter(t => (t.retryCount || 0) > 0).length;

    return {
      ...testData,
      tests,
      totalTests: tests.length,
      passedTests,
      failedTests,
      brokenTests,
      skippedTests,
      totalDuration,
      flakyTests,
      retriedTests,
    };
  }, [testData, projectFilter, dateRange]);

  /* ── Filter description for AI context ── */
  const filterDescription = useMemo(() => {
    const parts: string[] = [];
    if (projectFilter && projectFilter !== 'all') parts.push(`Project: ${projectFilter}`);
    if (dateRange.start) parts.push(`From: ${format(dateRange.start, 'MMM dd, yyyy')}`);
    if (dateRange.end) parts.push(`To: ${format(dateRange.end, 'MMM dd, yyyy')}`);
    return parts.length > 0 ? `\n**Active Filters:** ${parts.join(' | ')}\n` : '';
  }, [projectFilter, dateRange]);

  /* ── Dates that have test data (for calendar highlighting) ── */
  const reportDates = useMemo(() => {
    if (!testData?.tests) return [] as Date[];
    let tests = testData.tests;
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

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionId] = useState(() => `session-${Date.now()}`);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  /* ── Load last session (skip broken ones) ── */
  useEffect(() => {
    const sessions = service.getSessions();
    if (sessions.length > 0) {
      const last = sessions[0];
      const clean = last.messages.filter(m =>
        !m.content.includes('data: [DONE]') &&
        !m.content.includes('"object":"chat.completion.chunk"') &&
        !m.content.includes('"content_filter_results"')
      );
      if (clean.length > 0) {
        setMessages(clean.map((m, i) => ({
          id: `restored-${i}`,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: new Date(last.updatedAt),
        })));
      }
    }
  }, []);

  /* ── Auto-resize textarea ── */
  useEffect(() => {
    const ta = textAreaRef.current;
    if (ta) { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`; }
  }, [inputValue]);

  const scrollToBottom = useCallback((force = false) => {
    if (!isUserScrolledUp || force) {
      requestAnimationFrame(() => {
        scrollAreaRef.current?.scrollTo({ top: scrollAreaRef.current.scrollHeight, behavior: 'smooth' });
      });
    }
  }, [isUserScrolledUp]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    setIsUserScrolledUp(scrollHeight - scrollTop - clientHeight > 80);
  };

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  /* ── Slash commands ── */
  const handleSlashCommand = async (command: string): Promise<boolean> => {
    if (!filteredTestData) return false;
    const cmd = command.trim().toLowerCase();

    if (cmd === '/agents' || cmd === '/runall') {
      addAIMessage('Running all 4 AI agents in parallel...');
      try {
        const [fd, pt, fh, rg] = await Promise.all([
          service.runFailureDoctorAgent(filteredTestData), service.runPerformanceTunerAgent(filteredTestData),
          service.runFlakyHunterAgent(filteredTestData), service.runReleaseGatekeeperAgent(filteredTestData),
        ]);
        updateLastAIMessage(`## AI Agent Reports\n\n### 🔴 Failure Doctor\n${fd.summary}\n\n### 🟡 Performance Tuner\n${pt.summary}\n\n### 🔵 Flaky Hunter\n${fh.summary}\n\n### 🟢 Release Gatekeeper\n${rg.summary}`);
      } catch { updateLastAIMessage('Error running agents. Check your Copilot connection.'); }
      return true;
    }

    if (cmd === '/readiness') {
      addAIMessage('Generating release readiness assessment...');
      try {
        const r = await service.generateReleaseReadiness(filteredTestData);
        updateLastAIMessage(`## Release Readiness: ${r.verdict === 'ship-it' ? '🟢 Ship It!' : r.verdict === 'caution' ? '🟡 Caution' : '🔴 Hold'}\n\n**Score:** ${r.score}/100\n\n${r.summary}\n\n### Breakdown\n${r.breakdown.map(b => `- **${b.category}:** ${b.score}% — ${b.details}`).join('\n')}`);
      } catch { updateLastAIMessage('Error generating readiness report.'); }
      return true;
    }

    if (cmd === '/digest') {
      addAIMessage('Generating daily digest...');
      try {
        const d = await service.generateDailyDigest(filteredTestData);
        updateLastAIMessage(`## ${d.headline}\n\n${d.sections.map(s => `### ${s.icon} ${s.title}\n${s.content}`).join('\n\n')}\n\n### Action Items\n${d.actionItems.map(a => `- **[${a.priority.toUpperCase()}]** ${a.title}: ${a.description}`).join('\n')}`);
      } catch { updateLastAIMessage('Error generating digest.'); }
      return true;
    }
    return false;
  };

  const addAIMessage = (content: string) => {
    setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content, timestamp: new Date() }]);
  };

  const updateLastAIMessage = (content: string) => {
    setMessages(prev => {
      const copy = [...prev];
      if (copy.length > 0 && copy[copy.length - 1].role === 'assistant')
        copy[copy.length - 1] = { ...copy[copy.length - 1], content };
      return copy;
    });
  };

  /* ── Send message ── */
  const handleSendMessage = async (content: string = inputValue) => {
    if (!content.trim() || isStreaming) return;

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', content: content.trim(), timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsUserScrolledUp(false);
    setIsStreaming(true);
    abortRef.current = false;

    if (content.trim().startsWith('/')) {
      const handled = await handleSlashCommand(content.trim());
      if (handled) { setIsStreaming(false); persistSession(); return; }
    }

    // Prepend filter context to user message so AI knows the scope
    const contextPrefix = filterDescription ? `[Context: Answering for ${filterDescription.trim()}]\n\n` : '';

    if (!configured) {
      addAIMessage('⚠️ GitHub Copilot is not connected. Configure it in **Settings** to use AI features.');
      setIsStreaming(false);
      return;
    }

    const history: AIChatMessage[] = messages.slice(-10).map(m => ({
      id: m.id, role: m.role, content: m.content, timestamp: m.timestamp.toISOString(),
    }));

    const aiMsgId = `ai-${Date.now()}`;
    setMessages(prev => [...prev, { id: aiMsgId, role: 'assistant', content: '', timestamp: new Date() }]);

    try {
      let accumulated = '';
      await service.chatWithContext(contextPrefix + content.trim(), history, filteredTestData, (chunk: string) => {
        if (abortRef.current) return;
        accumulated += chunk;
        setMessages(prev => {
          const copy = [...prev];
          const idx = copy.findIndex(m => m.id === aiMsgId);
          if (idx !== -1) copy[idx] = { ...copy[idx], content: accumulated };
          return copy;
        });
        scrollToBottom();
      });

      if (!accumulated.trim()) {
        const result = await service.chatWithContext(contextPrefix + content.trim(), history, filteredTestData);
        setMessages(prev => {
          const copy = [...prev];
          const idx = copy.findIndex(m => m.id === aiMsgId);
          if (idx !== -1) copy[idx] = { ...copy[idx], content: result };
          return copy;
        });
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => {
        const copy = [...prev];
        const idx = copy.findIndex(m => m.id === aiMsgId);
        if (idx !== -1) copy[idx] = { ...copy[idx], content: 'Sorry, I encountered an error. Please try again or check your Copilot connection.' };
        return copy;
      });
    } finally {
      setIsStreaming(false);
      persistSession();
    }
  };

  const handleStop = () => { abortRef.current = true; setIsStreaming(false); };

  const persistSession = () => {
    setMessages(prev => {
      if (prev.length > 0) {
        service.saveSession({
          id: sessionId,
          title: prev.find(m => m.role === 'user')?.content.substring(0, 50) || 'New Chat',
          messages: prev.map(m => ({ id: m.id, role: m.role, content: m.content, timestamp: m.timestamp.toISOString() })),
          createdAt: prev[0].timestamp.toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      return prev;
    });
  };

  const handleCopy = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
  };

  const clearChat = () => { setMessages([]); service.deleteSession(sessionId); };

  const exportChat = () => {
    const blob = new Blob([JSON.stringify(messages, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `Playwright-chat-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url);
  };

  /* ── Data for empty state ── */
  const suggestedQuestions = useMemo(() => [
    { icon: <TrendingDown className="h-3.5 w-3.5" />, text: 'What are the top failing tests and why?', category: 'Failures' },
    { icon: <AlertTriangle className="h-3.5 w-3.5" />, text: 'What patterns do you see in test failures?', category: 'Analysis' },
    { icon: <Clock className="h-3.5 w-3.5" />, text: 'Which tests are slowest and how to optimize?', category: 'Performance' },
    { icon: <BarChart3 className="h-3.5 w-3.5" />, text: 'Give me a complete test health summary', category: 'Summary' },
    { icon: <Activity className="h-3.5 w-3.5" />, text: 'Identify and explain flaky tests', category: 'Reliability' },
    { icon: <Lightbulb className="h-3.5 w-3.5" />, text: 'Suggest improvements for test stability', category: 'Optimization' },
  ], []);

  const quickStarters = useMemo(() => [
    { title: 'Analyze Last Run', desc: 'Breakdown of recent test execution', icon: <BarChart3 className="h-5 w-5" />, color: 'from-violet-500 to-purple-600', query: 'Analyze the results of the last test run and summarize key issues.' },
    { title: 'Debug Failures', desc: 'Investigate why tests are failing', icon: <AlertCircle className="h-5 w-5" />, color: 'from-red-500 to-rose-600', query: 'Why are the top failing tests failing? Provide root cause analysis.' },
    { title: 'Performance Audit', desc: 'Find slow tests and bottlenecks', icon: <Gauge className="h-5 w-5" />, color: 'from-amber-500 to-orange-600', query: 'Identify the slowest tests and suggest performance improvements.' },
    { title: 'Release Report', desc: 'Generate release readiness report', icon: <FileText className="h-5 w-5" />, color: 'from-emerald-500 to-teal-600', query: '/readiness' },
  ], []);

  const messageCount = messages.length;
  const lastIsEmptyAI = messageCount > 0 && messages[messageCount - 1].role === 'assistant' && messages[messageCount - 1].content === '';

  /* ═══════════════════════════════════════════════════════════
     RENDER
     ─────────────────────────────────────────────────────────
     No sidebar here — AIHubLayout already provides the
     220 px nav sidebar + the rounded wrapper. We just fill it
     as a 3-section flex column: header / messages / input.
     ═══════════════════════════════════════════════════════════ */
  return (
    <div className="grid lg:grid-cols-12 gap-0 h-[calc(100vh-160px)]">

      {/* ── Suggested sidebar (lg only) ── */}
      <div className="hidden lg:flex lg:col-span-3 flex-col gap-3 h-full min-h-0 border-r border-zinc-200/40 dark:border-zinc-800/60 bg-white/20 dark:bg-zinc-900/20">
        {/* Sidebar header */}
        <div className="flex-shrink-0 p-4 border-b border-zinc-200/30 dark:border-zinc-700/30">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
              <Bot className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">AI Assistant</h3>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {filteredTestData ? `${filteredTestData.totalTests} tests loaded` : 'No data loaded'}
              </p>
            </div>
          </div>
        </div>

        {/* ── Filters section ── */}
        <div className="flex-shrink-0 px-3 py-2 space-y-2 border-b border-zinc-200/30 dark:border-zinc-700/30">
          <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5 px-1">
            <Filter className="h-3 w-3" /> Filters
          </h4>

          {/* Project filter */}
          <ProjectSelector
            reports={testData?.tests || []}
            selectedProject={projectFilter}
            onProjectChange={setProjectFilter}
            selectedCategories={selectedCategories}
            onCategoriesChange={setSelectedCategories}
            className="w-full"
          />

          {/* Date range */}
          <div className="flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <button className="flex-1 flex items-center gap-1.5 h-8 px-2.5 text-[11px] rounded-lg border border-zinc-200/50 dark:border-zinc-700/40 bg-white/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-300 hover:border-violet-300 dark:hover:border-violet-600 transition-colors truncate">
                  <CalendarIcon className="h-3 w-3 text-zinc-400 flex-shrink-0" />
                  {dateRange.start ? format(dateRange.start, 'MMM dd') : 'Start'}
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

            <span className="text-[10px] text-zinc-400">–</span>

            <Popover>
              <PopoverTrigger asChild>
                <button className="flex-1 flex items-center gap-1.5 h-8 px-2.5 text-[11px] rounded-lg border border-zinc-200/50 dark:border-zinc-700/40 bg-white/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-300 hover:border-violet-300 dark:hover:border-violet-600 transition-colors truncate">
                  <CalendarIcon className="h-3 w-3 text-zinc-400 flex-shrink-0" />
                  {dateRange.end ? format(dateRange.end, 'MMM dd') : 'End'}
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

          {/* Active filter badges + clear */}
          {hasActiveFilters && (
            <div className="flex items-center gap-1 flex-wrap">
              {projectFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-medium">
                  {projectFilter}
                  <button onClick={() => setProjectFilter('all')} className="hover:text-red-500 transition-colors"><X className="h-2.5 w-2.5" /></button>
                </span>
              )}
              {dateRange.start && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-medium">
                  {format(dateRange.start, 'MMM dd')}
                  <button onClick={() => setDateRange({ ...dateRange, start: null })} className="hover:text-red-500 transition-colors"><X className="h-2.5 w-2.5" /></button>
                </span>
              )}
              {dateRange.end && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-medium">
                  {format(dateRange.end, 'MMM dd')}
                  <button onClick={() => setDateRange({ ...dateRange, end: null })} className="hover:text-red-500 transition-colors"><X className="h-2.5 w-2.5" /></button>
                </span>
              )}
              <button
                onClick={() => { setProjectFilter('all'); setDateRange({ start: null, end: null }); setSelectedCategories([]); }}
                className="text-[10px] text-zinc-400 hover:text-red-500 transition-colors ml-1"
                title="Clear all filters"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Suggested label */}
        <div className="flex-shrink-0 px-4 pt-1">
          <h4 className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Suggested
          </h4>
        </div>

        {/* Suggested questions list */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5" style={{ scrollbarWidth: 'thin' }}>
          {suggestedQuestions.map((question, index) => (
            <motion.button
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              key={index}
              onClick={() => configured && !isStreaming && handleSendMessage(question.text)}
              disabled={!configured || isStreaming}
              className={cn(
                'w-full text-left group relative p-3 rounded-xl border transition-all duration-200',
                'hover:bg-white/60 dark:hover:bg-zinc-800/60',
                configured && !isStreaming
                  ? 'bg-white/20 dark:bg-zinc-900/40 border-white/30 dark:border-white/5 hover:border-violet-500/30 dark:hover:border-violet-500/30 hover:shadow-md'
                  : 'opacity-40 cursor-not-allowed bg-transparent border-transparent'
              )}
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 text-zinc-400 dark:text-zinc-500 group-hover:text-violet-500 transition-colors">
                  {question.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-0.5">
                    {question.category}
                  </span>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-snug line-clamp-2 font-medium">
                    {question.text}
                  </p>
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* ── Main chat area ── */}
      <div className="lg:col-span-9 flex flex-col h-full min-h-0">

      {/* ── Header bar ── */}
      <div className="flex-shrink-0 flex items-center justify-between gap-3 px-5 py-3 border-b border-zinc-200/40 dark:border-zinc-800/60 bg-white/30 dark:bg-zinc-900/30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            {configured && (
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-zinc-900" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100 truncate">Copilot Chat</h2>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate">
              {isStreaming ? 'Generating response...' : configured
                ? (hasActiveFilters
                  ? `${filteredTestData?.totalTests ?? 0} tests · ${projectFilter !== 'all' ? projectFilter : ''}${dateRange.start ? ` · ${format(dateRange.start, 'MMM dd')}` : ''}${dateRange.end ? `–${format(dateRange.end, 'MMM dd')}` : ''}`
                  : messageCount > 0 ? `${messageCount} messages` : 'Ready to chat')
                : 'Not connected'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Slash command pills */}
          <div className="hidden sm:flex items-center gap-1">
            {['/agents', '/readiness', '/digest'].map(cmd => (
              <button
                key={cmd}
                onClick={() => configured && !isStreaming && handleSendMessage(cmd)}
                disabled={!configured || isStreaming}
                className="text-[10px] font-mono px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-500/10 dark:hover:text-violet-400 border border-transparent hover:border-violet-200/50 dark:hover:border-violet-500/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {cmd}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearChat} className="h-7 px-2 text-[11px] text-zinc-400 hover:text-red-500 rounded-lg">
              <Plus className="h-3.5 w-3.5 mr-1" /> New
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl">
              <DropdownMenuItem onClick={clearChat} className="text-red-600 dark:text-red-400 cursor-pointer text-xs">
                <Trash2 className="mr-2 h-3.5 w-3.5" /> Clear Chat
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportChat} className="cursor-pointer text-xs">
                <Download className="mr-2 h-3.5 w-3.5" /> Export
              </DropdownMenuItem>
              {/* Mobile slash commands */}
              <div className="sm:hidden border-t border-zinc-100 dark:border-zinc-800 mt-1 pt-1">
                {['/agents', '/readiness', '/digest'].map(cmd => (
                  <DropdownMenuItem
                    key={cmd}
                    onClick={() => configured && handleSendMessage(cmd)}
                    disabled={!configured || isStreaming}
                    className="cursor-pointer text-xs font-mono"
                  >
                    {cmd}
                  </DropdownMenuItem>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Messages area ── */}
      <div
        className="flex-1 overflow-y-auto min-h-0 relative"
        onScroll={handleScroll}
        ref={scrollAreaRef}
        style={{ scrollbarWidth: 'thin' }}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 min-h-full flex flex-col">

          {/* ── Empty state ── */}
          {messageCount === 0 && (
            <div className="flex-1 flex flex-col items-center justify-center py-8">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4 }}
                className="text-center mb-8"
              >
                <div className="inline-flex items-center justify-center p-3.5 mb-5 rounded-2xl bg-gradient-to-br from-violet-500/10 to-purple-500/10 border border-violet-200/40 dark:border-violet-500/15">
                  <Bot className="h-8 w-8 text-violet-500 dark:text-violet-400" />
                </div>
                <h2 className="text-xl sm:text-2xl font-medium text-zinc-900 dark:text-white mb-1.5">
                  What can I help with?
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                  Analyze failures, optimize performance, or get insights from your test data.
                </p>
              </motion.div>

              {/* Quick starters (2×2 grid) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg mb-6">
                {quickStarters.map((s, i) => (
                  <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.06 }}
                    key={i}
                    onClick={() => configured ? handleSendMessage(s.query) : navigate('/AI/settings')}
                    className="group flex items-start gap-3 p-3.5 text-left rounded-xl bg-white/60 dark:bg-zinc-800/40 hover:bg-white dark:hover:bg-zinc-800/70 border border-zinc-200/50 dark:border-zinc-700/30 hover:border-violet-300/60 dark:hover:border-violet-600/30 transition-all duration-150 hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className={cn('p-1.5 rounded-lg bg-gradient-to-br text-white shadow-sm group-hover:shadow-md group-hover:scale-105 transition-all', s.color)}>
                      {s.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">{s.title}</h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">{s.desc}</p>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Suggestion chips */}
              <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                {suggestedQuestions.slice(0, 4).map((q, i) => (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.35 + i * 0.05 }}
                    key={i}
                    onClick={() => configured && handleSendMessage(q.text)}
                    disabled={!configured || isStreaming}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] rounded-full bg-zinc-100/80 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400 hover:bg-violet-50 hover:text-violet-700 dark:hover:bg-violet-500/10 dark:hover:text-violet-300 border border-zinc-200/40 dark:border-zinc-700/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <span className="text-zinc-400 dark:text-zinc-500">{q.icon}</span>
                    <span className="truncate max-w-[200px]">{q.text}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          )}

          {/* ── Message list ── */}
          {messageCount > 0 && (
            <div className="space-y-5 flex-1">
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : '')}
                >
                  {/* AI avatar */}
                  {msg.role === 'assistant' && (
                    <div className="flex-shrink-0 mt-1">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/20">
                        <Sparkles className="h-3.5 w-3.5 text-white" />
                      </div>
                    </div>
                  )}

                  <div className={cn('min-w-0', msg.role === 'user' ? 'max-w-[75%]' : 'max-w-[85%] flex-1')}>
                    {msg.role === 'user' ? (
                      <div className="inline-block px-4 py-2.5 rounded-2xl rounded-br-lg bg-violet-600 text-white shadow-sm shadow-violet-600/20">
                        <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">{msg.content}</p>
                      </div>
                    ) : (
                      <div className="group/msg">
                        <div className="px-4 py-3 rounded-2xl rounded-tl-lg bg-white/70 dark:bg-zinc-800/50 border border-zinc-200/50 dark:border-zinc-700/30">
                          <div className="max-w-none break-words overflow-hidden">
                            {msg.content ? renderContent(msg.content) : (isStreaming && <TypingIndicator />)}
                          </div>
                        </div>
                        {msg.content && (
                          <div className="flex items-center gap-1 mt-1 opacity-0 group-hover/msg:opacity-100 transition-opacity duration-200">
                            <button
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                              {copiedId === msg.id
                                ? <><Check className="h-3 w-3 text-emerald-500" /> Copied</>
                                : <><Copy className="h-3 w-3" /> Copy</>}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* User avatar */}
                  {msg.role === 'user' && (
                    <div className="flex-shrink-0 mt-1">
                      <div className="w-7 h-7 rounded-lg bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center">
                        <User className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}



              <div ref={messagesEndRef} className="h-1" />
            </div>
          )}
        </div>
      </div>

      {/* Scroll-to-bottom overlay */}
      <ScrollToBottomBtn visible={isUserScrolledUp && messageCount > 0} onClick={() => scrollToBottom(true)} />

      {/* ── Input area ── */}
      <div className="flex-shrink-0 border-t border-zinc-200/40 dark:border-zinc-800/60 bg-white/30 dark:bg-zinc-900/30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3">

          {/* Stop button */}
          <AnimatePresence>
            {isStreaming && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="flex justify-center mb-2"
              >
                <button
                  onClick={handleStop}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  <StopCircle className="h-3 w-3" /> Stop generating
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Input box */}
          <div className="flex items-end gap-2 bg-white dark:bg-zinc-800/70 rounded-xl border border-zinc-200/60 dark:border-zinc-700/40 focus-within:border-violet-400 dark:focus-within:border-violet-500/60 focus-within:ring-2 focus-within:ring-violet-500/10 transition-all p-1.5">
            <textarea
              ref={textAreaRef}
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={configured ? 'Message Copilot...' : 'Configure Copilot in Settings to chat'}
              disabled={isStreaming || !configured}
              className="flex-1 max-h-32 min-h-[40px] py-2 px-3 bg-transparent border-0 focus:ring-0 focus:outline-none resize-none text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 leading-relaxed"
              rows={1}
              style={{ scrollbarWidth: 'thin' }}
            />
            <Button
              onClick={() => handleSendMessage()}
              disabled={isStreaming || !inputValue.trim() || !configured}
              size="icon"
              className={cn(
                'h-8 w-8 rounded-lg mb-0.5 transition-all shadow-sm',
                inputValue.trim() && configured
                  ? 'bg-violet-600 hover:bg-violet-700 dark:bg-violet-600 dark:hover:bg-violet-500 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-700 text-zinc-400 dark:text-zinc-500'
              )}
            >
              {isStreaming ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </Button>
          </div>

          {/* Helper text */}
          <div className="flex items-center justify-between mt-1.5 px-1">
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
              {configured
                ? <>Shift+Enter for new line &middot; Type <span className="font-mono">/</span> for commands</>
                : <span className="text-amber-500 cursor-pointer hover:text-amber-600" onClick={() => navigate('/AI/settings')}>Not connected &middot; Go to Settings</span>}
            </p>
            {messages.length > 0 && (
              <button onClick={exportChat} className="text-[10px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">
                <Download className="h-3 w-3 inline mr-0.5" /> Export
              </button>
            )}
          </div>
        </div>
      </div>
      </div>{/* close lg:col-span-9 */}
    </div>
  );
};

export default AIChat;
