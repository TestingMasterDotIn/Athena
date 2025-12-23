import { CICDProvider, CICDConfig, Repository, WorkflowRun, Workflow, PipelineMetrics, Pipeline, Deployment, Artifact, TestRun } from './base';
import { providerRegistry } from './registry';

export class GitHubProvider implements CICDProvider {
  private baseUrl: string = 'https://api.github.com';
  private headers: Headers;

  constructor(private config: CICDConfig) {
    if (!config.apiKey) {
      throw new Error('GitHub API key is required');
    }

    this.headers = new Headers({
      'Authorization': `token ${config.apiKey}`,
      'Accept': 'application/vnd.github.v3+json'
    });
  }

  async testConnection(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/user`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to connect to GitHub');
    }
  }

  async getAllRepositories(): Promise<Repository[]> {
    const response = await fetch(`${this.baseUrl}/user/repos?per_page=100&sort=updated`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to fetch repositories');
    }

    const repos = await response.json();
    return repos.map(this.mapGitHubRepo);
  }

  async getRepositories(): Promise<Repository[]> {
    const allRepos = await this.getAllRepositories();

    if (!this.config.repositories || this.config.repositories.length === 0) {
      return [];
    }

    return allRepos.filter(repo => this.config.repositories?.includes(repo.full_name));
  }

  async getWorkflows(repoFullName: string): Promise<Workflow[]> {
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/actions/workflows`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to fetch workflows');
    }

    const { workflows } = await response.json();
    return workflows;
  }

  async getWorkflowRuns(repoFullName: string): Promise<WorkflowRun[]> {
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/actions/runs`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to fetch workflow runs');
    }

    const { workflow_runs } = await response.json();
    return workflow_runs;
  }

  async getPipelineMetrics(repoFullName: string): Promise<PipelineMetrics> {
    const runs = await this.getWorkflowRuns(repoFullName);

    const totalRuns = runs.length;
    const successCount = runs.filter(run => run.conclusion === 'success').length;
    const inProgressCount = runs.filter(run => run.status === 'in_progress').length;
    const failureCount = runs.filter(run => run.conclusion === 'failure').length;

    const durations = runs
      .filter(run => run.conclusion === 'success' && run.updated_at && run.created_at)
      .map(run => {
        const start = new Date(run.created_at).getTime();
        const end = new Date(run.updated_at).getTime();
        return end - start;
      });

    const averageDuration = durations.length
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 0;

    // Calculate trends data (last 30 days)
    const trendsMap = new Map<string, { success: number; failure: number; duration: number; count: number }>();

    // Initialize last 30 days
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      trendsMap.set(dateStr, { success: 0, failure: 0, duration: 0, count: 0 });
    }

    runs.forEach(run => {
      if (!run.created_at) return;
      const dateStr = new Date(run.created_at).toISOString().split('T')[0];
      if (trendsMap.has(dateStr)) {
        const stats = trendsMap.get(dateStr)!;
        if (run.conclusion === 'success') {
          stats.success++;
          if (run.updated_at) {
            const duration = new Date(run.updated_at).getTime() - new Date(run.created_at).getTime();
            stats.duration += duration;
            stats.count++;
          }
        } else if (run.conclusion === 'failure') {
          stats.failure++;
        }
      }
    });

    const trendsData = Array.from(trendsMap.entries()).map(([date, stats]) => ({
      date,
      success: stats.success,
      failure: stats.failure,
      duration: stats.count > 0 ? Math.round(stats.duration / stats.count) : 0
    }));

    return {
      successRate: totalRuns ? (successCount / totalRuns) * 100 : 0,
      totalRuns,
      averageDuration,
      failureCount,
      inProgressCount,
      trendsData
    };
  }

  async getPipelines(repoFullName: string): Promise<Pipeline[]> {
    const workflows = await this.getWorkflows(repoFullName);
    return workflows.map(workflow => ({
      id: workflow.id.toString(),
      name: workflow.name,
      path: workflow.path,
      status: workflow.state === 'active' ? 'succeeded' : 'failed', // Simplified mapping
      url: workflow.html_url
    }));
  }

  async getDeployments(repoFullName: string): Promise<Deployment[]> {
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/deployments`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to fetch deployments');
    }

    const deployments = await response.json() as GitHubDeployment[];
    return deployments.map(d => ({
      id: d.id.toString(),
      name: d.environment,
      status: d.state,
      url: d.url,
      created_at: d.created_at,
      updated_at: d.updated_at
    }));
  }

  async getArtifacts(repoFullName: string, runId: string): Promise<Artifact[]> {
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/actions/runs/${runId}/artifacts`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to fetch artifacts');
    }

    const { artifacts } = await response.json();
    return artifacts.map((a: GitHubArtifact) => ({
      id: a.id.toString(),
      name: a.name,
      size: a.size_in_bytes,
      url: a.archive_download_url
    }));
  }

  async downloadArtifact(repoFullName: string, artifactId: string): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/actions/artifacts/${artifactId}/zip`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to download artifact');
    }

    return response.blob();
  }

  async getTestRuns(repoFullName: string, runId: string): Promise<TestRun[]> {
    // GitHub doesn't have a native Test API, so we look for Check Runs that look like tests
    const response = await fetch(`${this.baseUrl}/repos/${repoFullName}/commits/${runId}/check-runs`, {
      headers: this.headers
    });

    if (!response.ok) {
      return [];
    }

    const { check_runs } = await response.json();

    // Filter for checks that might be tests (this is a heuristic)
    const testChecks = check_runs.filter((check: any) =>
      check.name.toLowerCase().includes('test') ||
      check.name.toLowerCase().includes('coverage') ||
      check.output?.summary?.toLowerCase().includes('test')
    );

    return testChecks.map((check: any) => ({
      id: check.id.toString(),
      name: check.name,
      status: check.status === 'completed' ? 'completed' : 'in_progress',
      result: check.conclusion === 'success' ? 'passed' : check.conclusion === 'failure' ? 'failed' : 'neutral',
      totalTests: 0, // GitHub checks don't standardize this
      passedTests: 0,
      failedTests: check.conclusion === 'failure' ? 1 : 0,
      skippedTests: 0,
      duration: new Date(check.completed_at).getTime() - new Date(check.started_at).getTime(),
      created_at: check.started_at,
      url: check.html_url
    }));
  }

  private mapGitHubRepo(repo: GitHubRepo): Repository {
    return {
      id: repo.id.toString(),
      name: repo.name,
      full_name: repo.full_name,
      description: repo.description,
      private: repo.private,
      url: repo.html_url,
      stargazers_count: repo.stargazers_count,
      watchers_count: repo.watchers_count
    };
  }
}

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  html_url: string;
  stargazers_count: number;
  watchers_count: number;
}

interface GitHubDeployment {
  id: number;
  environment: string;
  state: string;
  url: string;
  created_at: string;
  updated_at: string;
}

interface GitHubArtifact {
  id: number;
  name: string;
  size_in_bytes: number;
  archive_download_url: string;
}

// Register the provider
providerRegistry.registerProvider('github', (config: CICDConfig) => new GitHubProvider(config));
