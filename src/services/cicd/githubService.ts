// ---------------------------------------------------------------------------
// GitHub CI/CD Service
// Wraps the GitHub REST API for workflow runs, pull requests, and workflows.
// Credentials are loaded from Vite environment variables:
//   VITE_GITHUB_TOKEN, VITE_GITHUB_OWNER, VITE_GITHUB_REPO
// ---------------------------------------------------------------------------

const BASE = 'https://api.github.com';

export interface CICDSettings {
  token: string;
  owner: string;
  repo: string;
}

// ---------- Settings from environment ----------

export function loadCICDSettings(): CICDSettings {
  return {
    token: import.meta.env.VITE_GITHUB_TOKEN ?? '',
    owner: import.meta.env.VITE_GITHUB_OWNER ?? '',
    repo:  import.meta.env.VITE_GITHUB_REPO  ?? '',
  };
}

/** @deprecated Settings are now read from .env – this is a no-op kept for compatibility. */
export function saveCICDSettings(_s: CICDSettings): void {}

// ---------- Internal fetch helper ----------

async function ghFetch<T>(path: string, settings?: CICDSettings): Promise<T> {
  const cfg = settings ?? loadCICDSettings();
  if (!cfg.token) throw new Error('GitHub token not configured. Go to Settings to add one.');

  const res = await fetch(`${BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(body.message ?? `GitHub API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ---------- Types ----------

export interface GitHubRepo {
  id: number;
  full_name: string;
  description: string | null;
  default_branch: string;
  private: boolean;
}

export interface GitHubWorkflow {
  id: number;
  name: string;
  state: string;
  path: string;
  created_at: string;
  updated_at: string;
  html_url: string;
}

export interface GitHubWorkflowRun {
  id: number;
  name: string;
  run_number: number;
  status: 'queued' | 'in_progress' | 'completed' | string;
  conclusion: 'success' | 'failure' | 'cancelled' | 'skipped' | 'timed_out' | 'action_required' | 'neutral' | null;
  head_branch: string;
  head_sha: string;
  head_commit: {
    id: string;
    message: string;
    author: { name: string; email: string };
    timestamp: string;
  };
  event: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  run_started_at: string | null;
  workflow_id: number;
  workflow_url: string;
  repository: { full_name: string };
  actor: { login: string; avatar_url: string };
  triggering_actor: { login: string; avatar_url: string };
  pull_requests: { number: number; head: { ref: string }; base: { ref: string } }[];
}

export interface GitHubWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
  completed_at: string | null;
  steps: {
    name: string;
    status: string;
    conclusion: string | null;
    number: number;
  }[];
}

export interface GitHubPullRequest {
  id: number;
  number: number;
  title: string;
  state: 'open' | 'closed';
  draft: boolean;
  user: { login: string; avatar_url: string };
  head: { ref: string; sha: string; repo: { full_name: string } | null };
  base: { ref: string };
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  html_url: string;
  body: string | null;
  labels: { name: string; color: string }[];
  requested_reviewers: { login: string }[];
  review_comments: number;
  comments: number;
  additions: number;
  deletions: number;
  changed_files: number;
}

export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  state: 'open' | 'closed';
  html_url: string;
  body: string | null;
  created_at: string;
  updated_at: string;
  user: { login: string; avatar_url: string };
  assignees: { login: string; avatar_url: string }[];
  comments: number;
}

export interface GitHubComment {
  id: number;
  body: string;
  created_at: string;
  updated_at: string;
  user: { login: string; avatar_url: string };
}

export interface GitHubCheckRun {
  id: number;
  name: string;
  status: 'queued' | 'in_progress' | 'completed' | string;
  conclusion:
    | 'success'
    | 'failure'
    | 'neutral'
    | 'cancelled'
    | 'skipped'
    | 'timed_out'
    | 'action_required'
    | null;
  html_url: string;
  app: { slug: string; name: string } | null;
}

export interface GitHubCheckSummary {
  passed: number;
  failed: number;
  pending: number;
  total: number;
}

export interface GitHubTestSummary {
  passed: number;
  failed: number;
  suites: number;
  source: 'comment' | 'body' | 'none';
}

export interface GitHubReview {
  id: number;
  user: { login: string; avatar_url: string } | null;
  state: 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED' | 'DISMISSED' | 'PENDING';
  submitted_at: string | null;
}

export interface AiInsight {
  label: string;
  count: number;
  color: string;
}

// ---------- AI Insight derivation ----------

