import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  GitPullRequest,
  GitMerge,
  Clock,
  RefreshCw,
  XCircle,
  Loader2,
  ExternalLink,
  MessageSquare,
  CheckCircle2,
  XOctagon,
  ThumbsUp,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Search,
  GitMerge as MergeIcon,
} from 'lucide-react';
import {
  loadCICDSettings,
  fetchAllOpenPRs,
  fetchPRTestSummary,
  fetchPRReviews,
  type GitHubPullRequest,
  type GitHubTestSummary,
  type GitHubReview,
  relativeTime,
} from '@/services/cicd/githubService';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI, type AIPRMergeAdvice } from '@/services/ai/observabilityAIService';

type PRFilter = 'open' | 'draft' | 'all';

const PRStatusIcon: React.FC<{ pr: GitHubPullRequest }> = ({ pr }) => {
  if (pr.state === 'open' && !pr.draft)
    return <GitPullRequest className="h-4 w-4 text-green-500" />;
  if (pr.state === 'open' && pr.draft)
    return <GitPullRequest className="h-4 w-4 text-gray-400" />;
  if (pr.merged_at)
    return <GitMerge className="h-4 w-4 text-purple-500" />;
  return <GitPullRequest className="h-4 w-4 text-red-500" />;
};

const PRStateBadge: React.FC<{ pr: GitHubPullRequest }> = ({ pr }) => {
  if (pr.draft && pr.state === 'open')
    return <Badge className="bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400">Draft</Badge>;
  if (pr.state === 'open')
    return <Badge className="bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300">Open</Badge>;
  if (pr.merged_at)
    return <Badge className="bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300">Merged</Badge>;
  return <Badge className="bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300">Closed</Badge>;
};

