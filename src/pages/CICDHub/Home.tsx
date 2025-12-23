import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Activity,
  Play,
  Settings,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Database,
  Users,
  Calendar,
  ExternalLink
} from 'lucide-react';
import { cicdService } from '@/services/cicd/service';
import { WorkflowRun, Repository, PipelineMetrics } from '@/types/cicd';

const Home = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [recentRuns, setRecentRuns] = useState<WorkflowRun[]>([]);
  const [metrics, setMetrics] = useState<PipelineMetrics | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const settings = cicdService.getConfig();
      if (!settings?.apiKey) {
        setIsLoading(false);
        return;
      }

      // Load repositories
      const repos = await cicdService.getRepositories();
      setRepositories(repos);

      // Load recent workflow runs from all repositories
      if (repos.length > 0) {
        const allRuns: WorkflowRun[] = [];
        for (const repo of repos.slice(0, 3)) { // Limit to first 3 repos for performance
          try {
            const runs = await cicdService.getWorkflowRuns(repo.full_name);
            allRuns.push(...runs.slice(0, 10)); // Get latest 10 runs per repo
          } catch (error) {
            console.error(`Failed to load runs for ${repo.full_name}:`, error);
          }
        }
        
        // Sort by creation date and take latest 20
        const sortedRuns = allRuns
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, 20);
        
        setRecentRuns(sortedRuns);

        // Calculate metrics from the first repository
        if (repos.length > 0) {
          const repoMetrics = await cicdService.getPipelineMetrics(repos[0].full_name);
          setMetrics(repoMetrics);
        }
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const refreshData = async () => {
    setIsRefreshing(true);
    await loadDashboardData();
    setIsRefreshing(false);
  };

  // Check if CI/CD settings are configured
  const settings = cicdService.getConfig();
  if (!settings?.apiKey && !isLoading) {
    return (
      <div className="space-y-8">
        <FloatingElement delay={0.2} duration={6}>
          <GlowingCard glowColor="blue">
            <div className="p-12 text-center">
              <div className="w-16 h-16 bg-blue-500/10 dark:bg-blue-400/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Settings className="h-8 w-8 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                CI/CD Integration Setup Required
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md mx-auto">
                To use the CI/CD Hub features, you need to configure your GitHub or Azure DevOps settings including your access token.
              </p>
              <Button 
                onClick={() => navigate('/cicdhub/settings')}
                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl"
              >
                <Settings className="h-4 w-4 mr-2" />
                Configure CI/CD Settings
              </Button>
            </div>
          </GlowingCard>
        </FloatingElement>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => (
            <FloatingElement key={i} delay={0.1 * i} duration={6}>
              <GlowingCard glowColor="blue">
                <div className="p-6">
                  <div className="animate-pulse">
                    <div className="h-4 bg-blue-200/50 dark:bg-blue-700/50 rounded w-3/4 mb-2"></div>
                    <div className="h-8 bg-blue-200/50 dark:bg-blue-700/50 rounded w-1/2"></div>
                  </div>
                </div>
              </GlowingCard>
            </FloatingElement>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Welcome Section with iOS styling */}
      <FloatingElement delay={0.2} duration={6}>
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-blue-200/30 dark:border-blue-400/20 mb-6">
            <PulsingDot color="blue" size="sm" />
            CI/CD Dashboard
          </div>
          <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white mb-6">
            Pipeline Intelligence
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light leading-relaxed">
            Monitor your GitHub Actions workflows and deployments with real-time insights
          </p>
        </div>
      </FloatingElement>
        
      {/* Header Actions with iOS styling */}
      <FloatingElement delay={0.4} duration={6}>
        <div className="flex items-center justify-center gap-4">
          <Button
            onClick={refreshData}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white px-6 py-3 rounded-2xl font-medium transition-all duration-300 transform hover:scale-105"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </Button>
          
          <Button
            onClick={() => navigate('/cicdhub/settings')}
            className="group relative overflow-hidden bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl text-gray-900 dark:text-white px-6 py-3 rounded-2xl font-medium border border-gray-200/50 dark:border-gray-700/50 hover:bg-white/90 dark:hover:bg-slate-900/90 transition-all duration-300 transform hover:scale-105"
          >
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </div>
          </Button>
        </div>
      </FloatingElement>

      {/* Enhanced iOS-style Stats Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <FloatingElement delay={0.6} duration={7}>
          <GlowingCard glowColor="blue">
            <div className="p-6 text-center">
              <div className="flex items-center justify-center mb-4">
                <div className="p-4 bg-blue-500/10 rounded-2xl">
                  <Database className="h-8 w-8 text-blue-500" />
                </div>
              </div>
              <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                {repositories.length}
              </div>
              <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Repositories
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-center gap-1">
                <PulsingDot color="blue" size="sm" />
                Active Projects
              </div>
            </div>
          </GlowingCard>
        </FloatingElement>

        <FloatingElement delay={0.8} duration={8}>
          <GlowingCard glowColor="emerald">
            <div className="p-6 text-center">
              <div className="flex items-center justify-center mb-4">
                <div className="p-4 bg-emerald-500/10 rounded-2xl">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                </div>
              </div>
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className="text-3xl font-light text-gray-900 dark:text-white">
                  {metrics ? `${Math.round(metrics.successRate)}%` : 'N/A'}
                </div>
                {metrics && metrics.successRate >= 90 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-500" />
                )}
              </div>
              <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Success Rate
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-center gap-1">
                <PulsingDot color="emerald" size="sm" />
                Pipeline Health
              </div>
            </div>
          </GlowingCard>
        </FloatingElement>

        <FloatingElement delay={1.0} duration={9}>
          <GlowingCard glowColor="purple">
            <div className="p-6 text-center">
              <div className="flex items-center justify-center mb-4">
                <div className="p-4 bg-purple-500/10 rounded-2xl">
                  <Activity className="h-8 w-8 text-purple-500" />
                </div>
              </div>
              <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                {metrics ? metrics.totalRuns : recentRuns.length}
              </div>
              <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Total Runs
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-center gap-1">
                <PulsingDot color="purple" size="sm" />
                Workflow Executions
              </div>
            </div>
          </GlowingCard>
        </FloatingElement>

        <FloatingElement delay={1.2} duration={10}>
          <GlowingCard glowColor="orange">
            <div className="p-6 text-center">
              <div className="flex items-center justify-center mb-4">
                <div className="p-4 bg-orange-500/10 rounded-2xl">
                  <Clock className="h-8 w-8 text-orange-500" />
                </div>
              </div>
              <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                {metrics ? `${Math.round(metrics.averageDuration / 60000)}m` : 'N/A'}
              </div>
              <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Avg Duration
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-center gap-1">
                <PulsingDot color="orange" size="sm" />
                Execution Time
              </div>
            </div>
          </GlowingCard>
        </FloatingElement>
      </div>

      {/* Enhanced Quick Actions with iOS styling */}
      <FloatingElement delay={1.4} duration={8}>
        <GlowingCard glowColor="cyan">
          <div className="p-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-cyan-500/10 rounded-2xl">
                <Play className="h-6 w-6 text-cyan-500" />
              </div>
              <div>
                <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">Quick Actions</h3>
                <p className="text-gray-600 dark:text-gray-400 flex items-center gap-2">
                  <PulsingDot color="cyan" size="sm" />
                  Pipeline Management
                </p>
              </div>
            </div>
            
            <div className="grid md:grid-cols-3 gap-6">
              <button
                onClick={() => navigate('/cicdhub/workflows')}
                className="group relative overflow-hidden bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-all duration-300 transform hover:scale-105 text-left"
              >
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="p-3 bg-blue-500/10 rounded-2xl">
                    <GitBranch className="h-6 w-6 text-blue-500" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white mb-1">View Workflows</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Manage CI/CD pipelines</div>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => navigate('/cicdhub/pipelines')}
                className="group relative overflow-hidden bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-all duration-300 transform hover:scale-105 text-left"
              >
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="p-3 bg-purple-500/10 rounded-2xl">
                    <Activity className="h-6 w-6 text-purple-500" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white mb-1">Monitor Pipelines</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Track execution status</div>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => navigate('/cicdhub/deployments')}
                className="group relative overflow-hidden bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-2xl border border-gray-200/50 dark:border-gray-700/50 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-all duration-300 transform hover:scale-105 text-left"
              >
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="p-3 bg-emerald-500/10 rounded-2xl">
                    <Play className="h-6 w-6 text-emerald-500" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white mb-1">Deployments</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Manage releases</div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </GlowingCard>
      </FloatingElement>

      {/* Enhanced Empty State with iOS styling */}
      {/* <FloatingElement delay={1.6} duration={9}>
        <div className="text-center py-16">
          <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/60 dark:from-blue-900/20 dark:to-blue-800/30 backdrop-blur-2xl rounded-3xl p-12 shadow-xl border border-blue-200/30 dark:border-blue-700/30 max-w-md mx-auto">
            <div className="flex justify-center mb-6">
              <div className="p-4 bg-blue-500/10 rounded-2xl">
                <Activity className="h-12 w-12 text-blue-500" />
              </div>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Configure GitHub Integration
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6 leading-relaxed">
              Connect your GitHub account to view workflow runs and pipeline metrics
            </p>
            <button
              onClick={() => navigate('/cicdhub/settings')}
              className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-2xl font-medium transition-all duration-300 transform hover:scale-105"
            >
              <Settings className="h-4 w-4" />
              <span>Go to Settings</span>
            </button>
          </div>
        </div>
      </FloatingElement> */}
    </div>
  );
};

export default Home;
