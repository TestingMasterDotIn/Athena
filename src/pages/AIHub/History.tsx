import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIChatSession, AIAgentReport } from '@/services/ai/aiHubTypes';
import {
  History, MessageSquare, Bot, Trash2,
  Clock, ChevronRight, Search, Calendar, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const AIHistory = () => {
  const service = getAIHubService();
  const [sessions, setSessions] = useState<AIChatSession[]>([]);
  const [analyses, setAnalyses] = useState<AIAgentReport[]>([]);
  const [tab, setTab] = useState<'chats' | 'analyses'>('chats');
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setSessions(service.getSessions());
    setAnalyses(service.getAnalysisHistory());
  }, []);

  const filteredSessions = useMemo(() => {
    if (!searchTerm) return sessions;
    const lower = searchTerm.toLowerCase();
    return sessions.filter(s => s.title.toLowerCase().includes(lower) || s.messages.some(m => m.content.toLowerCase().includes(lower)));
  }, [sessions, searchTerm]);

  const filteredAnalyses = useMemo(() => {
    if (!searchTerm) return analyses;
    const lower = searchTerm.toLowerCase();
    return analyses.filter(a => a.agentName.toLowerCase().includes(lower) || a.summary.toLowerCase().includes(lower));
  }, [analyses, searchTerm]);

  const handleDeleteSession = (id: string) => {
    service.deleteSession(id);
    setSessions(service.getSessions());
    if (expandedSession === id) setExpandedSession(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
          <History className="h-6 w-6 text-violet-500" />
          History
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Your past conversations and analysis reports
        </p>
      </motion.div>

      {/* Search + Tabs */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search history..."
            className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-white/30 dark:border-white/10 text-zinc-900 dark:text-white placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="h-4 w-4 text-zinc-400" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          {[
            { id: 'chats' as const, label: 'Conversations', icon: MessageSquare, count: sessions.length },
            { id: 'analyses' as const, label: 'Analyses', icon: Bot, count: analyses.length },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all',
                tab === t.id
                  ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20'
                  : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 border border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800'
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              <span className="text-xs bg-zinc-200 dark:bg-zinc-700 px-1.5 py-0.5 rounded-full">{t.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Sessions */}
      {tab === 'chats' && (
        <div className="space-y-3">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-16">
              <MessageSquare className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-4" />
              <p className="text-sm text-zinc-500">No conversations yet. Start chatting to see history.</p>
            </div>
          ) : (
            filteredSessions.map(session => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm overflow-hidden"
              >
                <div
                  className="p-4 flex items-center gap-4 cursor-pointer hover:bg-white/30 dark:hover:bg-zinc-800/30 transition-colors"
                  onClick={() => setExpandedSession(expandedSession === session.id ? null : session.id)}
                >
                  <div className="p-2 rounded-lg bg-violet-500/10">
                    <MessageSquare className="h-4 w-4 text-violet-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">{session.title}</h4>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-zinc-500 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(session.updatedAt).toLocaleDateString()}
                      </span>
                      <span className="text-xs text-zinc-500">{session.messages.length} messages</span>
                    </div>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); handleDeleteSession(session.id); }}
                    className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/20 text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <ChevronRight className={cn('h-4 w-4 text-zinc-400 transition-transform', expandedSession === session.id && 'rotate-90')} />
                </div>

                {expandedSession === session.id && (
                  <div className="border-t border-zinc-200/30 dark:border-zinc-800/30 p-4 max-h-80 overflow-y-auto space-y-3">
                    {session.messages.map((msg, i) => (
                      <div key={i} className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                        <div className={cn(
                          'max-w-[80%] p-3 rounded-xl text-sm',
                          msg.role === 'user'
                            ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                            : 'bg-violet-50 dark:bg-violet-900/10 text-zinc-700 dark:text-zinc-300 border border-violet-200/30 dark:border-violet-800/30'
                        )}>
                          <div className="whitespace-pre-wrap">{msg.content.substring(0, 500)}{msg.content.length > 500 ? '...' : ''}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Analysis Reports */}
      {tab === 'analyses' && (
        <div className="space-y-3">
          {filteredAnalyses.length === 0 ? (
            <div className="text-center py-16">
              <Bot className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-4" />
              <p className="text-sm text-zinc-500">No analysis reports yet. Run an AI agent to see reports.</p>
            </div>
          ) : (
            filteredAnalyses.map((report, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-4 rounded-xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm"
              >
                <div className="flex items-start gap-4">
                  <div className={cn('p-2 rounded-lg',
                    report.severity === 'critical' ? 'bg-red-500/10' : report.severity === 'warning' ? 'bg-amber-500/10' : 'bg-blue-500/10'
                  )}>
                    <Bot className={cn('h-4 w-4',
                      report.severity === 'critical' ? 'text-red-500' : report.severity === 'warning' ? 'text-amber-500' : 'text-blue-500'
                    )} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{report.agentName}</h4>
                      <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase',
                        report.severity === 'critical' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : report.severity === 'warning' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                      )}>
                        {report.severity}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2">{report.summary}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-zinc-500">
                      <span>{report.findings.length} findings</span>
                      <span>{report.recommendations.length} recommendations</span>
                      {report.completedAt && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(report.completedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AIHistory;