function categoryFromName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('flak') || n.includes('retry') || n.includes('intermittent')) return 'Unstable';
  if (n.includes('assert') || n.includes('expect') || n.includes('bug') || n.includes('mismatch')) return 'Actual Bug';
  if (n.includes('selector') || n.includes('element') || n.includes('ui') || n.includes('visual') || n.includes('style')) return 'UI Change';
  if (n.includes('timeout') || n.includes('time_out') || n.includes('timed') || n.includes('slow')) return 'Timeout';
  return 'Miscellaneous';
}

export function deriveInsights(jobs: GitHubWorkflowJob[]): AiInsight[] {
  const counts: Record<string, number> = {};
  for (const job of jobs) {
    if (job.conclusion === 'failure' || job.conclusion === 'timed_out') {
      const failedSteps = job.steps.filter(s => s.conclusion === 'failure');
      if (failedSteps.length === 0) {
        const cat = categoryFromName(job.name);
        counts[cat] = (counts[cat] ?? 0) + 1;
      } else {
        for (const step of failedSteps) {
          const cat = categoryFromName(step.name);
          counts[cat] = (counts[cat] ?? 0) + 1;
        }
      }
    }
  }

  const colorMap: Record<string, string> = {
    Unstable: 'text-yellow-500',
    'Actual Bug': 'text-red-500',
    'UI Change': 'text-blue-500',
    Timeout: 'text-orange-500',
    Miscellaneous: 'text-gray-500',
  };

  return Object.entries(counts)
    .map(([label, count]) => ({ label, count, color: colorMap[label] ?? 'text-gray-500' }))
    .sort((a, b) => b.count - a.count);
}

// ---------- API methods ----------