const PullRequests: React.FC = () => {
  const navigate = useNavigate();
  const settings = loadCICDSettings();
  const isConfigured = !!settings.token && !!settings.owner && !!settings.repo;
  const { configured: copilotReady } = useCopilotStatus();

  const [allPrs, setAllPrs] = useState<GitHubPullRequest[]>([]);
  const [stateFilter, setStateFilter] = useState<PRFilter>('all');
  const [username, setUsername] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testSummaryMap, setTestSummaryMap] = useState<Record<number, GitHubTestSummary>>({});
  const [approvalsMap, setApprovalsMap] = useState<Record<number, number>>({});
  const [metaLoading, setMetaLoading] = useState(false);
  const [aiInsight, setAiInsight] = useState<AIPRMergeAdvice | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // All filtering and pagination are purely client-side against the full allPrs list.
  const filteredPrs = useMemo(() => allPrs.filter((pr) => {
    if (username.trim() && !pr.user.login.toLowerCase().includes(username.trim().toLowerCase())) return false;
    if (stateFilter === 'open' && pr.draft) return false;
    if (stateFilter === 'draft' && !pr.draft) return false;
    return true;
  }), [allPrs, username, stateFilter]);

  const displayedPrs = useMemo(
    () => filteredPrs.slice((page - 1) * perPage, page * perPage),
    [filteredPrs, page, perPage]
  );

  const loadMeta = useCallback(async (items: GitHubPullRequest[]) => {
    if (items.length === 0) return;
    setMetaLoading(true);
    const results = await Promise.allSettled(
      items.map(async (pr) => {
        const [testSummary, reviews] = await Promise.all([
          fetchPRTestSummary(pr.number, pr.body),
          fetchPRReviews(pr.number),
        ]);
        // Keep only each reviewer's latest review, then count APPROVALs.
        // This prevents double-counting when someone approves, new commits are
        // pushed, and they approve again (GitHub returns both as separate rows).
        const latestByReviewer = new Map<string, GitHubReview>();
        for (const r of reviews) {
          const login = r.user?.login;
          if (!login) continue;
          const existing = latestByReviewer.get(login);
          if (!existing || (r.submitted_at ?? '') > (existing.submitted_at ?? '')) {
            latestByReviewer.set(login, r);
          }
        }
        const approvals = Array.from(latestByReviewer.values()).filter(
          (r) => r.state === 'APPROVED'
        ).length;
        return { prNumber: pr.number, testSummary, approvals };
      })
    );
    setTestSummaryMap((prev) => {
      const next = { ...prev };
      for (const r of results)
        if (r.status === 'fulfilled') next[r.value.prNumber] = r.value.testSummary;
      return next;
    });
    setApprovalsMap((prev) => {
      const next = { ...prev };
      for (const r of results)
        if (r.status === 'fulfilled') next[r.value.prNumber] = r.value.approvals;
      return next;
    });
    setMetaLoading(false);
  }, []);

  // Fetch all open PRs once; all filtering/pagination is then client-side.
  const loadAll = useCallback(async () => {
    if (!isConfigured) return;
    setLoading(true);
    setError(null);
    setTestSummaryMap({});
    setApprovalsMap({});
    setAiInsight(null);
    setAiError(null);
    try {
      const res = await fetchAllOpenPRs();
      setAllPrs(res);
      setPage(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [isConfigured]);

  // Initial load (and re-load when configuration changes).
  useEffect(() => { loadAll(); }, [loadAll]);

  // Fetch CI / review meta for whichever PRs are currently visible.
  useEffect(() => { loadMeta(displayedPrs); }, [displayedPrs, loadMeta]);

  const handleAIAnalyze = async () => {
    setAiError(null);
    try {
      const ai = getObservabilityAI();
      const now = Date.now();
      const input = displayedPrs.map((pr) => {
        const tests = testSummaryMap[pr.number];
        const approvals = approvalsMap[pr.number] ?? 0;
        const ageDays = Math.max(0, Math.round((now - new Date(pr.created_at).getTime()) / 86_400_000));
        return {
          number: pr.number,
          title: pr.title,
          author: pr.user.login,
          ageDays,
          approvals,
          testsPassed: tests?.passed ?? 0,
          testsFailed: tests?.failed ?? 0,
          testSuites: tests?.suites ?? 0,
          reviewComments: pr.review_comments,
          draft: pr.draft,
        };
      });
      const result = await ai.analyzePRsMergeReadiness(input);
      setAiInsight(result);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'AI analysis failed. The Copilot proxy may be unavailable.');
    }
  };

  if (!isConfigured) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-6 text-center">
        <div className="p-5 rounded-2xl bg-orange-100 dark:bg-orange-900/30">
          <GitPullRequest className="h-12 w-12 text-orange-500" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Not configured</h3>
          <p className="text-gray-500 dark:text-gray-400 mt-2 max-w-md">
            Set <code className="font-mono text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">VITE_GITHUB_TOKEN</code>,{' '}
            <code className="font-mono text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">VITE_GITHUB_OWNER</code>, and{' '}
            <code className="font-mono text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">VITE_GITHUB_REPO</code>{' '}
            in your <code className="font-mono text-xs bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">.env</code> file and restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-3xl font-light text-gray-900 dark:text-white">Pull Requests</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {settings.owner}/{settings.repo} — browse and monitor pull request activity
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Username search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <Input
              placeholder="Filter by user…"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setPage(1); }}
              className="pl-8 h-9 w-44 text-sm bg-white dark:bg-slate-800"
            />
          </div>

          {/* Status filter */}
          <Select value={stateFilter} onValueChange={(v) => { setStateFilter(v as PRFilter); setPage(1); }}>
            <SelectTrigger className="w-32 bg-white dark:bg-slate-800">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="draft">Drafts</SelectItem>
            </SelectContent>
          </Select>

          {/* Per-page selector */}
          <Select value={String(perPage)} onValueChange={(v) => { setPerPage(Number(v)); setPage(1); }}>
            <SelectTrigger className="w-24 bg-white dark:bg-slate-800">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5">5 / page</SelectItem>
              <SelectItem value="10">10 / page</SelectItem>
              <SelectItem value="15">15 / page</SelectItem>
              <SelectItem value="20">20 / page</SelectItem>
            </SelectContent>
          </Select>



          {copilotReady && (
            <AIAnalyzeButton
              label="AI Merge Advice"
              disabled={displayedPrs.length === 0 || metaLoading}
              disabledTooltip={metaLoading ? 'Wait for CI data to load' : 'No PRs to analyze'}
              onAnalyze={handleAIAnalyze}
            />
          )}

          <Button variant="outline" size="sm"
            onClick={() => loadAll()}
            disabled={loading || metaLoading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading || metaLoading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* AI Insight Panel */}
      {aiInsight && (
        <AIInsightPanel
          title="AI Merge Readiness Analysis"
          content={aiInsight.summary}
          confidence={aiInsight.confidence}
          items={[
            ...aiInsight.readyToMerge.map(p => ({ label: `✅ #${p.number} ${p.title}`, value: p.reason })),
            ...aiInsight.needsAttention.map(p => ({ label: `⚠️ #${p.number} ${p.title}`, value: p.reason })),
            ...aiInsight.blocked.map(p => ({ label: `🚫 #${p.number} ${p.title}`, value: p.reason })),
          ]}
          itemsLabel="PR Recommendations"
          secondaryItems={aiInsight.actionItems}
          secondaryLabel="Action Items"
          onDismiss={() => setAiInsight(null)}
        />
      )}

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl border bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
          <XCircle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {aiError && (
        <div className="flex items-start gap-3 p-4 rounded-xl border bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">AI Merge Advice failed: </span>{aiError}
          </div>
          <button onClick={() => setAiError(null)} className="text-amber-500 hover:text-amber-700 dark:hover:text-amber-200 text-xs underline shrink-0">Dismiss</button>
        </div>
      )}

      {/* PR List */}
      <div className="rounded-2xl border border-gray-200/50 dark:border-gray-700/50 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl overflow-hidden">
        {/* Column headers */}
        <div className="grid grid-cols-[1fr_170px_110px_110px] gap-4 px-5 py-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-slate-800/50 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
          <div>Pull Request</div>
          <div>CI / Reviews</div>
          <div>Comments</div>
          <div>Updated</div>
        </div>

        {loading && displayedPrs.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 text-orange-400 animate-spin" />
          </div>
        ) : displayedPrs.length === 0 ? (
          <div className="text-center py-16 text-gray-400">No pull requests found.</div>
        ) : (
          displayedPrs.map((pr) => (
            <div
              key={pr.id}
              className="grid grid-cols-[1fr_170px_110px_110px] gap-4 px-5 py-4 border-b border-gray-100/70 dark:border-gray-800/70 hover:bg-gray-50/60 dark:hover:bg-slate-800/40 transition-colors items-start"
            >
              {/* PR info */}
              <div className="min-w-0 flex items-start gap-3">
                <PRStatusIcon pr={pr} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={pr.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-sm text-gray-900 dark:text-white hover:text-orange-600 dark:hover:text-orange-400 leading-snug"
                    >
                      {pr.title}
                    </a>
                    <PRStateBadge pr={pr} />
                    <a
                      href={pr.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-gray-400 hover:text-orange-500 flex items-center gap-0.5"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-xs text-gray-400">#{pr.number}</span>
                    <div className="flex items-center gap-1">
                      <div className="h-4 w-4 rounded-full bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white text-[8px] font-bold">
                        {(pr.user.login[0] ?? 'G').toUpperCase()}
                      </div>
                      <span className="text-xs text-gray-400">{pr.user.login}</span>
                    </div>
                    {pr.labels.map((l) => (
                      <span
                        key={l.name}
                        style={{ borderColor: `#${l.color}`, color: `#${l.color}` }}
                        className="text-[10px] border rounded-full px-1.5 py-0.5"
                      >
                        {l.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* CI / Reviews */}
              <div className="text-xs pt-0.5 space-y-1.5">
                {(() => {
                  const tests = testSummaryMap[pr.number];
                  const approvals = approvalsMap[pr.number];
                  return (
                    <>
                      {tests !== undefined ? (
                        tests.source === 'none' ? (
                          <span className="text-gray-400 italic">No test report</span>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap gap-1.5">
                              {tests.passed > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-green-600 dark:text-green-400 font-medium">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {tests.passed} passed
                                </span>
                              )}
                              {tests.failed > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-red-500 font-medium">
                                  <XOctagon className="h-3.5 w-3.5" />
                                  {tests.failed} failed
                                </span>
                              )}
                            </div>
                            <div className="text-gray-400 text-[10px]">{tests.suites} suite{tests.suites !== 1 ? 's' : ''}</div>
                          </div>
                        )
                      ) : metaLoading ? (
                        <span className="text-gray-300 dark:text-gray-600 italic text-[10px]">loading…</span>
                      ) : null}
                      {approvals !== undefined && (
                        <div className={`inline-flex items-center gap-1 font-medium ${
                          approvals > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'
                        }`}>
                          {approvals > 0 ? <ThumbsUp className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                          {approvals > 0 ? `${approvals} approval${approvals > 1 ? 's' : ''}` : 'No approvals'}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Open Comments */}
              <div className="text-xs pt-0.5 space-y-1">
                <div className={`flex items-center gap-1.5 font-medium ${
                  pr.review_comments > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400'
                }`}>
                  <MessageSquare className="h-3.5 w-3.5" />
                  {pr.review_comments > 0 ? `${pr.review_comments} review` : 'No review'}
                </div>
                {pr.comments > 0 && (
                  <div className="flex items-center gap-1.5 text-gray-400">
                    <MessageSquare className="h-3 w-3" />
                    {pr.comments} general
                  </div>
                )}
              </div>

              {/* Updated */}
              <div className="text-xs text-gray-400 pt-0.5 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {relativeTime(pr.updated_at)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {filteredPrs.length > 0 && (() => {
        const totalPages = Math.ceil(filteredPrs.length / perPage);

        const getPageButtons = (): (number | '...')[] => {
          const visible = new Set<number>([1, totalPages]);
          for (let i = Math.max(1, page - 2); i <= Math.min(totalPages, page + 2); i++) visible.add(i);
          const sorted = Array.from(visible).sort((a, b) => a - b);
          const result: (number | '...')[] = [];
          for (let i = 0; i < sorted.length; i++) {
            if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('...');
            result.push(sorted[i]);
          }
          return result;
        };

        const start = (page - 1) * perPage + 1;
        const end = start + displayedPrs.length - 1;
        const countLabel = `Showing ${start}–${end} of ${filteredPrs.length.toLocaleString()}`;

        return (
          <div className="flex items-center justify-between flex-wrap gap-3">
            <span className="text-sm text-gray-400">{countLabel}</span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                className="h-8 px-2.5">
                <ChevronLeft className="h-4 w-4" /><span className="ml-1">Previous</span>
              </Button>

              {getPageButtons().map((btn, i) =>
                btn === '...' ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-sm text-gray-400 select-none">…</span>
                ) : (
                  <Button
                    key={btn}
                    variant={btn === page ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPage(btn as number)}
                    disabled={loading}
                    className={`h-8 w-8 p-0 text-sm font-medium ${
                      btn === page
                        ? 'bg-violet-600 hover:bg-violet-700 border-violet-600 text-white'
                        : ''
                    }`}
                  >
                    {btn}
                  </Button>
                )
              )}

              <Button variant="outline" size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="h-8 px-2.5">
                <span className="mr-1">Next</span><ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })()}
      {loading && displayedPrs.length > 0 && (
        <div className="flex justify-center py-2">
          <Loader2 className="h-5 w-5 text-orange-400 animate-spin" />
        </div>
      )}
    </div>
  );
};

export default PullRequests;

