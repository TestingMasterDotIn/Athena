import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Database, 
  Clock, 
  Download, 
  ExternalLink, 
  RefreshCw,
  FileArchive,
  Calendar,
  HardDrive,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { Artifact, CICDConfig, Repository, WorkflowRun } from '@/services/cicd/providers/base';

interface WorkflowRunWithArtifacts extends WorkflowRun {
  artifacts?: Artifact[];
}

const Artifacts = () => {
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRunWithArtifacts[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingArtifact, setDownloadingArtifact] = useState<string | null>(null);
  const [config, setConfig] = useState<CICDConfig | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const loadArtifactsData = useCallback(async () => {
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

      // Load recent workflow runs and their artifacts
      const runs = await cicdService.getWorkflowRuns(repo);
      const recentRuns = runs.slice(0, 10); // Get latest 10 runs

      // For now, we don't have a direct way to get artifacts per run in Azure DevOps
      // So we'll just show the workflow runs and handle artifact viewing differently for each provider
      const runsWithArtifactsFiltered = config?.provider === 'azure-devops'
        ? recentRuns.map(run => ({ ...run, artifacts: [] }))
        : recentRuns;

      setWorkflowRuns(runsWithArtifactsFiltered);
    } catch (err) {
      console.error('Failed to load artifacts data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load artifacts data');
    } finally {
      setLoading(false);
    }
  }, [selectedRepo, config?.provider]);

  useEffect(() => {
    loadArtifactsData();
  }, [loadArtifactsData]);

  const refreshData = async () => {
    setRefreshing(true);
    await loadArtifactsData();
    setRefreshing(false);
  };

  const downloadArtifact = async (artifact: Artifact) => {
    try {
      setDownloadingArtifact(artifact.id);

      // In the future, implement artifact downloading for Azure DevOps
      if (config?.provider === 'azure-devops') {
        setError('Artifact downloading is not yet supported for Azure DevOps');
        return;
      }

      // For GitHub, open the artifact URL in a new window/tab
      window.open(artifact.url, '_blank');
    } catch (err) {
      console.error('Failed to download artifact:', err);
      alert(`Failed to download artifact: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setDownloadingArtifact(null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Build Artifacts</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and download build artifacts from your workflows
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Build Artifacts</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and download build artifacts from your workflows
          </p>
        </div>

        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <AlertCircle className="h-16 w-16 mx-auto mb-4 text-red-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Failed to Load Artifacts
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error}
            </p>
            <Button onClick={loadArtifactsData} className="bg-blue-500 hover:bg-blue-600">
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Build Artifacts</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage and download build artifacts from your workflows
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

      {workflowRuns.length > 0 ? (
        <div className="space-y-6">
          {workflowRuns.map((run) => (
            <Card key={run.id} className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                      {run.name}
                    </CardTitle>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      Run #{run.run_number} • {run.head_branch} • {new Date(run.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge className={`${
                    run.conclusion === 'success' 
                      ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                      : 'bg-red-500/10 text-red-600 border-red-500/20'
                  }`}>
                    {run.conclusion || run.status}
                  </Badge>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="space-y-3">
                  {run.artifacts?.map((artifact) => (
                    <div
                      key={artifact.id}
                      className="flex items-center justify-between p-3 bg-gray-50/50 dark:bg-gray-800/50 rounded-lg border border-gray-200/50 dark:border-gray-700/50"
                    >
                      <div className="flex items-center gap-3">
                        <FileArchive className="h-5 w-5 text-blue-500" />
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white">
                            {artifact.name}
                          </h4>
                          <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                            <div className="flex items-center gap-1">
                              <HardDrive className="h-3 w-3" />
                              <span>{formatFileSize(artifact.size || 0)}</span>
                            </div>
                            {/* Timestamp removed as it's not available in the Artifact interface */}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                          <Button
                            onClick={() => downloadArtifact(artifact)}
                            disabled={downloadingArtifact === artifact.id}
                            size="sm"
                            className="bg-blue-500 hover:bg-blue-600 text-white"
                          >
                            {downloadingArtifact === artifact.id ? (
                              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4 mr-2" />
                            )}
                            {downloadingArtifact === artifact.id ? 'Downloading...' : 'Download'}
                          </Button>
                        
                        <a
                          href={artifact.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-600"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <Database className="h-16 w-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              No Artifacts Found
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              No build artifacts were found from recent workflow runs.
            </p>
            <Button onClick={refreshData} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Artifacts;