export async function testConnection(settings: CICDSettings): Promise<{ success: boolean; message: string; repo?: GitHubRepo }> {
  try {
    const repo = await ghFetch<GitHubRepo>(`/repos/${settings.owner}/${settings.repo}`, settings);
    return { success: true, message: `Connected to ${repo.full_name}`, repo };
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export async function fetchWorkflowRuns(
  page = 1,
  perPage = 10,
  filters: { branch?: string; status?: string; actor?: string } = {}
): Promise<{ total_count: number; workflow_runs: GitHubWorkflowRun[] }> {
  const cfg = loadCICDSettings();
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
  if (filters.branch) params.set('branch', filters.branch);
  if (filters.status) params.set('status', filters.status);
  if (filters.actor) params.set('actor', filters.actor);

  return ghFetch<{ total_count: number; workflow_runs: GitHubWorkflowRun[] }>(
    `/repos/${cfg.owner}/${cfg.repo}/actions/runs?${params.toString()}`
  );
}

export async function fetchRunJobs(runId: number): Promise<GitHubWorkflowJob[]> {
  const cfg = loadCICDSettings();
  const res = await ghFetch<{ jobs: GitHubWorkflowJob[] }>(
    `/repos/${cfg.owner}/${cfg.repo}/actions/runs/${runId}/jobs`
  );
  return res.jobs;
}

export async function fetchWorkflows(): Promise<{ total_count: number; workflows: GitHubWorkflow[] }> {
  const cfg = loadCICDSettings();
  return ghFetch<{ total_count: number; workflows: GitHubWorkflow[] }>(
    `/repos/${cfg.owner}/${cfg.repo}/actions/workflows`
  );
}

export async function fetchPullRequests(
  state: 'open' | 'closed' | 'all' = 'open',
  page = 1,
  perPage = 7
): Promise<GitHubPullRequest[]> {
  const cfg = loadCICDSettings();
  const params = new URLSearchParams({ state, page: String(page), per_page: String(perPage), sort: 'updated', direction: 'desc' });
  return ghFetch<GitHubPullRequest[]>(
    `/repos/${cfg.owner}/${cfg.repo}/pulls?${params.toString()}`
  );
}

export async function searchPullRequests(
  author: string,
  state: 'open' | 'closed' | 'all',
  page = 1,
  perPage = 10
): Promise<{ total_count: number; items: GitHubPullRequest[] }> {
  const cfg = loadCICDSettings();
  let q = `is:pr repo:${cfg.owner}/${cfg.repo} author:${author}`;
  if (state === 'open') q += ' is:open';
  else if (state === 'closed') q += ' is:closed';
  const params = new URLSearchParams({ q, sort: 'updated', order: 'desc', page: String(page), per_page: String(perPage) });
  const res = await ghFetch<{ total_count: number; items: GitHubPullRequest[] }>(
    `/search/issues?${params.toString()}`
  );
  return res;
}

/**
 * Fetches ALL open PRs (including drafts) by looping REST pages of 100 until
 * a partial batch indicates the end. For repos with <100 open PRs this is a
 * single API call.
 */
export async function fetchAllOpenPRs(): Promise<GitHubPullRequest[]> {
  const accumulated: GitHubPullRequest[] = [];
  let p = 1;
  while (true) {
    const batch = await fetchPullRequests('open', p, 100);
    accumulated.push(...batch);
    if (batch.length < 100) break;
    p++;
    if (p > 10) break; // safety cap – handles up to 1 000 open PRs
  }
  return accumulated;
}

// Fetches open, non-draft PRs for a given display page by scanning REST API pages.
// The REST /pulls endpoint mixes open + draft PRs with no server-side way to exclude drafts,
// so we overfetch (up to 100 per REST call) and filter drafts client-side.
export async function fetchOpenNonDraftPRs(
  displayPage: number,
  displayPerPage: number
): Promise<{ items: GitHubPullRequest[]; hasMore: boolean }> {
  const targetCount = displayPage * displayPerPage;
  const accumulated: GitHubPullRequest[] = [];
  let restPage = 1;
  let reachedEnd = false;

  while (accumulated.length < targetCount) {
    const batch = await fetchPullRequests('open', restPage, 100);
    accumulated.push(...batch.filter((pr) => !pr.draft));
    if (batch.length < 100) { reachedEnd = true; break; }
    restPage++;
    if (restPage > 10) break; // safety: cap at scanning 1000 open PRs
  }

  const start = (displayPage - 1) * displayPerPage;
  const items = accumulated.slice(start, start + displayPerPage);
  const hasMore = !reachedEnd || accumulated.length > start + displayPerPage;
  return { items, hasMore };
}

// Parse "(N passed, N failed)" line patterns from bot comment / PR body
function parseTestCounts(text: string): { passed: number; failed: number; suites: number } | null {
  if (!text.includes('passed') || !text.includes('failed')) return null;
  const regex = /\((\d+)\s+passed,\s*(\d+)\s+failed\)/g;
  let passed = 0, failed = 0, suites = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    passed += parseInt(m[1], 10);
    failed += parseInt(m[2], 10);
    suites++;
  }
  return suites === 0 ? null : { passed, failed, suites };
}

export async function fetchPRTestSummary(prNumber: number, prBody: string | null): Promise<GitHubTestSummary> {
  const cfg = loadCICDSettings();
  // Try the PR body first (sometimes the bot edits the description)
  if (prBody) {
    const counts = parseTestCounts(prBody);
    if (counts) return { ...counts, source: 'body' };
  }
  // Walk PR comments newest-first looking for the CI smoke test report
  try {
    const comments = await ghFetch<{ id: number; body: string }[]>(
      `/repos/${cfg.owner}/${cfg.repo}/issues/${prNumber}/comments?per_page=100`
    );
    for (let i = comments.length - 1; i >= 0; i--) {
      const body = comments[i].body ?? '';
      const counts = parseTestCounts(body);
      if (counts) return { ...counts, source: 'comment' };
    }
  } catch { /* ignore */ }
  return { passed: 0, failed: 0, suites: 0, source: 'none' };
}

export async function fetchPRCheckRuns(sha: string): Promise<GitHubCheckSummary> {
  const cfg = loadCICDSettings();
  try {
    const res = await ghFetch<{ total_count: number; check_runs: GitHubCheckRun[] }>(
      `/repos/${cfg.owner}/${cfg.repo}/commits/${sha}/check-runs?per_page=100`
    );
    const runs = res.check_runs;
    let passed = 0, failed = 0, pending = 0;
    for (const r of runs) {
      if (r.status !== 'completed') { pending++; continue; }
      if (r.conclusion === 'success' || r.conclusion === 'neutral' || r.conclusion === 'skipped') passed++;
      else if (r.conclusion === 'failure' || r.conclusion === 'timed_out' || r.conclusion === 'action_required') failed++;
      else pending++;
    }
    return { passed, failed, pending, total: runs.length };
  } catch {
    return { passed: 0, failed: 0, pending: 0, total: 0 };
  }
}

export async function fetchPRReviews(prNumber: number): Promise<GitHubReview[]> {
  const cfg = loadCICDSettings();
  try {
    return await ghFetch<GitHubReview[]>(
      `/repos/${cfg.owner}/${cfg.repo}/pulls/${prNumber}/reviews?per_page=100`
    );
  } catch {
    return [];
  }
}

export async function fetchRunCount(runId: number): Promise<{ passed: number; failed: number; skipped: number; other: number }> {
  try {
    const jobs = await fetchRunJobs(runId);
    let passed = 0, failed = 0, skipped = 0, other = 0;
    for (const job of jobs) {
      if (job.conclusion === 'success') passed++;
      else if (job.conclusion === 'failure' || job.conclusion === 'timed_out') failed++;
      else if (job.conclusion === 'skipped' || job.conclusion === 'cancelled') skipped++;
      else other++;
    }
    return { passed, failed, skipped, other };
  } catch {
    return { passed: 0, failed: 0, skipped: 0, other: 0 };
  }
}

// Utility: human-readable duration from two ISO timestamps
export function humanDuration(start: string | null, end: string | null): string {
  if (!start || !end) return '—';
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (ms < 0) return '—';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

// Utility: relative time e.g. "2 hrs 5 mins ago"
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm > 0 ? `${h} hrs ${rm} mins ago` : `${h} hrs ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

export async function createIssue(title: string, body: string, labels?: string[]): Promise<{ html_url: string; number: number }> {
  const cfg = loadCICDSettings();
  if (!cfg.token) throw new Error('GitHub token not configured. Go to Settings to add one.');

  const res = await fetch(`${BASE}/repos/${cfg.owner}/${cfg.repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      body,
      ...(labels && labels.length > 0 ? { labels } : {}),
    }),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(errorBody.message ?? `GitHub API error ${res.status}`);
  }
  return res.json() as Promise<{ html_url: string; number: number }>;
}

