import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  User,
  Tag,
  Calendar,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import { createIssue, assignIssue, getRepoTree } from '@/services/cicd/githubService';
import { fetchJiraIssue, type JiraIssue } from '@/services/jiraService';

const STATUS_COLORS: Record<string, string> = {
  'new': 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  'indeterminate': 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  'done': 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
};

function statusBadgeClass(category: string) {
  return STATUS_COLORS[category] ?? STATUS_COLORS['new'];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const Search: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTicket, setActiveTicket] = useState('');
  const [ticketData, setTicketData] = useState<JiraIssue | null>(null);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Automate Dialog
  const [showAutomateDialog, setShowAutomateDialog] = useState(false);
  const [automateForm, setAutomateForm] = useState({ prompt: '' });
  const [automateLoading, setAutomateLoading] = useState(false);
  const [automateSuccessUrl, setAutomateSuccessUrl] = useState<string | null>(null);
  const [automateError, setAutomateError] = useState<string | null>(null);
  const [specfilesLoading, setSpecfilesLoading] = useState(false);
  const [specfiles, setSpecfiles] = useState<string[]>([]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = searchQuery.trim();
    if (!key) return;
    setActiveTicket(key);
    setTicketData(null);
    setFetchError(null);
    setFetchLoading(true);
    try {
      const issue = await fetchJiraIssue(key);
      setTicketData(issue);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      setFetchLoading(false);
    }
  };

  const openAutomateDialog = async () => {
    setShowAutomateDialog(true);
    setAutomateSuccessUrl(null);
    setAutomateError(null);
    if (specfiles.length === 0) {
      setSpecfilesLoading(true);
      try {
        const files = await getRepoTree();
        setSpecfiles(files);
      } catch (e) {
        console.error('Failed to load specfiles', e);
      } finally {
        setSpecfilesLoading(false);
      }
    }
  };

  const jiraBaseUrl = import.meta.env.VITE_JIRA_URL || 'https://jira.atlassian.net';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-xl font-light text-gray-900 dark:text-white flex items-center gap-2">
            <SearchIcon className="h-5 w-5 text-cyan-500" />
            Search Jira Issues
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex gap-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter Jira Ticket ID (e.g., PROJ-123)..."
                className="pl-10 h-12 text-lg bg-white/50 dark:bg-slate-800/50"
              />
            </div>
            <Button type="submit" disabled={fetchLoading} className="h-12 px-8 bg-cyan-600 hover:bg-cyan-700 text-white">
              {fetchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {fetchError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error fetching {activeTicket}</AlertTitle>
          <AlertDescription>{fetchError}</AlertDescription>
        </Alert>
      )}

      {ticketData && (
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 animate-in fade-in slide-in-from-bottom-4">
          <CardContent className="pt-6 space-y-5">
            {/* Header row */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={`${jiraBaseUrl}/browse/${ticketData.key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-600 dark:text-cyan-400 font-semibold text-lg hover:underline flex items-center gap-1"
                  >
                    {ticketData.key}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <Badge className={statusBadgeClass(ticketData.fields.status.statusCategory.key)}>
                    {ticketData.fields.status.name}
                  </Badge>
                  {ticketData.fields.priority && (
                    <Badge variant="outline" className="text-xs">
                      {ticketData.fields.priority.name}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-xs">
                    {ticketData.fields.issuetype.name}
                  </Badge>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white leading-snug">
                  {ticketData.fields.summary}
                </h3>
              </div>
              <Button
                size="lg"
                className="bg-cyan-600 hover:bg-cyan-700 text-white gap-2 shrink-0"
                onClick={openAutomateDialog}
              >
                <Wand2 className="h-5 w-5" />
                Automate
              </Button>
            </div>

            {/* Meta grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-gray-400 uppercase tracking-wide">Assignee</p>
                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                  <User className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="truncate">{ticketData.fields.assignee?.displayName ?? 'Unassigned'}</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-400 uppercase tracking-wide">Reporter</p>
                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                  <User className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="truncate">{ticketData.fields.reporter?.displayName ?? '—'}</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-400 uppercase tracking-wide">Created</p>
                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span>{formatDate(ticketData.fields.created)}</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-400 uppercase tracking-wide">Updated</p>
                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span>{formatDate(ticketData.fields.updated)}</span>
                </div>
              </div>
            </div>

            {/* Labels */}
            {ticketData.fields.labels.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="h-4 w-4 text-gray-400 shrink-0" />
                {ticketData.fields.labels.map((label) => (
                  <Badge key={label} variant="secondary" className="text-xs">{label}</Badge>
                ))}
              </div>
            )}

            {/* Components / Fix Versions */}
            {(ticketData.fields.components.length > 0 || ticketData.fields.fixVersions.length > 0) && (
              <div className="flex flex-wrap gap-4 text-sm">
                {ticketData.fields.components.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-400 uppercase tracking-wide mr-2">Components</span>
                    {ticketData.fields.components.map(c => (
                      <Badge key={c.name} variant="outline" className="mr-1 text-xs">{c.name}</Badge>
                    ))}
                  </div>
                )}
                {ticketData.fields.fixVersions.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-400 uppercase tracking-wide mr-2">Fix Versions</span>
                    {ticketData.fields.fixVersions.map(v => (
                      <Badge key={v.name} variant="outline" className="mr-1 text-xs">{v.name}</Badge>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Comments count */}
            <div className="flex items-center gap-1.5 text-sm text-gray-500">
              <MessageSquare className="h-4 w-4" />
              <span>{ticketData.fields.comment.total} comment{ticketData.fields.comment.total !== 1 ? 's' : ''}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Automate Dialog */}
      <Dialog open={showAutomateDialog} onOpenChange={(open) => {
        if (!open) {
          setShowAutomateDialog(false);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-cyan-500" /> Automate Jira Issue
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {automateSuccessUrl ? (
              <Alert className="bg-green-50 text-green-800 border-green-200">
                <AlertTitle>Success</AlertTitle>
                <AlertDescription className="space-y-2 mt-2">
                  <p>The automation agent has been invoked for {activeTicket}.</p>
                  <a href={automateSuccessUrl} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline font-medium block">
                    View GitHub Issue →
                  </a>
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <p className="text-sm text-gray-500">
                  Provide the environment details to invoke the AI automation agent for <strong>{activeTicket}</strong>.
                </p>
                {automateError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{automateError}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Prompt Instructions</label>
                    <Textarea
                      placeholder="Paste your prompt, URL, credentials, and environment details here..."
                      value={automateForm.prompt}
                      onChange={e => setAutomateForm({ ...automateForm, prompt: e.target.value })}
                      className="min-h-[120px]"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <Button
                    disabled={automateLoading || !automateForm.prompt}
                    onClick={async () => {
                      if (!activeTicket) return;
                      setAutomateLoading(true);
                      setAutomateError(null);
                      try {
                        const jiraUrl = import.meta.env.VITE_JIRA_URL || 'https://jira.com';
                        const body = `@Playwright-agent I need to automate testing for ${activeTicket}.

**Test Details:**
- Jira Issue URL: ${jiraUrl}/browse/${activeTicket}
- Ticket ID: ${activeTicket}${ticketData ? `\n- Summary: ${ticketData.fields.summary}\n- Status: ${ticketData.fields.status.name}\n- Priority: ${ticketData.fields.priority?.name ?? 'None'}` : ''}

**Prompt Information:**
${automateForm.prompt}`;

                        const res = await createIssue(`[Automation Action] Trigger AI Agent for ${activeTicket}`, body, ['copilot']);
                        await assignIssue(res.number, ['copilot', 'Playwright-agent']);
                        setAutomateSuccessUrl(res.html_url);
                      } catch (err) {
                        setAutomateError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setAutomateLoading(false);
                      }
                    }}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white"
                  >
                    {automateLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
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

export default Search;
