import { CICDConfig, Pipeline, Deployment, Artifact, Workflow, Repository, WorkflowRun, PipelineMetrics, TestRun } from './providers/base';
import { providerRegistry } from './providers/registry';
import { CICDProvider } from './providers/base';

// Initialize providers - this will be done by the provider modules
import './providers/github';
import './providers/azure-devops';
// Import other providers as they are added

class CICDService {
  private static instance: CICDService;
  private provider: CICDProvider | null = null;
  private config: CICDConfig | null = null;

  private constructor() { }

  static getInstance(): CICDService {
    if (!CICDService.instance) {
      CICDService.instance = new CICDService();
    }
    return CICDService.instance;
  }

  getConfig(): CICDConfig | null {
    return this.config;
  }

  setConfig(config: CICDConfig): void {
    this.config = config;
    localStorage.setItem('cicd_config', JSON.stringify(config));
    this.initializeProvider();
  }

  getAvailableProviders(): string[] {
    return providerRegistry.getAvailableProviders();
  }

  private initializeProvider(): void {
    if (!this.config) {
      this.provider = null;
      return;
    }

    try {
      this.provider = providerRegistry.getProvider(this.config);
    } catch (error) {
      console.error(`Failed to initialize provider: ${error}`);
      this.provider = null;
    }
  }

  async initialize(): Promise<void> {
    const savedConfig = localStorage.getItem('cicd_config');
    if (savedConfig) {
      this.config = JSON.parse(savedConfig);
      this.initializeProvider();
    }
  }

  async getPipelines(repoFullName: string): Promise<Pipeline[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getPipelines(repoFullName);
  }

  async getDeployments(repoFullName: string): Promise<Deployment[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getDeployments(repoFullName);
  }

  async getArtifacts(repoFullName: string, runId: string): Promise<Artifact[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getArtifacts(repoFullName, runId);
  }

  async getWorkflows(repoFullName: string): Promise<Workflow[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getWorkflows(repoFullName);
  }

  async testConnection(): Promise<void> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    await this.provider.testConnection();
  }

  async getRepositories(): Promise<Repository[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getRepositories();
  }

  async getAllRepositories(): Promise<Repository[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getAllRepositories();
  }

  async getWorkflowRuns(repoFullName: string): Promise<WorkflowRun[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getWorkflowRuns(repoFullName);
  }

  async getPipelineMetrics(repoFullName: string): Promise<PipelineMetrics> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getPipelineMetrics(repoFullName);
  }

  async getTestRuns(repoFullName: string, runId: string): Promise<TestRun[]> {
    if (!this.provider) {
      throw new Error('CI/CD provider not configured');
    }
    return this.provider.getTestRuns(repoFullName, runId);
  }
}

export const cicdService = CICDService.getInstance();
