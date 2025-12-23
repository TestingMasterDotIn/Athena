import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  FloatingElement,
  GlowingCard,
  PulsingDot
} from '@/components/ReactBitsAnimations';
import {
  GitBranch,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Play,
  Square,
  RotateCcw,
  ExternalLink,
  Calendar,
  Timer,
  User,
  GitCommit
} from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { WorkflowRun, Workflow } from '@/types/cicd';
import { CICDConfig, Repository } from '@/services/cicd/providers/base';

const Pipelines = () => {
  const [workflows, setWorkflows] = useState<any[]>([]);  // Using any temporarily to handle both types
  const [workflowRuns, setWorkflowRuns] = useState<any[]>([]);  // Using any temporarily to handle both types
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [selectedPipeline, setSelectedPipeline] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [config, setConfig] = useState<CICDConfig | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const loadPipelineData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const currentConfig = cicdService.getConfig();
      setConfig(currentConfig);

      if (!currentConfig) {
        setError('No CICD configuration found. Please configure your settings first.');
        return;
      }

      if (!currentConfig.project && currentConfig.provider === 'azure-devops') {
        setError('No Azure DevOps project configured. Please configure your project in Settings.');
        return;
      }

      // Get repositories from configuration
      const reposData = await cicdService.getRepositories();
      if (!reposData || reposData.length === 0) {
        setError('No repositories found. Please add repositories in Settings.');
        return;
      }
      setRepositories(reposData);

      const repo = selectedRepo || reposData[0].full_name;
      setSelectedRepo(repo);
      setSelectedPipeline('all'); // Reset pipeline selection when repo changes

      // Load workflows and recent runs using the CICD service
      const runsData = await cicdService.getWorkflowRuns(repo);
      const workflowsData = await cicdService.getWorkflows(repo);

      // Update state with the new data
      setWorkflows(workflowsData || []);
      setWorkflowRuns(runsData.slice(0, 20) || []); // Show latest 20 runs
    } catch (err) {
      console.error('Failed to load pipeline data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load pipeline data');
    } finally {
      setLoading(false);
    }
  }, [selectedRepo]);

  useEffect(() => {
    loadPipelineData();
  }, [loadPipelineData]);

  const refreshData = async () => {
    setRefreshing(true);
    await loadPipelineData();
    setRefreshing(false);
  };

  const getStatusIcon = (status: string, conclusion?: string) => {
    if (status === 'in_progress' || status === 'queued') {
      return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
    }

    switch (conclusion) {
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'failure':
      case 'timed_out':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'cancelled':
        return <Square className="h-4 w-4 text-gray-500" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string, conclusion?: string) => {
    if (status === 'in_progress') {
      return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Running</Badge>;
    }
    if (status === 'queued') {
      return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Queued</Badge>;
    }

    switch (conclusion) {
      case 'success':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Success</Badge>;
      case 'failure':
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">Failed</Badge>;
      case 'cancelled':
        return <Badge className="bg-gray-500/10 text-gray-600 border-gray-500/20">Cancelled</Badge>;
      case 'timed_out':
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">Timed Out</Badge>;
      default:
        return <Badge className="bg-gray-500/10 text-gray-600 border-gray-500/20">Unknown</Badge>;
    }
  };

  const formatDuration = (run: WorkflowRun) => {
    if (!run.run_started_at || !run.updated_at) return 'N/A';

    const start = new Date(run.run_started_at).getTime();
    const end = new Date(run.updated_at).getTime();
    const duration = end - start;

    const minutes = Math.floor(duration / (1000 * 60));
    const seconds = Math.floor((duration % (1000 * 60)) / 1000);

    return `${minutes}m ${seconds}s`;
  };

  const handleRunAction = async (run: WorkflowRun, action: 'cancel' | 'rerun') => {
    try {
      // For now, we'll show an error message for Azure DevOps
      // since pipeline actions are not yet implemented in the Azure DevOps provider
      if (config?.provider === 'azure-devops') {
        setError(`${action} action is not yet supported for Azure DevOps pipelines`);
        return;
      }

      await refreshData();
    } catch (err) {
      console.error(`Failed to ${action} pipeline run:`, err);
      setError(`Failed to ${action} pipeline run: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Pipeline Monitoring</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Real-time monitoring of your {config?.provider === 'azure-devops' ? 'Azure DevOps' : 'GitHub Actions'} pipelines
          </p>
        </div>

        <div className="space-y-6">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardContent className="p-6">
                <div className="animate-pulse">
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2"></div>
                  <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Pipeline Monitoring</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Real-time monitoring of your GitHub Actions workflows
          </p>
        </div>

        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <XCircle className="h-16 w-16 mx-auto mb-4 text-red-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Failed to Load Pipelines
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error}
            </p>
            <Button onClick={loadPipelineData} className="bg-blue-500 hover:bg-blue-600">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Pipeline Monitoring</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Real-time monitoring of your GitHub Actions workflows
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedRepo}
            onChange={(e) => setSelectedRepo(e.target.value)}
            className="px-3 py-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-lg text-sm"
          >
            {repositories.map((repo) => (
              <option key={repo.full_name} value={repo.full_name}>{repo.full_name}</option>
            ))}
          </select>

          <select
            value={selectedPipeline}
            onChange={(e) => setSelectedPipeline(e.target.value)}
            className="px-3 py-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-lg text-sm max-w-[200px]"
          >
            <option value="all">All Pipelines</option>
            {workflows.map((workflow) => (
              <option key={workflow.id} value={workflow.id}>{workflow.name}</option>
            ))}
          </select>

          <Button
            onClick={refreshData}
            disabled={refreshing}
            variant="outline"
            size="sm"
            className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Workflows Summary */}
      <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
            Active {config?.provider === 'azure-devops' ? 'Pipelines' : 'Workflows'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {workflows.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workflows
                .filter(w => selectedPipeline === 'all' || w.id.toString() === selectedPipeline.toString())
                .map((workflow) => (
                  <div
                    key={workflow.id}
                    className="p-4 bg-gray-50/50 dark:bg-gray-800/50 rounded-lg border border-gray-200/50 dark:border-gray-700/50"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-gray-900 dark:text-white">{workflow.name}</h4>
                      <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                        {workflow.state}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                      {workflow.path}
                    </p>
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>Updated: {new Date(workflow.updated_at).toLocaleDateString()}</span>
                      <a
                        href={workflow.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-blue-500 hover:text-blue-600"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View
                      </a>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <GitBranch className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600 dark:text-gray-400">No workflows found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Workflow Runs */}
      <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
            Recent {config?.provider === 'azure-devops' ? 'Pipeline' : 'Workflow'} Runs
          </CardTitle>
        </CardHeader>
        <CardContent>
          {workflowRuns.length > 0 ? (
            <div className="space-y-4">

              {workflowRuns
                .filter(run => {
                  if (selectedPipeline === 'all') return true;
                  // For Azure DevOps, run.name might match pipeline name, or we need to match via ID if available.
                  // Ideally, run should have pipeline_id. 
                  // For now, let's try to match by name if ID match fails or isn't obvious.
                  // Actually, workflows have IDs. Runs have IDs. 
                  // We need to know which pipeline a run belongs to.
                  // In GitHub, run has workflow_id. In Azure, it's less direct in our mapped type.
                  // Let's assume we can filter by name if we can't by ID.
                  const pipeline = workflows.find(w => w.id.toString() === selectedPipeline.toString());
                  return pipeline ? run.name.includes(pipeline.name) || (run.head_branch && run.head_branch === pipeline.path) : true;
                })
                .map((run) => (
                  <div
                    key={run.id}
                    className="p-4 bg-gray-50/50 dark:bg-gray-800/50 rounded-lg border border-gray-200/50 dark:border-gray-700/50"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(run.status, run.conclusion)}
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white">{run.name}</h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            #{run.run_number} • {run.head_branch}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {getStatusBadge(run.status, run.conclusion)}

                        {run.status === 'in_progress' && (
                          <Button
                            onClick={() => handleRunAction(run, 'cancel')}
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                          >
                            <Square className="h-3 w-3" />
                          </Button>
                        )}

                        {run.status === 'completed' && run.conclusion === 'failure' && (
                          <Button
                            onClick={() => handleRunAction(run, 'rerun')}
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </Button>
                        )}

                        <a
                          href={run.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-600"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        <span>{run.actor?.login || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <GitCommit className="h-4 w-4" />
                        <span>{run.head_sha?.substring(0, 7) || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Timer className="h-4 w-4" />
                        <span>{formatDuration(run)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(run.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <RefreshCw className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600 dark:text-gray-400">No recent workflow runs</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Pipelines;