export async function assignIssue(issueNumber: number, assignees: string[]): Promise<void> {
  const cfg = loadCICDSettings();
  if (!cfg.token) return;

  const res = await fetch(`${BASE}/repos/${cfg.owner}/${cfg.repo}/issues/${issueNumber}/assignees`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ assignees }),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({})) as { message?: string };
    console.warn(`Failed to assign issue ${issueNumber}:`, errorBody.message);
  }
}

export interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree';
}

export async function getRepoTree(branch: string = 'main'): Promise<string[]> {
  const cfg = loadCICDSettings();
  if (!cfg.token) throw new Error('GitHub token not configured. Go to Settings to add one.');

  try {
    const res = await fetch(`${BASE}/repos/${cfg.owner}/${cfg.repo}/git/trees/${branch}?recursive=1`, {
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });

    if (!res.ok) {
      // Sometimes default branch is master
      if (res.status === 404 && branch === 'main') {
        return getRepoTree('master');
      }
      throw new Error(`GitHub API error ${res.status}`);
    }

    const data = await res.json() as { tree: GitHubTreeItem[], truncated: boolean };
    
    // Filter out only files ending in .spec.ts
    return data.tree
      .filter((item) => item.type === 'blob' && item.path.endsWith('.spec.ts'))
      .map((item) => item.path);

  } catch (e) {
    console.warn('Failed to fetch repo tree for autocompletion:', e);
    return [];
  }
}

export async function fetchCopilotIssues(state: 'open' | 'closed' | 'all' = 'open'): Promise<GitHubIssue[]> {
  const cfg = loadCICDSettings();
  if (!cfg.token) throw new Error('GitHub token not configured. Go to Settings to add one.');

  let q = `is:issue "copilot" in:title repo:${cfg.owner}/${cfg.repo}`;
  if (state === 'open') q += ' is:open';
  else if (state === 'closed') q += ' is:closed';

  const params = new URLSearchParams({ q, sort: 'updated', order: 'desc', per_page: '30' });
  const res = await ghFetch<{ items: GitHubIssue[] }>(
    `/search/issues?${params.toString()}`
  );
  return res.items;
}

export async function fetchIssueComments(issueNumber: number): Promise<GitHubComment[]> {
  const cfg = loadCICDSettings();
  if (!cfg.token) throw new Error('GitHub token not configured. Go to Settings to add one.');

  try {
    return await ghFetch<GitHubComment[]>(
      `/repos/${cfg.owner}/${cfg.repo}/issues/${issueNumber}/comments?sort=created&direction=desc&per_page=10`
    );
  } catch (e) {
    console.warn(`Failed to fetch comments for issue ${issueNumber}:`, e);
    return [];
  }
}
