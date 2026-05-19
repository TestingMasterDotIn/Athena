import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Search as SearchIcon,
  AlertCircle,
  Loader2,
  Wand2,
  Sparkles,
  User,
  Tag,
  Calendar,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Circle,
  Clock,
  Kanban,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { createIssue, assignIssue, getRepoTree } from '@/services/cicd/githubService';
import {
  fetchJiraIssue,
  fetchBoardConfig,
  fetchBoardIssues,
  type JiraIssue,
  type JiraBoardConfig,
} from '@/services/jiraService';
import TCGeneratorDialog from './TCGeneratorDialog';

/* ─── ADF → plain text ─────────────────────────────────────────── */
function extractAdfText(node: unknown, depth = 0): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as Record<string, unknown>;
  const type = n.type as string | undefined;
  if (type === 'text') return (n.text as string) ?? '';
  const children = (n.content as unknown[]) ?? [];
  if (type === 'bulletList' || type === 'orderedList') {
    return children.map((child, i) => {
      const c = child as Record<string, unknown>;
      const inner = ((c.content as unknown[]) ?? []).map(x => extractAdfText(x, depth + 1)).join('');
      return `${type === 'orderedList' ? `${i + 1}.` : '-'} ${inner.trim()}`;
    }).join('\n');
  }
  if (type === 'heading') {
    const lvl = (n.attrs as Record<string, unknown>)?.level ?? 2;
    return `${'#'.repeat(Number(lvl))} ${children.map(c => extractAdfText(c, depth)).join('')}`;
  }
  const inner = children.map(c => extractAdfText(c, depth)).join('');
  if (type === 'paragraph') return inner ? `${inner}\n` : '';
  if (type === 'hardBreak') return '\n';
  if (type === 'rule') return '---\n';
  if (type === 'blockquote') return inner.split('\n').map(l => `> ${l}`).join('\n') + '\n';
  if (type === 'codeBlock') return `\`\`\`\n${inner}\`\`\`\n`;
  return inner;
}

/* ─── Helpers ───────────────────────────────────────────────────── */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/* ─── Column configuration ──────────────────────────────────────── */
const COLUMNS = [
  {
    key: 'new',
    label: 'To Do',
    icon: Circle,
    headerClass: 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',
    iconClass: 'text-slate-400',
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    accentClass: 'border-l-slate-400',
  },
  {
    key: 'indeterminate',
    label: 'In Progress',
    icon: Clock,
    headerClass: 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-700',
    iconClass: 'text-cyan-500',
    badgeClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300',
    accentClass: 'border-l-cyan-400',
  },
  {
    key: 'done',
    label: 'Done',
    icon: CheckCircle2,
    headerClass: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700',
    iconClass: 'text-green-500',
    badgeClass: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    accentClass: 'border-l-green-400',
  },
] as const;

const PRIORITY_COLORS: Record<string, string> = {
  Highest: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  High:    'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  Medium:  'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
  Low:     'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  Lowest:  'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
};

/* ─── Ticket card ───────────────────────────────────────────────── */
const TicketCard: React.FC<{
  issue: JiraIssue;
  columnAccent: string;
  onClick: () => void;
}> = ({ issue, columnAccent, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full text-left bg-white dark:bg-slate-900 rounded-xl border border-gray-200/70 dark:border-gray-700/50 border-l-4 ${columnAccent} p-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group`}
  >
    <div className="flex items-start justify-between gap-2 mb-2">
      <span className="text-xs font-mono font-semibold text-cyan-600 dark:text-cyan-400 shrink-0">
        {issue.key}
      </span>
      <div className="flex items-center gap-1 flex-wrap justify-end">
        {issue.fields.priority && (
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${PRIORITY_COLORS[issue.fields.priority.name] ?? PRIORITY_COLORS.Medium}`}>
            {issue.fields.priority.name}
          </span>
        )}
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 font-medium">
          {issue.fields.issuetype.name}
        </span>
      </div>
    </div>
    <p className="text-sm font-medium text-gray-800 dark:text-gray-100 line-clamp-2 leading-snug mb-2.5">
      {issue.fields.summary}
    </p>
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1 text-xs text-gray-400">
        <User className="h-3 w-3" />
        <span className="truncate max-w-[100px]">
          {issue.fields.assignee?.displayName ?? 'Unassigned'}
        </span>
      </div>
      <ChevronRight className="h-3.5 w-3.5 text-gray-300 group-hover:text-cyan-400 transition-colors" />
    </div>
  </button>
);

