import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useData } from '@/context/DataContext';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIReleaseReadiness, AIDailyDigest, AIAgentReport } from '@/services/ai/aiHubTypes';
import { ObservabilityFilterBar } from '@/pages/ObservabilityHub/components/ObservabilityFilterBar';
import { filterTestsByDateRange } from '@/utils/parseBehaviors';
import type { TestData } from '@/types/behaviors';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Newspaper,
  Bot,
  MessageSquare,
  Brain,
  Activity,
  ArrowRight,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Clock,
  CheckCircle2,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const AIHubDashboard = () => {
  const navigate = useNavigate();
  const {
    testData,
    filteredTests,
    setFilteredTests,
    dateRange,
    setDateRange,
    projectFilter,
    selectedCategories,
    isLoading: dataLoading,
  } = useData();
  const { configured } = useCopilotStatus();
  const service = getAIHubService();

  const [releaseReadiness, setReleaseReadiness] = useState<AIReleaseReadiness | null>(null);
  const [dailyDigest, setDailyDigest] = useState<AIDailyDigest | null>(null);
  const [loadingReadiness, setLoadingReadiness] = useState(false);
  const [loadingDigest, setLoadingDigest] = useState(false);
  const [recentAnalyses, setRecentAnalyses] = useState<AIAgentReport[]>([]);

  useEffect(() => {
    setRecentAnalyses(service.getAnalysisHistory().slice(0, 5));
  }, []);

  // Auto-set date range from testData when first loaded
  useEffect(() => {
    if (testData?.dateRange && !dateRange.start && !dateRange.end) {
      setDateRange({
        start: testData.dateRange.earliest,
        end: testData.dateRange.latest,
      });
    }
  }, [testData]);

  // Compute filteredTests from project + date + category filters (mirrors ObservabilityHub/Home)
  useEffect(() => {
    if (testData) {
      let filtered = filterTestsByDateRange(testData.tests, dateRange.start, dateRange.end);
      if (projectFilter !== 'all') {
        filtered = filtered.filter(t => t.project === projectFilter || t.packageName === projectFilter);
        if (selectedCategories.length > 0) {
          filtered = filtered.filter(t => t.category && selectedCategories.includes(t.category));
        }
      }
      setFilteredTests(filtered);
    }
  }, [testData, dateRange, projectFilter, selectedCategories, setFilteredTests]);

  // Build a synthetic TestData from filteredTests so AI analyses honor the selected project/filters
  const filteredTestData: TestData | null = useMemo(() => {
    if (!testData || !filteredTests || filteredTests.length === 0) return null;
    const passed = filteredTests.filter(t => t.status === 'passed').length;
    const failed = filteredTests.filter(t => t.status === 'failed').length;
    const broken = filteredTests.filter(t => t.status === 'broken').length;
    const skipped = filteredTests.filter(t => t.status === 'skipped').length;
    const flaky = filteredTests.filter(t => t.flaky).length;
    const retried = filteredTests.filter(t => (t.retryCount || 0) > 0).length;
    const dur = filteredTests.reduce((s, t) => s + (t.duration || 0), 0);
    const threads = new Set(filteredTests.map(t => t.threadId).filter(Boolean));
    const times = filteredTests.map(t => t.time?.start || 0).filter(Boolean);
    return {
      ...testData,
      tests: filteredTests,
      totalTests: filteredTests.length,
      passedTests: passed,
      failedTests: failed,
      brokenTests: broken,
      skippedTests: skipped,
      flakyTests: flaky,
      retriedTests: retried,
      totalDuration: dur,
      threadCount: threads.size,
      dateRange: {
        earliest: times.length ? new Date(Math.min(...times)) : testData.dateRange.earliest,
        latest: times.length ? new Date(Math.max(...times)) : testData.dateRange.latest,
      },
    };
  }, [filteredTests, testData]);

  const handleGenerateReadiness = async () => {
    if (!configured || !filteredTestData) return;
    setLoadingReadiness(true);
    try {
      const result = await service.generateReleaseReadiness(filteredTestData);
      setReleaseReadiness(result);
    } catch (e) { console.error(e); }
    finally { setLoadingReadiness(false); }
  };

  const handleGenerateDigest = async () => {
    if (!configured || !filteredTestData) return;
    setLoadingDigest(true);
    try {
      const result = await service.generateDailyDigest(filteredTestData);
      setDailyDigest(result);
    } catch (e) { console.error(e); }
    finally { setLoadingDigest(false); }
  };

  // Quick stats from filtered test data
  const filteredTotal = filteredTests?.length ?? 0;
  const filteredPassed = filteredTests?.filter(t => t.status === 'passed').length ?? 0;
  const filteredFailed = filteredTests?.filter(t => t.status === 'failed').length ?? 0;
  const filteredFlaky = filteredTests?.filter(t => t.flaky).length ?? 0;
  const filteredDuration = filteredTests?.reduce((sum, t) => sum + (t.duration || 0), 0) ?? 0;
  const passRate = filteredTotal > 0 ? ((filteredPassed / filteredTotal) * 100).toFixed(1) : '—';
  const failedCount = filteredFailed;
  const flakyCount = filteredFlaky;
  const totalDuration = filteredTotal > 0 ? `${(filteredDuration / 1000).toFixed(1)}s` : '—';

  const VerdictIcon = releaseReadiness?.verdict === 'ship-it' ? ShieldCheck : releaseReadiness?.verdict === 'caution' ? ShieldAlert : releaseReadiness?.verdict === 'hold' ? ShieldX : Shield;
  const verdictColor = releaseReadiness?.verdict === 'ship-it' ? 'text-emerald-500' : releaseReadiness?.verdict === 'caution' ? 'text-amber-500' : 'text-red-500';

  return (
    <div className="space-y-8">
      {/* Header + Filters — single row like Observability Hub */}
      <motion.div {...fadeUp}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
              <Sparkles className="h-6 w-6 text-violet-500" />
              AI Command Center
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Powered by GitHub Copilot — Your test intelligence hub
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!configured && (
              <Button variant="outline" size="sm" onClick={() => navigate('/AI/settings')} className="rounded-xl border-amber-500/30 text-amber-600 hover:bg-amber-500/10">
                <AlertTriangle className="h-4 w-4 mr-2" /> Configure Copilot
              </Button>
            )}
            <ObservabilityFilterBar />
          </div>
        </div>
      </motion.div>

      {/* Quick Stats Row */}
      <motion.div {...fadeUp} transition={{ delay: 0.1 }} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Pass Rate', value: `${passRate}%`, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
          { label: 'Failed', value: String(failedCount), icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-500/10' },
          { label: 'Flaky', value: String(flakyCount), icon: Zap, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Duration', value: totalDuration, icon: Clock, color: 'text-blue-500', bg: 'bg-blue-500/10' },
        ].map((stat, i) => (
          <div key={i} className="p-4 rounded-xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</span>
              <div className={cn('p-1.5 rounded-lg', stat.bg)}><stat.icon className={cn('h-3.5 w-3.5', stat.color)} /></div>
            </div>
            <div className="text-2xl font-bold text-zinc-900 dark:text-white">{stat.value}</div>
          </div>
        ))}
      </motion.div>

      {/* Main Grid: Release Readiness + Daily Digest */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Release Readiness */}
        <motion.div {...fadeUp} transition={{ delay: 0.2 }} className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden">
          <div className="p-6 border-b border-zinc-200/50 dark:border-zinc-800/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 flex items-center justify-center">
                <Shield className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white">Release Readiness</h3>
                <p className="text-xs text-zinc-500">AI-powered release assessment</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleGenerateReadiness}
              disabled={loadingReadiness || !configured || !filteredTestData}
              className="rounded-lg"
            >
              {loadingReadiness ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Generate'}
            </Button>
          </div>

          <div className="p-6">
            {releaseReadiness ? (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <div className="relative h-20 w-20">
                    <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                      <path d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-200 dark:text-zinc-800" />
                      <path d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" strokeWidth="2.5" strokeDasharray={`${releaseReadiness.score}, 100`} strokeLinecap="round" className={verdictColor} stroke="currentColor" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-zinc-900 dark:text-white">{releaseReadiness.score}</span>
                    </div>
                  </div>
                  <div>
                    <div className={cn('flex items-center gap-2 text-lg font-semibold', verdictColor)}>
                      <VerdictIcon className="h-5 w-5" />
                      {releaseReadiness.verdict === 'ship-it' ? 'Ship It!' : releaseReadiness.verdict === 'caution' ? 'Proceed with Caution' : 'Hold Release'}
                    </div>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">{releaseReadiness.summary.substring(0, 150)}...</p>
                  </div>
                </div>

                {releaseReadiness.breakdown.map((b, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-600 dark:text-zinc-400">{b.category}</span>
                      <span className="font-medium text-zinc-900 dark:text-white">{b.score}%</span>
                    </div>
                    <Progress value={b.score} className="h-1.5" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Shield className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mb-4" />
                <p className="text-sm text-zinc-500">Click Generate to assess release readiness</p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Daily Digest */}
        <motion.div {...fadeUp} transition={{ delay: 0.3 }} className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden flex flex-col max-h-[600px]">
          <div className="p-6 border-b border-zinc-200/50 dark:border-zinc-800/50 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                <Newspaper className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white">Daily Digest</h3>
                <p className="text-xs text-zinc-500">AI-generated test health summary</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleGenerateDigest}
              disabled={loadingDigest || !configured || !filteredTestData}
              className="rounded-lg"
            >
              {loadingDigest ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Generate'}
            </Button>
          </div>

          <div className="p-6 overflow-y-auto flex-1 min-h-0">
            {dailyDigest ? (
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-zinc-900 dark:text-white">{dailyDigest.headline}</h4>
                {dailyDigest.sections.map((section, i) => (
                  <div key={i} className="p-3 rounded-lg bg-zinc-50/50 dark:bg-zinc-800/30 border border-zinc-200/30 dark:border-zinc-700/30">
                    <div className="flex items-center gap-2 mb-1">
                      <span>{section.icon}</span>
                      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{section.title}</span>
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">{section.content}</p>
                    {section.metric && (
                      <div className="mt-2 text-xs font-medium text-violet-600 dark:text-violet-400">
                        {section.metric.label}: {section.metric.value}
                      </div>
                    )}
                  </div>
                ))}
                {dailyDigest.actionItems.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">Action Items</h5>
                    {dailyDigest.actionItems.slice(0, 3).map((item, i) => (
                      <div key={i} className="flex items-start gap-2 py-1.5">
                        <span className={cn('text-xs font-bold px-1.5 py-0.5 rounded', item.priority === 'critical' || item.priority === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400')}>
                          {item.priority.toUpperCase()}
                        </span>
                        <span className="text-sm text-zinc-700 dark:text-zinc-300">{item.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Newspaper className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mb-4" />
                <p className="text-sm text-zinc-500">Click Generate for today's digest</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div {...fadeUp} transition={{ delay: 0.4 }}>
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Chat with AI', desc: 'Ask questions about your tests', icon: MessageSquare, href: '/AI/chat', color: 'from-violet-500/20 to-purple-500/20', iconColor: 'text-violet-500' },
            { label: 'Run AI Agents', desc: '4 specialized analysis bots', icon: Bot, href: '/AI/agents', color: 'from-rose-500/20 to-pink-500/20', iconColor: 'text-rose-500' },
            { label: 'Query Data', desc: 'Natural language queries', icon: Brain, href: '/AI/insights', color: 'from-blue-500/20 to-cyan-500/20', iconColor: 'text-blue-500' },
            { label: 'View Usage', desc: 'Token usage analytics', icon: Activity, href: '/AI/usage', color: 'from-emerald-500/20 to-teal-500/20', iconColor: 'text-emerald-500' },
          ].map((action, i) => (
            <button
              key={i}
              onClick={() => navigate(action.href)}
              className="flex items-start gap-4 p-4 rounded-xl bg-white/40 dark:bg-zinc-900/40 hover:bg-white/60 dark:hover:bg-zinc-800/60 border border-white/20 dark:border-white/5 hover:border-violet-500/20 transition-all duration-200 text-left group"
            >
              <div className={cn('p-2.5 rounded-xl bg-gradient-to-br', action.color, 'group-hover:scale-110 transition-transform')}>
                <action.icon className={cn('h-5 w-5', action.iconColor)} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-zinc-900 dark:text-white">{action.label}</h4>
                  <ArrowRight className="h-4 w-4 text-zinc-400 group-hover:text-violet-500 group-hover:translate-x-1 transition-all" />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{action.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Recent Analyses */}
      {recentAnalyses.length > 0 && (
        <motion.div {...fadeUp} transition={{ delay: 0.5 }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Recent Analyses</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/AI/history')} className="text-xs text-violet-600 hover:text-violet-700">
              View All <ArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </div>
          <div className="space-y-2">
            {recentAnalyses.map((analysis, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl bg-white/30 dark:bg-zinc-900/30 border border-white/10 dark:border-white/5">
                <Bot className={cn('h-4 w-4', analysis.severity === 'critical' ? 'text-red-500' : analysis.severity === 'warning' ? 'text-amber-500' : 'text-blue-500')} />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 truncate block">{analysis.agentName}</span>
                </div>
                <span className="text-xs text-zinc-500">{analysis.completedAt ? new Date(analysis.completedAt).toLocaleDateString() : ''}</span>
                <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', analysis.severity === 'critical' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : analysis.severity === 'warning' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400')}>
                  {analysis.severity}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default AIHubDashboard;
