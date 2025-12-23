import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  GitPullRequest as WorkflowIcon, 
  Clock, 
  Play, 
  Code, 
  ExternalLink, 
  RefreshCw, 
  Settings,
  Calendar,
  GitBranch,
  FileText,
  Activity,
  Server
} from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { Workflow as WorkflowType, CICDConfig, Repository } from '@/services/cicd/providers/base';

const Workflows = () => {
  const [workflows, setWorkflows] = useState<WorkflowType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [triggeringWorkflow, setTriggeringWorkflow] = useState<string | null>(null);
  const [config, setConfig] = useState<CICDConfig | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const loadWorkflows = useCallback(async () => {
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

      // Get repositories
      const reposData = await cicdService.getRepositories();
      if (!reposData || reposData.length === 0) {
        setError('No repositories found. Please add repositories in Settings.');
        return;
      }
      setRepositories(reposData);

      const repo = selectedRepo || reposData[0].full_name;
      setSelectedRepo(repo);

      const workflowsData = await cicdService.getWorkflows(repo);
      setWorkflows(workflowsData || []);
    } catch (err) {
      console.error('Failed to load workflows:', err);
      setError(err instanceof Error ? err.message : 'Failed to load workflows');
    } finally {
      setLoading(false);
    }
  }, [selectedRepo]);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const refreshData = async () => {
    setRefreshing(true);
    await loadWorkflows();
    setRefreshing(false);
  };

  const triggerWorkflow = async (workflow: WorkflowType) => {
    try {
      setTriggeringWorkflow(workflow.id);

      // For now, we'll show an error message since manual triggering needs to be implemented
      // for each provider
      if (config?.provider === 'azure-devops') {
        setError('Manual pipeline triggering is not yet supported for Azure DevOps');
        return;
      }

      // Refresh workflows to show updated status
      await refreshData();
    } catch (err) {
      console.error('Failed to trigger workflow:', err);
      alert(`Failed to trigger workflow: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setTriggeringWorkflow(null);
    }
  };

  const canTrigger = (workflow: WorkflowType) => {
    if (config?.provider === 'azure-devops') {
      return false; // For now, disable manual triggering for Azure DevOps
    }
    return true; // Enable for GitHub until we have proper trigger detection
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Workflow Management</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and trigger {config?.provider === 'azure-devops' ? 'Azure DevOps Pipelines' : 'GitHub Actions workflows'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Workflow Management</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and trigger {config?.provider === 'azure-devops' ? 'Azure DevOps Pipelines' : 'GitHub Actions workflows'}
          </p>
        </div>

        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <WorkflowIcon className="h-16 w-16 mx-auto mb-4 text-red-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Failed to Load Workflows
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error}
            </p>
            <Button onClick={loadWorkflows} className="bg-blue-500 hover:bg-blue-600">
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Workflow Management</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and trigger GitHub Actions workflows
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

      {workflows.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workflows.map((workflow) => (
            <Card key={workflow.id} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 hover:shadow-lg transition-all duration-300">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <WorkflowIcon className="h-5 w-5 text-blue-500" />
                    <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                      {workflow.name}
                    </CardTitle>
                  </div>
                  <Badge 
                    className={`${
                      workflow.state === 'active' 
                        ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                        : 'bg-gray-500/10 text-gray-600 border-gray-500/20'
                    }`}
                  >
                    {workflow.state}
                  </Badge>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <FileText className="h-4 w-4" />
                    <span className="truncate">{workflow.path}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <Server className="h-4 w-4" />
                    <span>ID: {workflow.id}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    {canTrigger(workflow) ? (
                      <Button
                        onClick={() => triggerWorkflow(workflow)}
                        disabled={triggeringWorkflow === workflow.id}
                        size="sm"
                        className="bg-green-500 hover:bg-green-600 text-white"
                      >
                        {triggeringWorkflow === workflow.id ? (
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4 mr-2" />
                        )}
                        {triggeringWorkflow === workflow.id ? 'Triggering...' : 'Trigger'}
                      </Button>
                    ) : (
                      <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                        Auto-triggered
                      </Badge>
                    )}
                  </div>
                  
                  {workflow.url && (
                    <a
                      href={workflow.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-blue-500 hover:text-blue-600 text-sm"
                    >
                      <ExternalLink className="h-4 w-4" />
                      View
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <WorkflowIcon className="h-16 w-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              No Workflows Found
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {config?.provider === 'azure-devops' 
                ? 'No Azure DevOps pipelines were found in this project.'
                : 'No GitHub Actions workflows were found in this repository.'}
            </p>
            <div className="flex justify-center gap-3">
              <Button onClick={refreshData} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              {config?.provider === 'github' && (
                <a
                  href={`https://github.com/${selectedRepo}/actions`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                  Create Workflow
                </a>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Workflows;