/* ─── Main component ────────────────────────────────────────────── */
const JiraBoard: React.FC = () => {
  const boardId = import.meta.env.VITE_JIRA_BOARD_ID as string | undefined;
  const jiraBaseUrl = (import.meta.env.VITE_JIRA_URL as string) || 'https://jira.atlassian.net';

  /* Board state */
  const [boardConfig, setBoardConfig] = useState<JiraBoardConfig | null>(null);
  const [allIssues, setAllIssues] = useState<JiraIssue[]>([]);
  const [total, setTotal] = useState(0);
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);

  /* Filter / search */
  const [filterText, setFilterText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  /* Selected ticket detail */
  const [selectedIssue, setSelectedIssue] = useState<JiraIssue | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showDetail, setShowDetail] = useState(false);

  /* Automate dialog */
  const [showAutomate, setShowAutomate] = useState(false);
  const [automateForm, setAutomateForm] = useState({ prompt: '' });
  const [automateLoading, setAutomateLoading] = useState(false);
  const [automateSuccessUrl, setAutomateSuccessUrl] = useState<string | null>(null);
  const [automateError, setAutomateError] = useState<string | null>(null);
  const [specfiles, setSpecfiles] = useState<string[]>([]);

  /* TC Generator dialog */
  const [showTCGen, setShowTCGen] = useState(false);

  /* Load board */
  const loadBoard = useCallback(async () => {
    if (!boardId) {
      setBoardError('VITE_JIRA_BOARD_ID is not set. Add it to your .env file.');
      setBoardLoading(false);
      return;
    }
    setBoardLoading(true);
    setBoardError(null);
    try {
      const [config, page] = await Promise.all([
        fetchBoardConfig(boardId),
        fetchBoardIssues(boardId, 0, 100),
      ]);
      setBoardConfig(config);
      setAllIssues(page.issues);
      setTotal(page.total);
      /* If more pages exist, load them all */
      if (page.total > page.issues.length) {
        const remaining: JiraIssue[] = [...page.issues];
        let start = page.issues.length;
        while (start < page.total) {
          const next = await fetchBoardIssues(boardId, start, 100);
          remaining.push(...next.issues);
          start += next.issues.length;
          if (!next.issues.length) break;
        }
        setAllIssues(remaining);
      }
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : String(err));
    } finally {
      setBoardLoading(false);
    }
  }, [boardId]);

  useEffect(() => { loadBoard(); }, [loadBoard]);

  /* Search by ticket ID */
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = searchQuery.trim().toUpperCase();
    if (!key) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const issue = await fetchJiraIssue(key);
      setSelectedIssue(issue);
      setShowDetail(true);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : String(err));
    } finally {
      setSearchLoading(false);
    }
  };

  /* Click a board card — fetch full details lazily */
  const handleCardClick = async (issue: JiraIssue) => {
    setSelectedIssue(issue);
    setShowDetail(true);
    setDetailLoading(true);
    try {
      const full = await fetchJiraIssue(issue.key);
      setSelectedIssue(full);
    } catch {
      /* keep partial data */
    } finally {
      setDetailLoading(false);
    }
  };

  /* Open automate dialog */
  const openAutomate = async () => {
    setShowAutomate(true);
    setAutomateSuccessUrl(null);
    setAutomateError(null);
    if (specfiles.length === 0) {
      try { setSpecfiles(await getRepoTree()); } catch { /* ignore */ }
    }
  };

  /* Grouped + filtered board issues */
  const filtered = useMemo(() => {
    if (!filterText) return allIssues;
    const q = filterText.toLowerCase();
    return allIssues.filter(
      i => i.key.toLowerCase().includes(q) || i.fields.summary.toLowerCase().includes(q),
    );
  }, [allIssues, filterText]);

  const grouped = useMemo(() => {
    const map: Record<string, JiraIssue[]> = { new: [], indeterminate: [], done: [] };
    filtered.forEach(i => {
      const cat = i.fields.status.statusCategory.key;
      (map[cat] ?? map.new).push(i);
    });
    return map;
  }, [filtered]);

  const descriptionText = selectedIssue?.fields.description
    ? extractAdfText(selectedIssue.fields.description).trim()
    : '';

  /* ── Render ──────────────────────────────────────────────────── */
  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* ── Top bar: search + filter + refresh ─────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Live filter */}
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            placeholder="Filter board by ticket key or summary..."
            className="pl-9 h-11 bg-white/70 dark:bg-slate-800/70"
          />
        </div>

        {/* Search by ID */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="e.g. PROJ-123"
            className="h-11 w-36 bg-white/70 dark:bg-slate-800/70"
          />
          <Button type="submit" disabled={searchLoading} className="h-11 px-5 bg-cyan-600 hover:bg-cyan-700 text-white shrink-0">
            {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Go'}
          </Button>
        </form>

        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          onClick={loadBoard}
          disabled={boardLoading}
          title="Refresh board"
        >
          <RefreshCw className={`h-4 w-4 ${boardLoading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {searchError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Ticket not found</AlertTitle>
          <AlertDescription>{searchError}</AlertDescription>
        </Alert>
      )}

      {/* ── Board header ────────────────────────────────────────── */}
      {boardConfig && (
        <div className="flex items-center gap-3">
          <Kanban className="h-5 w-5 text-cyan-500" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white leading-none">
              {boardConfig.name}
            </h2>
            {boardConfig.location?.projectKey && (
              <p className="text-xs text-gray-400 mt-0.5">{boardConfig.location.projectKey} · {total} issues</p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {COLUMNS.map(col => (
              <span key={col.key} className={`text-xs px-2 py-1 rounded-full font-medium ${col.badgeClass}`}>
                {grouped[col.key]?.length ?? 0} {col.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Board error ─────────────────────────────────────────── */}
      {boardError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not load board</AlertTitle>
          <AlertDescription>{boardError}</AlertDescription>
        </Alert>
      )}

      {/* ── Loading skeleton ─────────────────────────────────────── */}
      {boardLoading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map(i => (
            <div key={i} className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="h-10 bg-gray-100 dark:bg-slate-800 animate-pulse" />
              <div className="p-3 space-y-3">
                {[0, 1, 2].map(j => (
                  <div key={j} className="h-20 bg-gray-50 dark:bg-slate-800/50 rounded-lg animate-pulse" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Kanban columns ──────────────────────────────────────── */}
      {!boardLoading && !boardError && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {COLUMNS.map(col => {
            const ColIcon = col.icon;
            const issues = grouped[col.key] ?? [];
            return (
              <div key={col.key} className="rounded-xl border border-gray-200/70 dark:border-gray-700/50 overflow-hidden flex flex-col">
                {/* Column header */}
                <div className={`flex items-center gap-2 px-4 py-2.5 border-b ${col.headerClass}`}>
                  <ColIcon className={`h-4 w-4 ${col.iconClass}`} />
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">{col.label}</span>
                  <span className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded-full ${col.badgeClass}`}>
                    {issues.length}
                  </span>
                </div>
                {/* Cards */}
                <ScrollArea className="flex-1 max-h-[calc(100vh-22rem)]">
                  <div className="p-3 space-y-2">
                    {issues.length === 0 ? (
                      <p className="text-xs text-center text-gray-400 py-6">No issues</p>
                    ) : (
                      issues.map(issue => (
                        <TicketCard
                          key={issue.id}
                          issue={issue}
                          columnAccent={col.accentClass}
                          onClick={() => handleCardClick(issue)}
                        />
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Ticket detail dialog ─────────────────────────────────── */}
      <Dialog open={showDetail} onOpenChange={open => { if (!open) { setShowDetail(false); setSelectedIssue(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              {detailLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
              ) : null}
              {selectedIssue ? (
                <a
                  href={`${jiraBaseUrl}/browse/${selectedIssue.key}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-600 dark:text-cyan-400 font-mono hover:underline flex items-center gap-1"
                >
                  {selectedIssue.key}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </DialogTitle>
          </DialogHeader>

          {selectedIssue && (
            <ScrollArea className="flex-1 overflow-auto pr-1">
              <div className="space-y-5 pb-2">
                {/* Summary + status */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white leading-snug">
                    {selectedIssue.fields.summary}
                  </h3>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Badge className="text-xs">{selectedIssue.fields.status.name}</Badge>
                    {selectedIssue.fields.priority && (
                      <Badge variant="outline" className="text-xs">{selectedIssue.fields.priority.name}</Badge>
                    )}
                    <Badge variant="outline" className="text-xs">{selectedIssue.fields.issuetype.name}</Badge>
                  </div>
                </div>

                <Separator />

                {/* Meta grid */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Assignee</p>
                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                      <User className="h-3.5 w-3.5 text-gray-400" />
                      {selectedIssue.fields.assignee?.displayName ?? 'Unassigned'}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Reporter</p>
                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                      <User className="h-3.5 w-3.5 text-gray-400" />
                      {selectedIssue.fields.reporter?.displayName ?? '—'}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Created</p>
                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                      <Calendar className="h-3.5 w-3.5 text-gray-400" />
                      {formatDate(selectedIssue.fields.created)}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Updated</p>
                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                      <Calendar className="h-3.5 w-3.5 text-gray-400" />
                      {formatDate(selectedIssue.fields.updated)}
                    </div>
                  </div>
                </div>

                {/* Labels */}
                {selectedIssue.fields.labels.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <Tag className="h-4 w-4 text-gray-400 shrink-0" />
                    {selectedIssue.fields.labels.map(l => (
                      <Badge key={l} variant="secondary" className="text-xs">{l}</Badge>
                    ))}
                  </div>
                )}

                {/* Comments count */}
                {selectedIssue.fields.comment && (
                  <div className="flex items-center gap-1.5 text-sm text-gray-500">
                    <MessageSquare className="h-4 w-4" />
                    {selectedIssue.fields.comment.total} comment{selectedIssue.fields.comment.total !== 1 ? 's' : ''}
                  </div>
                )}

                {/* Description */}
                {detailLoading ? (
                  <div className="space-y-2">
                    <div className="h-4 bg-gray-100 dark:bg-slate-800 rounded animate-pulse w-1/3" />
                    <div className="h-24 bg-gray-100 dark:bg-slate-800 rounded animate-pulse" />
                  </div>
                ) : descriptionText ? (
                  <div>
                    <Separator className="mb-4" />
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Description</p>
                    <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans leading-relaxed bg-gray-50 dark:bg-slate-800/50 rounded-lg p-4 border border-gray-100 dark:border-gray-700/50">
                      {descriptionText}
                    </pre>
                  </div>
                ) : null}
              </div>
            </ScrollArea>
          )}

          {/* Footer: action buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 mt-2">
            <Button
              variant="outline"
              className="gap-2 border-purple-300/60 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 dark:border-purple-500/30 dark:text-purple-400"
              onClick={() => { setShowDetail(false); setShowTCGen(true); }}
            >
              <Sparkles className="h-4 w-4" />
              Create Test Cases
            </Button>
            <Button
              className="bg-cyan-600 hover:bg-cyan-700 text-white gap-2"
              onClick={() => { setShowDetail(false); openAutomate(); }}
            >
              <Wand2 className="h-4 w-4" />
              Start Automation
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── TC Generator dialog ──────────────────────────────────── */}
      <TCGeneratorDialog
        issue={selectedIssue}
        open={showTCGen}
        onOpenChange={setShowTCGen}
      />

      {/* ── Automate dialog ──────────────────────────────────────── */}
      <Dialog open={showAutomate} onOpenChange={open => { if (!open) setShowAutomate(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-cyan-500" /> Automate — {selectedIssue?.key}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {automateSuccessUrl ? (
              <Alert className="bg-green-50 text-green-800 border-green-200">
                <AlertTitle>Automation triggered</AlertTitle>
                <AlertDescription className="space-y-2 mt-2">
                  <p>The AI automation agent has been invoked for <strong>{selectedIssue?.key}</strong>.</p>
                  <a href={automateSuccessUrl} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline font-medium block">
                    View GitHub Issue →
                  </a>
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <p className="text-sm text-gray-500">
                  Provide environment/credential details. The Jira description will be included automatically as test information.
                </p>
                {automateError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{automateError}</AlertDescription>
                  </Alert>
                )}
                <div>
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    Environment / Prompt Details
                  </label>
                  <Textarea
                    placeholder="Paste URL, credentials, environment, and any extra instructions here..."
                    value={automateForm.prompt}
                    onChange={e => setAutomateForm({ prompt: e.target.value })}
                    className="min-h-[120px] mt-1.5"
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    disabled={automateLoading || !automateForm.prompt}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white"
                    onClick={async () => {
                      if (!selectedIssue) return;
                      setAutomateLoading(true);
                      setAutomateError(null);
                      try {
                        const jiraUrl = import.meta.env.VITE_JIRA_URL || 'https://jira.com';
                        const desc = selectedIssue.fields.description
                          ? extractAdfText(selectedIssue.fields.description).trim()
                          : '';
                        const f = selectedIssue.fields;
                        const body = `@Playwright-agent I need to automate testing for ${selectedIssue.key}.

**Test Details:**
- Jira Issue URL: ${jiraUrl}/browse/${selectedIssue.key}
- Ticket ID: ${selectedIssue.key}
- Summary: ${f.summary}
- Status: ${f.status.name}
- Priority: ${f.priority?.name ?? 'None'}
- Assignee: ${f.assignee?.displayName ?? 'Unassigned'}
${desc ? `\n## Test Information / Acceptance Criteria\n\n${desc}\n` : ''}
**Environment / Prompt Details:**
${automateForm.prompt}`;

                        const res = await createIssue(
                          `[Automation Action] Trigger AI Agent for ${selectedIssue.key}`,
                          body,
                          ['copilot'],
                        );
                        await assignIssue(res.number, ['copilot', 'Playwright-agent']);
                        setAutomateSuccessUrl(res.html_url);
                      } catch (err) {
                        setAutomateError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setAutomateLoading(false);
                      }
                    }}
                  >
                    {automateLoading
                      ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      : <Wand2 className="h-4 w-4 mr-2" />}
                    Start Automation
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default JiraBoard;