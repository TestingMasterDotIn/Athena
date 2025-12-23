import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Play,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Globe,
  Server,
  GitBranch,
  Calendar,
  User
} from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { Deployment, CICDConfig, Repository } from '@/services/cicd/providers/base';

const Deployments = () => {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [config, setConfig] = useState<CICDConfig | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const loadDeploymentData = useCallback(async () => {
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

      // Load deployments using CICD service
      const deploymentsData = await cicdService.getDeployments(repo);
      setDeployments(deploymentsData.slice(0, 20)); // Show latest 20 deployments
    } catch (err) {
      console.error('Failed to load deployment data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load deployment data');
    } finally {
      setLoading(false);
    }
  }, [selectedRepo]);

  useEffect(() => {
    loadDeploymentData();
  }, [loadDeploymentData]);

  const refreshData = async () => {
    setRefreshing(true);
    await loadDeploymentData();
    setRefreshing(false);
  };

  const getStatusBadge = (state: string) => {
    switch (state) {
      case 'success':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Success</Badge>;
      case 'error':
      case 'failure':
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">Failed</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Pending</Badge>;
      case 'in_progress':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">In Progress</Badge>;
      case 'queued':
        return <Badge className="bg-gray-500/10 text-gray-600 border-gray-500/20">Queued</Badge>;
      default:
        return <Badge className="bg-gray-500/10 text-gray-600 border-gray-500/20">{state}</Badge>;
    }
  };

  const getStatusIcon = (state: string) => {
    switch (state) {
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'error':
      case 'failure':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending':
      case 'queued':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'in_progress':
        return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Deployment Tracking</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Monitor deployments across different environments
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Deployment Tracking</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Monitor deployments across different environments
          </p>
        </div>

        <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-12 text-center">
            <XCircle className="h-16 w-16 mx-auto mb-4 text-red-400" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Failed to Load Deployments
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error}
            </p>
            <Button onClick={loadDeploymentData} className="bg-blue-500 hover:bg-blue-600">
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
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Deployment Tracking</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Monitor deployments across different environments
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

      {/* Provider Info */}
      <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
            {config?.provider === 'azure-devops' ? 'Azure DevOps' : 'GitHub'} Deployments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p>Viewing deployment history for {selectedRepo}</p>
            {config?.provider === 'azure-devops' && (
              <p className="mt-2">Project: {config.project}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Recent Deployments */}
      <Card className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
            Recent Deployments
          </CardTitle>
        </CardHeader>
        <CardContent>
          {deployments.length > 0 ? (
            <div className="space-y-4">
              {deployments.map((deployment) => (
                <div
                  key={deployment.id}
                  className="p-4 bg-gray-50/50 dark:bg-gray-800/50 rounded-lg border border-gray-200/50 dark:border-gray-700/50"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <Server className="h-4 w-4 text-blue-500" />
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          {deployment.name}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Status: {deployment.status}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge className={`${deployment.status === 'succeeded'
                        ? 'bg-green-500/10 text-green-600 border-green-500/20'
                        : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                        }`}>
                        {deployment.status}
                      </Badge>
                      {deployment.url && (
                        <a
                          href={deployment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-600"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4" />
                      <span>Environment: {deployment.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>Started: {deployment.created_at ? new Date(deployment.created_at).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>Ended: {deployment.updated_at ? new Date(deployment.updated_at).toLocaleDateString() : 'N/A'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Play className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                No Deployments Found
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                No deployment history was found for this repository.
              </p>
              <Button onClick={refreshData} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Deployments;
