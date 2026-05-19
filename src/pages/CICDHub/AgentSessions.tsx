import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bot, GitMerge, FileCode, CheckCircle2, CircleDashed, AlertCircle, Clock, ExternalLink, MessageSquare, Filter } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fetchCopilotIssues, fetchIssueComments, type GitHubIssue, type GitHubComment } from '@/services/cicd/githubService';

interface AgentTask extends GitHubIssue {
  parsedTestCaseId: string | null;
  latestComment: GitHubComment | null;
}

const AgentSessions: React.FC = () => {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'closed'>('all');

  const loadTasks = async (statusOverride?: 'all' | 'open' | 'closed') => {
    try {
      setLoading(true);
      const issues = await fetchCopilotIssues(statusOverride || filterStatus);
      const enrichedTasks = await Promise.all(
        issues.map(async (issue) => {
          // Parse title (e.g. "[Automation Action] Trigger AI Agent for TC-11345")
          const match = issue.title.match(/for\s+(TC-\d+)/i);
          const parsedTestCaseId = match ? match[1] : null;

          // Fetch the latest comment
          const comments = await fetchIssueComments(issue.number);
          const latestComment = comments.length > 0 ? comments[0] : null;

          return { ...issue, parsedTestCaseId, latestComment };
        })
      );
      setTasks(enrichedTasks);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks(filterStatus);
    const interval = setInterval(() => loadTasks(filterStatus), 10000); // Live poll every 10 seconds
    return () => clearInterval(interval);
  }, [filterStatus]);

  const getStatusInfo = (task: AgentTask) => {
    if (task.state === 'closed') {
      return { 
        label: 'Closed', 
        color: 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-400', 
        icon: <CheckCircle2 className="h-4 w-4 mr-1.5" /> 
      };
    }

    const titleLower = task.title.toLowerCase();
    const commentLower = task.latestComment?.body.toLowerCase() || '';

    // If there's an active PR linked, it might be in review phase.
    if (commentLower.includes('pull request has been created') || commentLower.includes('ready for review')) {
      return { 
        label: 'In Review', 
        color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400', 
        icon: <GitMerge className="h-4 w-4 mr-1.5" /> 
      };
    }
    
    // If agent posts an error checklist
    if (commentLower.includes('error') || commentLower.includes('failed')) {
       return { 
        label: 'Blocked', 
        color: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400', 
        icon: <AlertCircle className="h-4 w-4 mr-1.5" /> 
      };
    }

    // Default running
    return { 
      label: 'In Progress', 
      color: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400', 
      icon: <CircleDashed className="h-4 w-4 mr-1.5 animate-spin" /> 
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-light text-gray-900 dark:text-white flex items-center gap-3">
            <Bot className="h-8 w-8 text-violet-500" /> Agent Sessions
          </h1>
          <p className="text-gray-500 mt-2 max-w-2xl">
            Monitor GitHub Copilot tasks currently being automated and review past sessions. This dashboard polls every 10 seconds to give you a live feed of the agent's workspace.
          </p>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 min-w-[200px]">
          <div className="pl-3 py-1 flex items-center bg-slate-50 dark:bg-slate-800/50 rounded-md border border-slate-100 dark:border-slate-700/50">
            <Filter className="h-4 w-4 text-slate-400 mr-2" />
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300 mr-3">Status</span>
          </div>
          <Select 
            value={filterStatus} 
            onValueChange={(value: 'all' | 'open' | 'closed') => setFilterStatus(value)}
          >
            <SelectTrigger className="border-0 bg-transparent flex-1 focus:ring-0 focus:ring-offset-0 h-9">
              <SelectValue placeholder="All Sessions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sessions</SelectItem>
              <SelectItem value="open">In Progress</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse bg-white/40 dark:bg-slate-900/40 border-gray-200/50">
              <CardHeader className="h-24 bg-gray-100 dark:bg-slate-800 rounded-t-xl" />
              <CardContent className="h-32 bg-gray-50 dark:bg-slate-800/50" />
            </Card>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-2xl p-12 text-center text-gray-500">
          <Bot className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No agent sessions</h3>
          <p className="text-sm">There are currently no Copilot tasks running or closed.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tasks.map((task) => {
            const status = getStatusInfo(task);
            
            return (
              <Card key={task.id} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/60 dark:border-gray-700/60 shadow-lg hover:shadow-xl transition-all duration-300 group overflow-hidden flex flex-col">
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-orange-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                
                <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-slate-800/30 relative">
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant="outline" className="font-mono text-xs bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400">
                      #{task.number}
                    </Badge>
                    <Badge className={status.color}>
                      {status.icon} {status.label}
                    </Badge>
                  </div>
                  <CardTitle className="text-base font-semibold leading-tight line-clamp-2">
                    {task.title}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-1.5 mt-2">
                    <Clock className="h-3 w-3" />
                    Started {new Date(task.created_at).toLocaleDateString()}
                  </CardDescription>

                  {task.parsedTestCaseId && (
                    <div className="absolute right-6 -bottom-5 bg-violet-600 text-white shadow-lg px-3 py-1.5 rounded-full font-mono text-sm font-medium flex items-center gap-1.5 border-4 border-white dark:border-slate-900 z-10 transition-transform group-hover:scale-110">
                      <FileCode className="h-4 w-4" />
                      {task.parsedTestCaseId}
                    </div>
                  )}
                </CardHeader>
                
                <CardContent className="pt-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      <MessageSquare className="h-3.5 w-3.5" /> Latest Agent Update
                    </div>
                    {task.latestComment ? (
                      <div className="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-3 text-sm text-gray-600 dark:text-gray-300 border border-gray-100 dark:border-gray-700 font-mono mt-1 relative">
                        <div className="absolute -left-1.5 top-5 w-3 h-3 bg-violet-500 rotate-45 border-t border-l border-gray-100 dark:border-gray-700 hidden" />
                        <div className="line-clamp-4 leading-relaxed prose prose-sm dark:prose-invert max-w-none prose-p:my-0" dangerouslySetInnerHTML={{ __html: task.latestComment.body }} />
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 italic">Waiting for agent to accept the task...</p>
                    )}
                  </div>

                  <div className="pt-4 mt-auto border-t border-gray-100 dark:border-gray-800">
                    <a 
                      href={task.html_url} 
                      target="_blank" 
                      rel="noreferrer"
                      className="flex w-full items-center justify-center gap-2 text-sm font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors py-2 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20"
                    >
                      View Live Workspace on GitHub <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AgentSessions;
