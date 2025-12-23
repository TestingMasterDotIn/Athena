import { 
  WorkflowRun, 
  Workflow, 
  Job, 
  Repository, 
  PipelineMetrics, 
  DeploymentEnvironment, 
  Deployment,
  GitHubSettings,
  WorkflowTriggerInput 
} from '@/types/cicd';

class GitHubService {
  private baseUrl = 'https://api.github.com';
  private settings: GitHubSettings | null = null;

  constructor() {
    this.loadSettings();
  }

  private loadSettings(): void {
    const stored = localStorage.getItem('github-settings');
    if (stored) {
      this.settings = JSON.parse(stored);
    }
  }

  saveSettings(settings: GitHubSettings): void {
    this.settings = settings;
    localStorage.setItem('github-settings', JSON.stringify(settings));
  }

  getSettings(): GitHubSettings | null {
    return this.settings;
  }

  private getHeaders(): HeadersInit {
    if (!this.settings?.token) {
      throw new Error('GitHub token not configured');
    }
    return {
      'Authorization': `Bearer ${this.settings.token}`,
      'Accept': 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    };
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      headers: this.getHeaders(),
      ...options,
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  // Test API connection
  async testConnection(): Promise<{ success: boolean; user?: { login: string; name: string; email: string; }; error?: string }> {
    try {
      const user = await this.request<{ login: string; name: string; email: string; }>('/user');
      return { success: true, user };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Repository operations
  async getRepositories(): Promise<Repository[]> {
    if (!this.settings?.repositories.length) {
      return [];
    }

    const repos = await Promise.allSettled(
      this.settings.repositories.map(repo => 
        this.request<Repository>(`/repos/${repo}`)
      )
    );

    return repos
      .filter((result): result is PromiseFulfilledResult<Repository> => 
        result.status === 'fulfilled'
      )
      .map(result => result.value);
  }

  // Fetch all repositories available to the user
  async getAllAvailableRepositories(): Promise<Repository[]> {
    const allRepos: Repository[] = [];
    let page = 1;
    const perPage = 100;

    try {
      while (true) {
        // Get user's own repositories
        const userRepos = await this.request<Repository[]>(`/user/repos?page=${page}&per_page=${perPage}&sort=updated&affiliation=owner,collaborator,organization_member`);
        
        if (userRepos.length === 0) break;
        
        allRepos.push(...userRepos);
        
        if (userRepos.length < perPage) break;
        page++;
      }

      // Sort by updated date (most recent first)
      return allRepos.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    } catch (error) {
      console.error('Failed to fetch available repositories:', error);
      return [];
    }
  }

  // Workflow operations
  async getWorkflows(repo: string): Promise<Workflow[]> {
    const response = await this.request<{ workflows: Workflow[] }>(`/repos/${repo}/actions/workflows`);
    return response.workflows;
  }

  async getWorkflowRuns(repo: string, workflow_id?: string): Promise<WorkflowRun[]> {
    let endpoint = `/repos/${repo}/actions/runs?per_page=50`;
    if (workflow_id) {
      endpoint += `&workflow_id=${workflow_id}`;
    }
    
    const response = await this.request<{ workflow_runs: WorkflowRun[] }>(endpoint);
    return response.workflow_runs;
  }

  async getWorkflowRun(repo: string, runId: number): Promise<WorkflowRun> {
    return this.request<WorkflowRun>(`/repos/${repo}/actions/runs/${runId}`);
  }

  async triggerWorkflow(repo: string, workflow_id: string, inputs: WorkflowTriggerInput): Promise<void> {
    await this.request(`/repos/${repo}/actions/workflows/${workflow_id}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({
        ref: inputs.ref,
        inputs: inputs.inputs,
      }),
    });
  }

  async cancelWorkflowRun(repo: string, runId: number): Promise<void> {
    await this.request(`/repos/${repo}/actions/runs/${runId}/cancel`, {
      method: 'POST',
    });
  }

  async rerunWorkflowRun(repo: string, runId: number): Promise<void> {
    await this.request(`/repos/${repo}/actions/runs/${runId}/rerun`, {
      method: 'POST',
    });
  }

  // Job operations
  async getJobs(repo: string, runId: number): Promise<Job[]> {
    const response = await this.request<{ jobs: Job[] }>(`/repos/${repo}/actions/runs/${runId}/jobs`);
    return response.jobs;
  }

  // Deployment operations
  async getDeployments(repo: string): Promise<Deployment[]> {
    return this.request<Deployment[]>(`/repos/${repo}/deployments`);
  }

  async getEnvironments(repo: string): Promise<DeploymentEnvironment[]> {
    const response = await this.request<{ environments: DeploymentEnvironment[] }>(`/repos/${repo}/environments`);
    return response.environments;
  }

  // Analytics and metrics
  async getPipelineMetrics(repo: string, days: number = 30): Promise<PipelineMetrics> {
    const since = new Date();
    since.setDate(since.getDate() - days);
    
    const runs = await this.getWorkflowRuns(repo);
    const recentRuns = runs.filter(run => 
      new Date(run.created_at) >= since && run.status === 'completed'
    );

    const totalRuns = recentRuns.length;
    const successfulRuns = recentRuns.filter(run => run.conclusion === 'success');
    const failedRuns = recentRuns.filter(run => run.conclusion === 'failure');
    
    const successRate = totalRuns > 0 ? (successfulRuns.length / totalRuns) * 100 : 0;
    
    // Calculate duration for completed runs
    const durations = recentRuns
      .filter(run => run.run_started_at && run.updated_at)
      .map(run => {
        const start = new Date(run.run_started_at).getTime();
        const end = new Date(run.updated_at).getTime();
        return end - start;
      });
    
    const averageDuration = durations.length > 0 
      ? durations.reduce((sum, duration) => sum + duration, 0) / durations.length
      : 0;

    const totalDuration = durations.reduce((sum, duration) => sum + duration, 0);

    // Generate trends data (daily aggregation)
    const trendsMap = new Map<string, { success: number; failure: number; durations: number[] }>();
    
    recentRuns.forEach(run => {
      const date = new Date(run.created_at).toISOString().split('T')[0];
      const existing = trendsMap.get(date) || { success: 0, failure: 0, durations: [] };
      
      if (run.conclusion === 'success') existing.success++;
      if (run.conclusion === 'failure') existing.failure++;
      
      if (run.run_started_at && run.updated_at) {
        const duration = new Date(run.updated_at).getTime() - new Date(run.run_started_at).getTime();
        existing.durations.push(duration);
      }
      
      trendsMap.set(date, existing);
    });

    const trendsData = Array.from(trendsMap.entries())
      .map(([date, data]) => ({
        date,
        success: data.success,
        failure: data.failure,
        duration: data.durations.length > 0 
          ? data.durations.reduce((sum, d) => sum + d, 0) / data.durations.length 
          : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalRuns,
      successRate,
      averageDuration,
      failureCount: failedRuns.length,
      totalDuration,
      trendsData,
    };
  }

  // Artifacts
  async getArtifacts(repo: string, runId: number): Promise<Array<{
    id: number;
    name: string;
    size_in_bytes: number;
    url: string;
    archive_download_url: string;
    expired: boolean;
    created_at: string;
    updated_at: string;
  }>> {
    const response = await this.request<{ artifacts: Array<{
      id: number;
      name: string;
      size_in_bytes: number;
      url: string;
      archive_download_url: string;
      expired: boolean;
      created_at: string;
      updated_at: string;
    }> }>(`/repos/${repo}/actions/runs/${runId}/artifacts`);
    return response.artifacts;
  }

  async downloadArtifact(repo: string, artifactId: number): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/repos/${repo}/actions/artifacts/${artifactId}/zip`, {
      headers: this.getHeaders(),
    });
    
    if (!response.ok) {
      throw new Error(`Failed to download artifact: ${response.status}`);
    }
    
    return response.blob();
  }
}

export const githubService = new GitHubService();
