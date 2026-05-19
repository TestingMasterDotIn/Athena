const BASE = '/api/jira';
const AGILE_BASE = '/api/jira-agile';

export interface JiraBoardConfig {
  id: number;
  name: string;
  type: string;
  self: string;
  location?: { displayName?: string; projectKey?: string };
}

export interface JiraBoardIssuesPage {
  issues: JiraIssue[];
  total: number;
  startAt: number;
  maxResults: number;
}

export interface JiraUser {
  displayName: string;
  emailAddress?: string;
  avatarUrls?: { '48x48': string };
}

export interface JiraStatus {
  name: string;
  statusCategory: { colorName: string; key: string };
}

export interface JiraPriority {
  name: string;
  iconUrl: string;
}

export interface JiraIssueType {
  name: string;
  iconUrl: string;
}

export interface JiraComment {
  id: string;
  author: JiraUser;
  body: { content?: unknown[] };
  created: string;
}

export interface JiraIssue {
  id: string;
  key: string;
  self: string;
  fields: {
    summary: string;
    description: { content?: unknown[] } | null;
    status: JiraStatus;
    priority: JiraPriority | null;
    issuetype: JiraIssueType;
    assignee: JiraUser | null;
    reporter: JiraUser | null;
    created: string;
    updated: string;
    labels: string[];
    comment: { comments: JiraComment[]; total: number };
    fixVersions: { name: string }[];
    components: { name: string }[];
    [key: string]: unknown;
  };
}

export async function fetchJiraIssue(issueKey: string): Promise<JiraIssue> {
  const url = `${BASE}/issue/${encodeURIComponent(issueKey)}?fields=summary,description,status,priority,issuetype,assignee,reporter,created,updated,labels,comment,fixVersions,components`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err?.message || err?.errorMessages?.[0] || `HTTP ${res.status}`);
  }
  return res.json() as Promise<JiraIssue>;
}

export async function searchJiraIssues(jql: string, maxResults = 20): Promise<JiraIssue[]> {
  const url = `${BASE}/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=summary,status,priority,issuetype,assignee,created,updated`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err?.message || err?.errorMessages?.[0] || `HTTP ${res.status}`);
  }
  const data = await res.json() as { issues: JiraIssue[] };
  return data.issues;
}

export async function fetchBoardConfig(boardId: string | number): Promise<JiraBoardConfig> {
  const res = await fetch(`${AGILE_BASE}/board/${boardId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err?.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<JiraBoardConfig>;
}

export async function fetchBoardIssues(
  boardId: string | number,
  startAt = 0,
  maxResults = 100,
): Promise<JiraBoardIssuesPage> {
  const fields = 'summary,status,priority,issuetype,assignee,reporter,created,updated,labels';
  const url = `${AGILE_BASE}/board/${boardId}/issue?startAt=${startAt}&maxResults=${maxResults}&fields=${fields}`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err?.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<JiraBoardIssuesPage>;
}

// ─── Create test-case issue (sub-task or task) under a story ────────

export interface CreatedJiraIssue {
  key: string;
  id: string;
  self: string;
}

export async function createJiraTestCaseIssue(params: {
  parentKey: string;
  summary: string;
  contentBlock: string;
  issueType: string;
  labels?: string[];
}): Promise<CreatedJiraIssue> {
  const projectKey = params.parentKey.split('-')[0];
  const isSubtask = params.issueType.toLowerCase().includes('sub');

  const body = {
    fields: {
      project: { key: projectKey },
      summary: params.summary,
      issuetype: { name: params.issueType },
      description: buildAdfDescription(params.contentBlock, params.parentKey),
      labels: params.labels ?? ['test-case', 'auto-generated'],
      ...(isSubtask ? { parent: { key: params.parentKey } } : {}),
    },
  };

  const res = await fetch(`${BASE}/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    const msg = err?.errors
      ? Object.values(err.errors as Record<string, string>).join('; ')
      : err?.errorMessages?.[0] ?? err?.message ?? `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return res.json() as Promise<CreatedJiraIssue>;
}

function buildAdfDescription(content: string, parentKey: string): object {
  return {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Test Case', marks: [{ type: 'strong' }] },
          { type: 'text', text: ` — auto-generated from user story ${parentKey}` },
        ],
      },
      {
        type: 'codeBlock',
        attrs: { language: 'text' },
        content: [{ type: 'text', text: content }],
      },
    ],
  };
}