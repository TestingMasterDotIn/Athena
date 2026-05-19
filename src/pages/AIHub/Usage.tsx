import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIUsageRecord } from '@/services/ai/aiHubTypes';
import {
  Activity, Coins, Clock, MessageSquare,
  BarChart3, TrendingUp, Trash2, Calendar,
  Zap, RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const AIUsage = () => {
  const service = getAIHubService();
  const [records, setRecords] = useState<AIUsageRecord[]>([]);
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month' | 'all'>('week');

  useEffect(() => {
    setRecords(service.getUsageRecords());
  }, []);

  const filteredRecords = useMemo(() => {
    const now = Date.now();
    const ranges: Record<string, number> = {
      today: 24 * 60 * 60 * 1000,
      week: 7 * 24 * 60 * 60 * 1000,
      month: 30 * 24 * 60 * 60 * 1000,
      all: Infinity,
    };
    const cutoff = now - ranges[timeRange];
    return records.filter(r => new Date(r.timestamp).getTime() > cutoff);
  }, [records, timeRange]);

  const stats = useMemo(() => {
    const totalTokens = filteredRecords.reduce((sum, r) => sum + r.promptTokens + r.completionTokens, 0);
    const totalDuration = filteredRecords.reduce((sum, r) => sum + r.duration, 0);
    const totalSessions = filteredRecords.length;
    const featureCounts: Record<string, number> = {};
    filteredRecords.forEach(r => {
      featureCounts[r.feature] = (featureCounts[r.feature] || 0) + 1;
    });
    const avgDuration = totalSessions > 0 ? totalDuration / totalSessions : 0;
    const promptTokens = filteredRecords.reduce((sum, r) => sum + r.promptTokens, 0);
    const completionTokens = filteredRecords.reduce((sum, r) => sum + r.completionTokens, 0);
    return { totalTokens, totalDuration, totalSessions, featureCounts, avgDuration, promptTokens, completionTokens };
  }, [filteredRecords]);

  // Simple bar chart data - usage by day
  const dailyUsage = useMemo(() => {
    const days: Record<string, { tokens: number; calls: number }> = {};
    filteredRecords.forEach(r => {
      const date = new Date(r.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (!days[date]) days[date] = { tokens: 0, calls: 0 };
      days[date].tokens += r.promptTokens + r.completionTokens;
      days[date].calls += 1;
    });
    return Object.entries(days).slice(-14).map(([date, data]) => ({ date, ...data }));
  }, [filteredRecords]);

  const maxTokens = Math.max(...dailyUsage.map(d => d.tokens), 1);

  const handleClear = () => {
    service.clearUsageRecords();
    setRecords([]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
              <Activity className="h-6 w-6 text-violet-500" />
              AI Usage Analytics
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Track your AI token consumption and feature usage
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-0.5">
              {(['today', 'week', 'month', 'all'] as const).map(range => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded-lg transition-all capitalize',
                    timeRange === range ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  )}
                >
                  {range}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={handleClear} className="rounded-lg text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20">
              <Trash2 className="h-3 w-3 mr-1" /> Clear
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Tokens', value: stats.totalTokens.toLocaleString(), icon: Coins, color: 'text-violet-500', bg: 'bg-violet-500/10' },
          { label: 'API Calls', value: String(stats.totalSessions), icon: Zap, color: 'text-blue-500', bg: 'bg-blue-500/10' },
          { label: 'Avg Duration', value: `${(stats.avgDuration / 1000).toFixed(1)}s`, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Features Used', value: String(Object.keys(stats.featureCounts).length), icon: BarChart3, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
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

      {/* Token Breakdown */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="grid md:grid-cols-2 gap-6">
        {/* Token Distribution */}
        <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm p-6">
          <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-4 flex items-center gap-2">
            <Coins className="h-4 w-4 text-violet-500" /> Token Distribution
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-zinc-600 dark:text-zinc-400">Prompt Tokens</span>
                <span className="font-medium text-zinc-900 dark:text-white">{stats.promptTokens.toLocaleString()}</span>
              </div>
              <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${stats.totalTokens > 0 ? (stats.promptTokens / stats.totalTokens) * 100 : 0}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-zinc-600 dark:text-zinc-400">Completion Tokens</span>
                <span className="font-medium text-zinc-900 dark:text-white">{stats.completionTokens.toLocaleString()}</span>
              </div>
              <div className="h-2.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-fuchsia-500 rounded-full transition-all" style={{ width: `${stats.totalTokens > 0 ? (stats.completionTokens / stats.totalTokens) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Feature Usage */}
        <div className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm p-6">
          <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-violet-500" /> Feature Usage
          </h3>
          <div className="space-y-2">
            {Object.entries(stats.featureCounts)
              .sort(([, a], [, b]) => b - a)
              .map(([feature, count]) => (
                <div key={feature} className="flex items-center gap-3">
                  <span className="text-sm text-zinc-600 dark:text-zinc-400 flex-1 truncate capitalize">{feature.replace(/-/g, ' ')}</span>
                  <div className="w-24 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full" style={{ width: `${(count / stats.totalSessions) * 100}%` }} />
                  </div>
                  <span className="text-xs font-medium text-zinc-500 w-8 text-right">{count}</span>
                </div>
              ))}
            {Object.keys(stats.featureCounts).length === 0 && (
              <p className="text-sm text-zinc-500 text-center py-4">No usage data yet</p>
            )}
          </div>
        </div>
      </motion.div>

      {/* Daily Usage Chart (CSS bars) */}
      {dailyUsage.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm p-6">
          <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-6 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-violet-500" /> Daily Token Usage
          </h3>
          <div className="flex items-end gap-2 h-40">
            {dailyUsage.map((day, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                <div className="text-[10px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  {day.tokens.toLocaleString()}
                </div>
                <div
                  className="w-full bg-gradient-to-t from-violet-500 to-fuchsia-500 rounded-t-md transition-all duration-300 hover:opacity-80 min-h-[4px]"
                  style={{ height: `${(day.tokens / maxTokens) * 100}%` }}
                />
                <span className="text-[10px] text-zinc-500 truncate max-w-full">{day.date}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Recent Records */}
      {filteredRecords.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden">
          <div className="p-4 border-b border-zinc-200/50 dark:border-zinc-800/50">
            <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-violet-500" /> Recent API Calls
            </h3>
          </div>
          <div className="divide-y divide-zinc-200/30 dark:divide-zinc-800/30 max-h-60 overflow-y-auto">
            {filteredRecords.slice(0, 30).map((record, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-4 text-sm">
                <span className="text-xs text-zinc-400 w-20 truncate capitalize">{record.feature.replace(/-/g, ' ')}</span>
                <span className="text-xs text-zinc-500 flex-1">{(record.promptTokens + record.completionTokens).toLocaleString()} tokens</span>
                <span className="text-xs text-zinc-500">{(record.duration / 1000).toFixed(1)}s</span>
                <span className="text-xs text-zinc-400">{new Date(record.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Empty state */}
      {filteredRecords.length === 0 && (
        <div className="text-center py-16">
          <Activity className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-4" />
          <p className="text-sm text-zinc-500">No usage data for this time range. Start using AI features to see analytics.</p>
        </div>
      )}
    </div>
  );
};

export default AIUsage;
