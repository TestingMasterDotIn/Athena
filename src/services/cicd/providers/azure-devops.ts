import { CICDProvider, CICDConfig, Repository, WorkflowRun, Workflow, PipelineMetrics, Pipeline, Deployment, Artifact, TestRun } from './base';
import { providerRegistry } from './registry';

export class AzureDevOpsProvider implements CICDProvider {
  private baseUrl: string;
  private headers: Headers;

  constructor(private config: CICDConfig) {
    if (!config.apiKey || !config.organizationUrl) {
      throw new Error('Azure DevOps API key and organization URL are required');
    }

    this.baseUrl = config.organizationUrl.replace(/\/$/, '');
    this.headers = new Headers({
      'Authorization': `Basic ${btoa(`:${config.apiKey}`)}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    });
  }

  private async request<T>(path: string, baseUrlOverride?: string): Promise<T> {
    const url = baseUrlOverride ? `${baseUrlOverride}/${path}` : `${this.baseUrl}/${path}`;
    const response = await fetch(url, {
      headers: this.headers
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`Azure DevOps API error for ${url}: ${error}`);
      throw new Error(`Azure DevOps API error: ${error}`);
    }

    return response.json();
  }

  private getVsrmUrl(): string {
    // If the URL is dev.azure.com, we need to switch to vsrm.dev.azure.com for release APIs
    if (this.baseUrl.includes('dev.azure.com')) {
      return this.baseUrl.replace('dev.azure.com', 'vsrm.dev.azure.com');
    }
    // For visualstudio.com, the user's curl suggests the main domain works or is preferred.
    // However, release APIs often reside on vsrm even for visualstudio.com.
    // Let's try to replace the hostname prefix if it's visualstudio.com
    // e.g. myorg.visualstudio.com -> myorg.vsrm.visualstudio.com
    if (this.baseUrl.includes('visualstudio.com')) {
      const url = new URL(this.baseUrl);
      if (!url.hostname.includes('vsrm.')) {
        url.hostname = url.hostname.replace('.visualstudio.com', '.vsrm.visualstudio.com');
        return url.toString().replace(/\/$/, '');
      }
    }
    return this.baseUrl;
  }

  async testConnection(): Promise<void> {
    const path = '_apis/projects?api-version=7.0';
    await this.request(path);
  }

  async getAllRepositories(): Promise<Repository[]> {
    if (!this.config.project) {
      throw new Error('Azure DevOps project is required');
    }

    const path = `${this.config.project}/_apis/git/repositories?api-version=7.0`;
    const response = await this.request<{
      value: Array<{
        id: string;
        name: string;
        url: string;
        project: { name: string };
        defaultBranch: string;
        size: number;
        remoteUrl: string;
      }>;
    }>(path);

    return response.value.map(this.mapAzureRepo.bind(this));
  }

  async getRepositories(): Promise<Repository[]> {
    const allRepos = await this.getAllRepositories();

    if (!this.config.repositories || this.config.repositories.length === 0) {
      return [];
    }

    return allRepos.filter(repo => this.config.repositories?.includes(repo.full_name));
  }

  private async getRepoIdFromFullName(repoFullName: string): Promise<string | undefined> {
    const repos = await this.getAllRepositories();
    const repo = repos.find(r => r.full_name === repoFullName);
    return repo?.id.toString();
  }

  async getWorkflows(repoFullName: string): Promise<Workflow[]> {
    if (!this.config.project) {
      throw new Error('Azure DevOps project is required');
    }

    const repoId = await this.getRepoIdFromFullName(repoFullName);
    if (!repoId) {
      console.warn(`Repository ${repoFullName} not found`);
      return [];
    }

    const path = `${this.config.project}/_apis/build/definitions?repositoryId=${repoId}&repositoryType=TfsGit&api-version=7.0`;
    const response = await this.request<{
      value: Array<{
        id: number;
        name: string;
        url: string;
        path: string;
        queueStatus: string;
        _links: { web: { href: string } };
      }>;
    }>(path);

    const buildWorkflows = response.value.map(pipeline => ({
      id: pipeline.id,
      name: pipeline.name,
      path: pipeline.path,
      state: pipeline.queueStatus === 'enabled' ? 'active' : 'inactive',
      url: pipeline._links.web.href,
      html_url: pipeline._links.web.href,
      badge_url: ''
    }));

    // Fetch Release Definitions
    try {
      const vsrmUrl = this.getVsrmUrl();
      const releasePath = `${this.config.project}/_apis/release/definitions?api-version=7.0&$expand=artifacts`;
      console.log('Fetching release definitions from:', `${vsrmUrl}/${releasePath}`);

      const releaseResponse = await this.request<{
        value: Array<{
          id: number;
          name: string;
          url: string;
          path: string;
          _links: { web: { href: string } };
          artifacts?: Array<{
            type: string;
            definitionReference?: {
              repository?: {
                id: string;
              };
              definition?: {
                id: string;
              };
            };
          }>;
        }>;
      }>(releasePath, vsrmUrl);

      console.log('Raw release definitions response:', releaseResponse.value.length, 'definitions found');
      if (releaseResponse.value.length > 0) {
        console.log('Sample artifact from first release:', JSON.stringify(releaseResponse.value[0].artifacts, null, 2));
      }

      const releaseWorkflows = releaseResponse.value
        .map(def => ({
          id: def.id,
          name: `(Release) ${def.name}`, // Prefix to distinguish
          path: def.path || '\\',
          state: 'active', // Release definitions don't have a simple active/inactive state in the list
          url: def._links.web.href,
          html_url: def._links.web.href,
          badge_url: ''
        }));

      console.log('Release workflows (NO FILTER):', releaseWorkflows.length);

      return [...buildWorkflows, ...releaseWorkflows];
    } catch (error) {
      console.warn('Failed to fetch release definitions:', error);
      return buildWorkflows;
    }
  }

  async getPipelines(): Promise<Pipeline[]> {
    if (!this.config.project) {
      throw new Error('Azure DevOps project is required');
    }

    const path = `${this.config.project}/_apis/build/builds?api-version=7.0`;
    const response = await this.request<{
      value: Array<{
        id: number;
        buildNumber: string;
        status: string;
        result: string;
        sourceBranch: string;
        finishTime: string;
        startTime: string;
        sourceVersion: string;
        _links: { web: { href: string } };
      }>;
    }>(path);

    return response.value.map(build => ({
      id: build.id.toString(),
      name: build.buildNumber,
      path: build.sourceBranch,
      status: this.mapStatus(build.status, build.result) as 'succeeded' | 'failed' | 'in_progress' | 'cancelled',
      url: build._links.web.href
    }));
  }

  private mapStatus(status: string, result: string): string {
    if (status === 'inProgress') return 'in_progress';
    if (result === 'succeeded') return 'succeeded';
    if (result === 'failed') return 'failed';
    return 'cancelled';
  }

  async getWorkflowRuns(repoFullName: string): Promise<WorkflowRun[]> {
    const repoId = await this.getRepoIdFromFullName(repoFullName);
    if (!repoId) return [];

    const path = `${this.config.project}/_apis/build/builds?repositoryId=${repoId}&repositoryType=TfsGit&api-version=7.0&$top=100`;

    const response = await this.request<{
      value: Array<{
        id: number;
        buildNumber: string;
        status: string;
        result: string;
        sourceBranch: string;
        startTime: string;
        finishTime: string;
        queueTime: string;
        url: string;
        _links: { web: { href: string } };
        requestedFor: {
          displayName: string;
          imageUrl: string;
        };
        sourceVersion: string;
      }>;
    }>(path);

    const buildRuns = response.value.map(build => ({
      id: build.id,
      name: build.buildNumber,
      status: this.mapBuildStatus(build.status),
      conclusion: this.mapBuildResult(build.result),
      created_at: build.queueTime,
      updated_at: build.finishTime || build.startTime,
      url: build._links.web.href,
      run_number: build.id, // Use ID as run number
      head_branch: build.sourceBranch,
      head_sha: build.sourceVersion,
      html_url: build._links.web.href
    }));

    // Fetch Release Runs
    try {
      const vsrmUrl = this.getVsrmUrl();
      const releasePath = `${this.config.project}/_apis/release/releases?api-version=7.0&$expand=artifacts&$top=50`;
      const releaseResponse = await this.request<{
        value: Array<{
          id: number;
          name: string;
          status: string;
          createdOn: string;
          modifiedOn: string;
          _links: { web: { href: string } };
          releaseDefinition: { name: string };
          artifacts?: Array<{
            type: string;
            definitionReference?: {
              repository?: {
                id: string;
                name: string;
              };
              definition?: {
                id: string;
              };
              branch?: {
                name: string;
              };
            };
          }>;
        }>;
      }>(releasePath, vsrmUrl);

      const releaseRuns = releaseResponse.value
        .map(rel => {
          return {
            id: rel.id,
            name: rel.name,
            status: rel.status === 'active' ? 'in_progress' : 'completed', // Simplified status mapping
            conclusion: 'success', // Releases don't have a simple success/fail on the top level, usually environments do. Assuming success for now or need deeper check.
            created_at: rel.createdOn,
            updated_at: rel.modifiedOn,
            url: rel._links.web.href,
            run_number: rel.id,
            head_branch: '', // Not easily available at top level without artifact inspection
            head_sha: '', // Not easily available at top level
            html_url: rel._links.web.href
          };
        });

      return [...buildRuns, ...releaseRuns].sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } catch (error) {
      console.warn('Failed to fetch release runs:', error);
      return buildRuns;
    }
  }

  async getPipelineMetrics(repoFullName: string): Promise<PipelineMetrics> {
    const repoId = await this.getRepoIdFromFullName(repoFullName);
    if (!repoId) {
      return {
        successRate: 0,
        totalRuns: 0,
        averageDuration: 0,
        failureCount: 0,
        inProgressCount: 0,
        trendsData: []
      };
    }

    const path = `${this.config.project}/_apis/build/builds?repositoryId=${repoId}&repositoryType=TfsGit&api-version=7.0&$top=100`;

    const response = await this.request<{
      value: Array<{
        status: string;
        result: string;
        startTime: string;
        finishTime: string;
      }>;
    }>(path);

    const builds = response.value;
    const completedBuilds = builds.filter(build =>
      this.mapBuildStatus(build.status) === 'completed'
    );
    const successfulBuilds = completedBuilds.filter(build =>
      this.mapBuildResult(build.result) === 'success'
    );
    const inProgressBuilds = builds.filter(build =>
      this.mapBuildStatus(build.status) === 'in_progress'
    );

    const durations = completedBuilds.map(build => {
      if (!build.startTime || !build.finishTime) return 0;
      return new Date(build.finishTime).getTime() - new Date(build.startTime).getTime();
    });

    const averageDuration = durations.length > 0
      ? durations.reduce((acc, dur) => acc + dur, 0) / durations.length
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

    builds.forEach(build => {
      if (!build.startTime) return;
      const dateStr = new Date(build.startTime).toISOString().split('T')[0];
      if (trendsMap.has(dateStr)) {
        const stats = trendsMap.get(dateStr)!;
        const result = this.mapBuildResult(build.result);

        if (result === 'success') {
          stats.success++;
          if (build.finishTime) {
            const duration = new Date(build.finishTime).getTime() - new Date(build.startTime).getTime();
            stats.duration += duration;
            stats.count++;
          }
        } else if (result === 'failure') {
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
      successRate: completedBuilds.length > 0
        ? (successfulBuilds.length / completedBuilds.length) * 100
        : 0,
      totalRuns: builds.length,
      averageDuration,
      failureCount: completedBuilds.length - successfulBuilds.length,
      inProgressCount: inProgressBuilds.length,
      trendsData
    };
  }

  private mapBuildStatus(status: string): string {
    const statusMap: { [key: string]: string } = {
      'inProgress': 'in_progress',
      'completed': 'completed',
      'notStarted': 'queued',
      'cancelling': 'in_progress',
      'postponed': 'queued',
    };
    return statusMap[status] || status;
  }

  private mapBuildResult(result: string): string {
    const resultMap: { [key: string]: string } = {
      'succeeded': 'success',
      'failed': 'failure',
      'canceled': 'cancelled',
      'partiallySucceeded': 'success',
    };
    return resultMap[result] || result;
  }

  async getDeployments(repoFullName: string): Promise<Deployment[]> {
    if (!this.config.project) {
      throw new Error('Azure DevOps project is required');
    }
    // Note: Filtering by repository is not yet implemented for Azure DevOps releases
    // We would need to fetch release definitions linked to the repository artifacts first

    const path = `${this.config.project}/_apis/release/deployments?api-version=7.0`;
    const response = await this.request<{
      value: Array<{
        id: number;
        releaseDefinition: { name: string };
        deploymentStatus: string;
        completedOn: string;
        startedOn: string;
        _links: { web: { href: string } };
      }>;
    }>(path);

    return response.value.map(deployment => ({
      id: deployment.id.toString(),
      name: deployment.releaseDefinition.name,
      status: this.mapDeploymentStatus(deployment.deploymentStatus),
      url: deployment._links.web.href,
      created_at: deployment.startedOn,
      updated_at: deployment.completedOn
    }));
  }

  private mapDeploymentStatus(status: string): string {
    const statusMap: { [key: string]: string } = {
      'succeeded': 'success',
      'failed': 'failure',
      'inProgress': 'in_progress',
      'notDeployed': 'pending',
      'partiallySucceeded': 'success'
    };
    return statusMap[status] || status;
  }

  async getArtifacts(repoFullName: string, runId: string): Promise<Artifact[]> {
    const path = `${this.config.project}/_apis/build/builds/${runId}/artifacts?api-version=7.0`;
    const response = await this.request<{
      value: Array<{
        id: number;
        name: string;
        resource: {
          downloadUrl: string;
          properties: {
            size: number;
          };
        };
      }>;
    }>(path);

    return response.value.map(artifact => ({
      id: artifact.id.toString(),
      name: artifact.name,
      size: artifact.resource.properties.size,
      url: artifact.resource.downloadUrl
    }));
  }

  async downloadArtifact(repoFullName: string, artifactId: string): Promise<Blob> {
    const path = `${this.config.project}/_apis/build/artifacts/${artifactId}?api-version=7.0`;
    const response = await fetch(`${this.baseUrl}/${path}`, {
      headers: this.headers
    });

    if (!response.ok) {
      throw new Error('Failed to download artifact');
    }

    return response.blob();
  }

  async getTestRuns(repoFullName: string, runId: string): Promise<TestRun[]> {
    // Azure DevOps Test Runs API
    const path = `${this.config.project}/_apis/test/runs?buildIds=${runId}&api-version=7.0`;

    try {
      const response = await this.request<{
        value: Array<{
          id: number;
          name: string;
          state: string;
          totalTests: number;
          passedTests: number;
          incompleteTests: number;
          notApplicableTests: number;
          unanalyzedTests: number;
          startedDate: string;
          completedDate: string;
          webAccessUrl: string;
        }>;
      }>(path);

      return response.value.map(run => ({
        id: run.id.toString(),
        name: run.name,
        status: run.state === 'Completed' ? 'completed' : 'in_progress',
        result: run.passedTests === run.totalTests ? 'passed' : 'failed',
        totalTests: run.totalTests,
        passedTests: run.passedTests,
        failedTests: run.totalTests - run.passedTests - run.incompleteTests - run.notApplicableTests,
        skippedTests: run.notApplicableTests + run.incompleteTests,
        duration: new Date(run.completedDate).getTime() - new Date(run.startedDate).getTime(),
        created_at: run.startedDate,
        url: run.webAccessUrl
      }));
    } catch (error) {
      console.warn('Failed to fetch test runs from Azure DevOps:', error);
      return [];
    }
  }

  private mapAzureRepo(repo: AzureRepo): Repository {
    return {
      id: repo.id,
      name: repo.name,
      full_name: `${this.config.project}/${repo.name}`,
      private: true,
      url: repo.remoteUrl,
      description: `Default branch: ${repo.defaultBranch}`,
      stargazers_count: 0,
      watchers_count: 0
    };
  }
}

interface AzureRepo {
  id: string;
  name: string;
  url: string;
  project: { name: string };
  defaultBranch: string;
  size: number;
  remoteUrl: string;
}

// Register the provider
providerRegistry.registerProvider('azure-devops', (config: CICDConfig) => new AzureDevOpsProvider(config));
