const BASE = '/api/jira';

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
