/**
 * AI Hub Types — Data structures for the AI Hub feature pages.
 * All analysis results, agent reports, and feature-specific types.
 */

export interface AIAgentReport {
  agentId: string;
  agentName: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  startedAt?: string;
  completedAt?: string;
  summary: string;
  findings: AIFinding[];
  recommendations: string[];
  severity: 'info' | 'warning' | 'critical';
  confidence: number; // 0-100
  rawMarkdown?: string;
  duration?: number; // ms
}

export interface AIFinding {
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  affectedTests?: string[];
  metric?: { label: string; value: string | number };
  impact?: string;
  suggestion?: string;
}

export interface AIReleaseReadiness {
  score: number; // 0-100
  verdict: 'ship-it' | 'caution' | 'hold';
  breakdown: {
    category: string;
    score: number;
    weight: number;
    details: string;
  }[];
  blockers: string[];
  risks: string[];
  summary: string;
  generatedAt: string;
}

export interface AIDailyDigest {
  date: string;
  headline: string;
  sections: {
    title: string;
    icon: string;
    content: string;
    metric?: { label: string; value: string };
  }[];
  actionItems: AIActionItem[];
  generatedAt: string;
}

export interface AIActionItem {
  id: string;
  title: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  description: string;
  suggestedFix?: string;
}

export interface AIRootCauseChain {
  testName: string;
  errorMessage: string;
  chain: {
    level: number;
    type?: 'root' | 'intermediate' | 'effect';
    title: string;
    description: string;
    evidence: string;
    probability: number; // 0-100
    confidence?: number; // 0-100
  }[];
  suggestedFix: AICodeSuggestion;
  relatedTests: string[];
}

export interface AICodeSuggestion {
  language: string;
  original?: string;
  improved: string;
  code?: string;
  explanation: string;
  diffSummary: string;
}

export interface AIQueryResult {
  query: string;
  answer: string;
  dataUsed: string[];
  data?: string[];
  confidence: number;
  followUpQuestions?: string[];
  visualizations?: {
    type: 'bar' | 'line' | 'pie' | 'table';
    title: string;
    data: Record<string, unknown>[];
  }[];
}

export interface AIPrediction {
  testName: string;
  predictedOutcome: 'pass' | 'fail' | 'flaky';
  confidence: number;
  reasoning: string;
  riskFactors: string[];
}

export interface AIRunComparison {
  run1Label: string;
  run2Label: string;
  narrative: string;
  metrics: {
    metric: string;
    run1Value: string | number;
    run2Value: string | number;
    change: string;
    trend: 'improved' | 'degraded' | 'stable';
  }[];
  newFailures: string[];
  fixedTests: string[];
  recommendations: string[];
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isStreaming?: boolean;
}

export interface AIChatSession {
  id: string;
  title: string;
  messages: AIChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AIUsageRecord {
  id: string;
  feature: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  timestamp: string;
  duration: number; // ms
}

export interface AIHubSettings {
  model: string;
  temperature: number;
  maxTokens: number;
  streamResponses: boolean;
  includeTestContext: boolean;
  autoRetryOnError: boolean;
  maxRetries: number;
  cacheEnabled: boolean;
  cacheTTLMinutes: number;
  dailyTokenLimit: number;
  autoStopOnLimit: boolean;
}

export const DEFAULT_AI_HUB_SETTINGS: AIHubSettings = {
  model: 'gpt-4.1',
  temperature: 0.4,
  maxTokens: 2000,
  streamResponses: true,
  includeTestContext: true,
  autoRetryOnError: true,
  maxRetries: 2,
  cacheEnabled: true,
  cacheTTLMinutes: 60,
  dailyTokenLimit: 100000,
  autoStopOnLimit: false,
};
