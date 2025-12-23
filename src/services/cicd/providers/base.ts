export type CICDProviderType = 'github' | 'azure-devops' | 'gitlab' | 'bamboo';

export interface CICDConfig {
  provider: CICDProviderType;
  apiKey?: string;
  organizationUrl?: string; // For Azure DevOps
  organization?: string;    // For GitHub/GitLab
  project?: string;        // For Azure DevOps
  repositories?: string[]; // List of monitored repositories
}

export interface Repository {
  id: string | number;
  name: string;
  full_name: string;
  description?: string;
  private: boolean;
  url: string;
  stargazers_count?: number;
  watchers_count?: number;
}

export interface WorkflowRun {
  id: string | number;
  name: string;
  status: string;
  conclusion: string;
  url: string;
  branch?: string;
  created_at: string;
  updated_at: string;
  run_started_at?: string;
  run_number: number;
  head_branch: string;
  head_sha: string;
  html_url: string;
  actor?: {
    login: string;
    avatar_url: string;
  };
}

export interface Workflow {
  id: number;
  name: string;
  path: string;
  state: string;
  url: string;
  html_url: string;
  badge_url?: string;
}

export interface PipelineMetrics {
  successRate: number;
  totalRuns: number;
  averageDuration: number;
  failureCount: number;
  inProgressCount: number;
  trendsData: {
    date: string;
    success: number;
    failure: number;
    duration: number;
  }[];
}

export interface Pipeline {
  id: string;
  name: string;
  path?: string;
  status: 'succeeded' | 'failed' | 'in_progress' | 'cancelled';
  url: string;
  branch?: string;
  lastRun?: string;
  duration?: string;
  commit?: string;
}

export interface Deployment {
  id: string;
  name: string;
  status: string;
  url: string;
  created_at: string;
  updated_at: string;
}

export interface Artifact {
  id: string;
  name: string;
  size?: number;
  url: string;
}

export interface CICDProvider {
  getAllRepositories(): Promise<Repository[]>;
  getRepositories(): Promise<Repository[]>;
  getWorkflows(repoFullName: string): Promise<Workflow[]>;
  getWorkflowRuns(repoFullName: string): Promise<WorkflowRun[]>;
  getPipelineMetrics(repoFullName: string): Promise<PipelineMetrics>;
  getPipelines(repoFullName: string): Promise<Pipeline[]>;
  getDeployments(repoFullName: string): Promise<Deployment[]>;
  getArtifacts(repoFullName: string, runId: string): Promise<Artifact[]>;
  downloadArtifact(repoFullName: string, artifactId: string): Promise<Blob>;
  getTestRuns(repoFullName: string, runId: string): Promise<TestRun[]>;
  testConnection(): Promise<void>;
}

export interface TestRun {
  id: string;
  name: string;
  status: string;
  result: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  duration: number;
  created_at: string;
  url: string;
}

// Factory type for creating providers
export type ProviderFactory = (config: CICDConfig) => CICDProvider;
