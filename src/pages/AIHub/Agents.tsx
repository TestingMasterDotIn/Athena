import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useData } from '@/context/DataContext';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIAgentReport } from '@/services/ai/aiHubTypes';
import { renderContent, renderInline, stripMarkdown } from '@/components/MarkdownRenderer';
import {
  Bot, Stethoscope, Gauge, Zap, Shield,
  Play, RefreshCw, ChevronDown, ChevronUp,
  AlertTriangle, CheckCircle2, Info, XCircle,
  Sparkles, ArrowRight, FileText, Clock, Copy, Check
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AgentConfig {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgGradient: string;
  borderColor: string;
  runner: (testData: any) => Promise<AIAgentReport>;
}

const AIAgents = () => {
  const { testData } = useData();
  const { configured } = useCopilotStatus();
  const service = getAIHubService();

  const [reports, setReports] = useState<Record<string, AIAgentReport>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showFullAnalysis, setShowFullAnalysis] = useState<Set<string>>(new Set());
  const [runAllLoading, setRunAllLoading] = useState(false);
  const [copiedAgent, setCopiedAgent] = useState<string | null>(null);

  const toggleExpand = useCallback((id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleFullAnalysis = useCallback((id: string) => {
    setShowFullAnalysis(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const copyReport = useCallback((agentId: string, report: AIAgentReport) => {
    const text = report.rawMarkdown || report.summary;
    navigator.clipboard.writeText(text);
    setCopiedAgent(agentId);
    setTimeout(() => setCopiedAgent(null), 2000);
  }, []);

  const agents: AgentConfig[] = [
    {
      id: 'failure-doctor',
      name: 'Failure Doctor',
      description: 'Diagnoses test failures, identifies root causes, and prescribes fixes.',
      icon: Stethoscope,
      color: 'text-red-500',
      bgGradient: 'from-red-500/10 to-rose-500/10',
      borderColor: 'border-red-500/20 hover:border-red-500/40',
      runner: (td) => service.runFailureDoctorAgent(td),
    },
    {
      id: 'performance-tuner',
      name: 'Performance Tuner',
      description: 'Analyzes execution times, finds bottlenecks, and suggests optimizations.',
      icon: Gauge,
      color: 'text-amber-500',
      bgGradient: 'from-amber-500/10 to-orange-500/10',
      borderColor: 'border-amber-500/20 hover:border-amber-500/40',
      runner: (td) => service.runPerformanceTunerAgent(td),
    },
    {
      id: 'flaky-hunter',
      name: 'Flaky Hunter',
      description: 'Tracks flaky tests, analyzes inconsistency patterns, and recommends fixes.',
      icon: Zap,
      color: 'text-blue-500',
      bgGradient: 'from-blue-500/10 to-cyan-500/10',
      borderColor: 'border-blue-500/20 hover:border-blue-500/40',
      runner: (td) => service.runFlakyHunterAgent(td),
    },
    {
      id: 'release-gatekeeper',
      name: 'Release Gatekeeper',
      description: 'Evaluates test health and provides go/no-go release recommendation.',
      icon: Shield,
      color: 'text-emerald-500',
      bgGradient: 'from-emerald-500/10 to-teal-500/10',
      borderColor: 'border-emerald-500/20 hover:border-emerald-500/40',
      runner: (td) => service.runReleaseGatekeeperAgent(td),
    },
  ];

  const runAgent = async (agent: AgentConfig) => {
    if (!configured || !testData) return;
    setLoading(prev => ({ ...prev, [agent.id]: true }));
    try {
      const report = await agent.runner(testData);
      setReports(prev => ({ ...prev, [agent.id]: report }));
      setExpanded(prev => new Set(prev).add(agent.id));
    } catch (e) {
      console.error(`Agent ${agent.id} error:`, e);
    } finally {
      setLoading(prev => ({ ...prev, [agent.id]: false }));
    }
  };

  const runAllAgents = async () => {
    if (!configured || !testData) return;
    setRunAllLoading(true);
    const loadingState: Record<string, boolean> = {};
    agents.forEach(a => loadingState[a.id] = true);
    setLoading(loadingState);

    try {
      const results = await Promise.allSettled(agents.map(a => a.runner(testData)));
      const newReports: Record<string, AIAgentReport> = {};
      const expandIds = new Set<string>();
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') {
          newReports[agents[i].id] = result.value;
          expandIds.add(agents[i].id);
        }
      });
      setReports(prev => ({ ...prev, ...newReports }));
      setExpanded(expandIds);
    } catch (e) {
      console.error('Run all agents error:', e);
    } finally {
      setLoading({});
      setRunAllLoading(false);
    }
  };

  const collapseAll = () => setExpanded(new Set());
  const expandAll = () => {
    const ids = agents.filter(a => reports[a.id]).map(a => a.id);
    setExpanded(new Set(ids));
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'info': return <Info className="h-4 w-4 text-blue-500" />;
      default: return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-500/10 border-red-500/20';
      case 'warning': return 'bg-amber-500/10 border-amber-500/20';
      case 'info': return 'bg-blue-500/10 border-blue-500/20';
      default: return 'bg-emerald-500/10 border-emerald-500/20';
    }
  };

  const completedCount = agents.filter(a => reports[a.id]).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
              <Bot className="h-6 w-6 text-violet-500" />
              AI Agents
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {completedCount > 0
                ? `${completedCount} of ${agents.length} agents completed`
                : '4 specialized bots analyze your tests from different angles'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {completedCount > 0 && (
              <>
                <Button variant="outline" size="sm" className="rounded-lg text-xs" onClick={expanded.size > 0 ? collapseAll : expandAll}>
                  {expanded.size > 0 ? <ChevronUp className="h-3.5 w-3.5 mr-1.5" /> : <ChevronDown className="h-3.5 w-3.5 mr-1.5" />}
                  {expanded.size > 0 ? 'Collapse All' : 'Expand All'}
                </Button>
              </>
            )}
            <Button
              onClick={runAllAgents}
              disabled={runAllLoading || !configured || !testData}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white shadow-lg shadow-violet-500/25"
            >
              {runAllLoading ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
              {completedCount > 0 ? 'Re-run All' : 'Run All Agents'}
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Agent Cards */}
      <div className="space-y-4">
        {agents.map((agent, i) => {
          const report = reports[agent.id];
          const isLoading = loading[agent.id];
          const isExpanded = expanded.has(agent.id);
          const isFullAnalysis = showFullAnalysis.has(agent.id);
          const isCopied = copiedAgent === agent.id;

          return (
            <motion.div
              key={agent.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn(
                'rounded-2xl bg-white/60 dark:bg-zinc-900/60 border backdrop-blur-sm overflow-hidden transition-all duration-300',
                agent.borderColor,
                isExpanded && 'ring-1 ring-zinc-200/60 dark:ring-zinc-700/40'
              )}
            >
              {/* Agent Header — clickable to expand */}
              <div
                className={cn(
                  'p-5 flex items-center justify-between cursor-pointer group transition-colors',
                  report && 'hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30'
                )}
                onClick={() => report && toggleExpand(agent.id)}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className={cn('p-2.5 rounded-xl bg-gradient-to-br flex-shrink-0', agent.bgGradient)}>
                    <agent.icon className={cn('h-5 w-5', agent.color)} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-semibold text-zinc-900 dark:text-white text-[15px]">{agent.name}</h3>
                      {report && (
                        <span className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border',
                          getSeverityBg(report.severity),
                          report.severity === 'critical' ? 'text-red-700 dark:text-red-400'
                            : report.severity === 'warning' ? 'text-amber-700 dark:text-amber-400'
                              : report.severity === 'info' ? 'text-blue-700 dark:text-blue-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                        )}>
                          {report.severity}
                        </span>
                      )}
                      {isLoading && (
                        <span className="flex items-center gap-1.5 text-xs text-violet-500 font-medium">
                          <RefreshCw className="h-3 w-3 animate-spin" /> Analyzing...
                        </span>
                      )}
                    </div>
                    {/* Preview line when collapsed */}
                    {report && !isExpanded ? (
                      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                        {stripMarkdown(report.summary).substring(0, 120)}
                        {report.findings.length > 0 && (
                          <span className="text-zinc-400 dark:text-zinc-500"> · {report.findings.length} findings</span>
                        )}
                      </p>
                    ) : !report ? (
                      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{agent.description}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                  {report && (
                    <button
                      onClick={() => copyReport(agent.id, report)}
                      className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      title="Copy report"
                    >
                      {isCopied
                        ? <Check className="h-4 w-4 text-emerald-500" />
                        : <Copy className="h-4 w-4 text-zinc-400" />}
                    </button>
                  )}
                  {report && (
                    <button
                      onClick={() => toggleExpand(agent.id)}
                      className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4 text-zinc-500" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
                    </button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => runAgent(agent)}
                    disabled={isLoading || !configured || !testData}
                    className="rounded-lg"
                  >
                    {isLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              {/* Loading progress bar */}
              {isLoading && (
                <div className="px-5 pb-3">
                  <div className="h-1 w-full rounded-full bg-zinc-200/50 dark:bg-zinc-700/30 overflow-hidden">
                    <motion.div
                      className={cn('h-full rounded-full bg-gradient-to-r', agent.bgGradient)}
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: 15, ease: 'linear' }}
                    />
                  </div>
                </div>
              )}

              {/* Expanded Report Content */}
              <AnimatePresence>
                {report && isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-6 space-y-5 border-t border-zinc-200/50 dark:border-zinc-800/50 pt-5">
                      {/* Summary rendered as markdown */}
                      <div className="p-4 rounded-xl bg-zinc-50/80 dark:bg-zinc-800/40 border border-zinc-200/40 dark:border-zinc-700/30">
                        <div className="flex items-center gap-2 mb-3">
                          {getSeverityIcon(report.severity)}
                          <span className={cn('text-xs font-bold uppercase tracking-wider',
                            report.severity === 'critical' ? 'text-red-500' : report.severity === 'warning' ? 'text-amber-500'
                              : report.severity === 'info' ? 'text-blue-500' : 'text-emerald-500'
                          )}>
                            {report.severity} severity
                          </span>
                          {report.confidence !== undefined && (
                            <span className="text-xs text-zinc-400 ml-auto">{Math.round(report.confidence * 100)}% confidence</span>
                          )}
                        </div>
                        <div className="prose-sm max-w-none">
                          {renderContent(report.summary)}
                        </div>
                      </div>

                      {/* Findings */}
                      {report.findings.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Findings ({report.findings.length})
                          </h4>
                          {report.findings.map((finding, fi) => (
                            <div key={fi} className="p-3.5 rounded-xl bg-zinc-50/50 dark:bg-zinc-800/30 border border-zinc-200/30 dark:border-zinc-700/30">
                              <div className="flex items-start gap-2.5">
                                {getSeverityIcon(finding.severity)}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{renderInline(finding.title)}</span>
                                    <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase',
                                      finding.severity === 'critical' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                        : finding.severity === 'warning' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                          : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                    )}>
                                      {finding.category}
                                    </span>
                                  </div>
                                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">{renderInline(finding.description)}</p>
                                  {finding.impact && (
                                    <p className="text-xs text-zinc-500 mt-1.5">
                                      <span className="font-medium">Impact:</span> {renderInline(finding.impact)}
                                    </p>
                                  )}
                                  {finding.suggestion && (
                                    <p className="text-xs text-violet-600 dark:text-violet-400 mt-1.5 flex items-start gap-1">
                                      <ArrowRight className="h-3 w-3 mt-0.5 flex-shrink-0" /> {renderInline(finding.suggestion)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Recommendations */}
                      {report.recommendations.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Recommendations ({report.recommendations.length})
                          </h4>
                          {report.recommendations.map((rec, ri) => (
                            <div key={ri} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-zinc-50/50 dark:hover:bg-zinc-800/20 transition-colors">
                              <CheckCircle2 className={cn('h-4 w-4 mt-0.5 flex-shrink-0', agent.color)} />
                              <span className="text-sm text-zinc-700 dark:text-zinc-300">{renderInline(rec)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Full Analysis (rawMarkdown) toggle */}
                      {report.rawMarkdown && (
                        <div className="space-y-3">
                          <button
                            onClick={() => toggleFullAnalysis(agent.id)}
                            className="flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors uppercase tracking-wider"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {isFullAnalysis ? 'Hide' : 'Show'} Full Analysis
                            {isFullAnalysis ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          </button>
                          <AnimatePresence>
                            {isFullAnalysis && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="overflow-hidden"
                              >
                                <div className="p-5 rounded-xl bg-zinc-50/80 dark:bg-zinc-800/40 border border-zinc-200/40 dark:border-zinc-700/30 max-h-[600px] overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
                                  <div className="prose-sm max-w-none">
                                    {renderContent(report.rawMarkdown)}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      {/* Duration footer */}
                      <div className="flex items-center gap-4 text-xs text-zinc-400 pt-3 border-t border-zinc-200/30 dark:border-zinc-700/30">
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3 w-3" />
                          {((report.duration || 0) / 1000).toFixed(1)}s
                        </span>
                        {report.completedAt && (
                          <span>{new Date(report.completedAt).toLocaleTimeString()}</span>
                        )}
                        <span className="ml-auto">{report.findings.length} findings · {report.recommendations.length} recommendations</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Not connected banner */}
      {!configured && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            GitHub Copilot is not connected. Configure it in Settings to run AI agents.
          </p>
        </div>
      )}

      {/* No data banner */}
      {!testData && configured && (
        <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-4 flex items-center gap-3">
          <Info className="h-5 w-5 text-blue-500 flex-shrink-0" />
          <p className="text-sm text-blue-700 dark:text-blue-300">
            No test data loaded. Upload test results to enable AI analysis.
          </p>
        </div>
      )}
    </div>
  );
};

export default AIAgents;
