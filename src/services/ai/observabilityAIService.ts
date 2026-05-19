import { CopilotProvider } from './providers/copilot';
import { AIMessage, AIResponse } from './types';
import type { TestBehavior, TestData } from '@/types/behaviors';
import type { FailurePattern, RootCauseSuggestion } from '@/services/analysis/patternAnalysis';

// ─── Response Types ────────────────────────────────────────────────
export interface AIFailureAnalysis {
  rootCause: string;
  confidence: 'high' | 'medium' | 'low';
  explanation: string;
  suggestedFixes: string[];
  relatedPatterns?: string[];
  preventionTips?: string[];
}

export interface AIFlakyInsight {
  explanation: string;
  likelyCauses: string[];
  stabilizationSteps: string[];
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedEffort: string;
  codeSnippet?: string;
}

export interface AIDashboardSummary {
  overallHealth: string;
  keyFindings: string[];
  riskAreas: string[];
  recommendations: string[];
  trendDirection: 'improving' | 'stable' | 'declining';
}

export interface AIPerformanceInsight {
  analysis: string;
  regressions: Array<{ test: string; delta: string; possibleCause: string }>;
  optimizationSuggestions: string[];
  bottlenecks: string[];
}

export interface AITestDiagnosis {
  diagnosis: string;
  errorCategory: string;
  stepsToReproduce?: string[];
  suggestedFix: string;
  codeSnippet?: string;
  relatedDocs?: string[];
}

export interface AITodaysFailuresBulkAnalysis {
  summary: string;
  overallRisk: 'critical' | 'high' | 'medium' | 'low';
  failurePatterns: Array<{
    pattern: string;
    count: number;
    affectedTests: string[];
    rootCause: string;
    fix: string;
    codeSnippet?: string;
  }>;
  prioritizedActions: Array<{
    priority: 'immediate' | 'high' | 'medium' | 'low';
    action: string;
    impact: string;
  }>;
  healthRecommendations: string[];
}

export interface AITrendNarrative {
  narrative: string;
  trends: Array<{ metric: string; direction: string; significance: string }>;
  predictions: string[];
  actionItems: string[];
}

export interface AITagHealthSummary {
  overallInsight: string;
  criticalTags: Array<{ name: string; reason: string }>;
  recommendations: string[];
  trendDirection: 'improving' | 'stable' | 'declining';
}

export interface AITagAnalysis {
  rootCause: string;
  confidence: 'high' | 'medium' | 'low';
  explanation: string;
  suggestedFixes: string[];
  affectedAreas: string[];
}

export interface AITagCorrelation {
  narrative: string;
  correlations: Array<{
    tags: string[];
    pattern: string;
    likelyCause: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
  }>;
  actionItems: string[];
}

export interface AIBottleneckAnalysis {
  narrative: string;
  bottlenecks: Array<{
    testName: string;
    duration: number;
    severity: 'critical' | 'high' | 'medium' | 'low';
    reason: string;
    suggestion: string;
  }>;
  totalTimeSavings: string;
  actionItems: string[];
}

export interface AIDurationAnomaly {
  narrative: string;
  anomalies: Array<{
    testName: string;
    expectedDuration: string;
    actualDuration: string;
    deviation: string;
    possibleCause: string;
  }>;
  trend: string;
  actionItems: string[];
}

export interface AIParallelizationAdvice {
  narrative: string;
  currentEfficiency: string;
  recommendations: Array<{
    action: string;
    impact: 'high' | 'medium' | 'low';
    effort: 'high' | 'medium' | 'low';
    estimatedSaving: string;
  }>;
  optimalWorkerCount: number;
  actionItems: string[];
}

export interface AIReleaseRiskAssessment {
  narrative: string;
  overallRisk: 'critical' | 'high' | 'medium' | 'low';
  riskFactors: Array<{
    category: string;
    level: 'critical' | 'high' | 'medium' | 'low';
    description: string;
    mitigation: string;
  }>;
  qualityGates: Array<{
    gate: string;
    status: 'pass' | 'fail' | 'warn';
    detail: string;
  }>;
  actionItems: string[];
}

export interface AIPRMergeAdvice {
  summary: string;
  confidence: 'high' | 'medium' | 'low';
  readyToMerge: Array<{ number: number; title: string; reason: string }>;
  needsAttention: Array<{ number: number; title: string; reason: string }>;
  blocked: Array<{ number: number; title: string; reason: string }>;
  actionItems: string[];
}

// ─── Service ───────────────────────────────────────────────────────
export class ObservabilityAIService {
  private provider: CopilotProvider;

  /**
   * Project context prepended to every system prompt so the LLM gives
   * Playwright-specific (TypeScript) answers instead of generic ones.
   */
  private static readonly PROJECT_CONTEXT = `
Project context: This is a Playwright Test (TypeScript) automation project.
The test suite uses @playwright/test with TypeScript, page-object models, test fixtures,
Locator-based selectors, expect() assertions, auto-waiting, trace viewer, and built-in retries.
When suggesting fixes or analysis, always reference Playwright-specific APIs, patterns,
and best practices (e.g., page.locator(), expect(locator).toBeVisible(), test.describe/test blocks,
playwright.config.ts settings, fixtures, workers, sharding, etc.).
`.trim();

  constructor(baseUrl?: string) {
    this.provider = new CopilotProvider(undefined, { baseUrl });
  }

  /**
   * Check if the Copilot backend is configured and ready.
   */
  async isAvailable(): Promise<boolean> {
    return this.provider.validateApiKey();
  }

  // ─── 1. Failure Root Cause Analysis ─────────────────────────────

  async analyzeFailureRootCause(
    pattern: FailurePattern,
    existingRootCause?: RootCauseSuggestion
  ): Promise<AIFailureAnalysis> {
    const testSummaries = pattern.tests.slice(0, 10).map(t => ({
      name: t.fullName || t.name,
      status: t.status,
      error: t.statusDetails?.message?.substring(0, 300),
      trace: t.statusDetails?.trace?.substring(0, 600),
      duration: t.duration,
      suite: t.suiteName,
      retries: t.retryCount,
    }));

    // Extract the first user-code frame from the most representative test's stack trace
    const representativeTrace = pattern.tests[0]?.statusDetails?.trace || '';
    const userFrame = representativeTrace
      .split('\n')
      .find(l => l.trim().startsWith('at ') && !l.includes('node_modules') && !l.includes('playwright-core') && !l.includes('node:internal') && !l.includes('@playwright/test'));
    const fileLocation = userFrame ? userFrame.replace(/^\s*at\s+/, '').trim() : null;

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are an expert Playwright test failure analyst for a QA observability platform.
Analyze a failure pattern (a group of tests all failing with the same error signature) and provide deep root-cause analysis with a concrete Playwright code fix.

IMPORTANT: The "suggestedFixes" array MUST include at least one entry that is a working Playwright TypeScript code snippet showing how to fix the failure pattern.
- Use modern Playwright APIs: getByRole, getByText, locator, waitFor, expect().toBeVisible(), etc.
- For timeouts: show correct waitFor / expect with timeout option
- For assertion failures: show the corrected expect() call
- For element-not-found: show resilient locator strategy
- For network/auth: show page.route(), storageState, or request context usage
- The code snippet should be self-contained and directly applicable to the pattern

Respond ONLY with valid JSON matching this schema:
{
  "rootCause": "string — concise root cause",
  "confidence": "high" | "medium" | "low",
  "explanation": "string — detailed explanation",
  "suggestedFixes": ["string — first entry MUST be a Playwright TypeScript code snippet", "string — additional plain-text fixes"],
  "relatedPatterns": ["string"],
  "preventionTips": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze this Playwright failure pattern and provide a code fix:

**Error signature:** ${pattern.signature}
**Failing file/location:** ${fileLocation || 'see stack traces below'}
**Occurrences:** ${pattern.count}
**Impact level:** ${pattern.impactLevel || 'unknown'}
**Lifecycle:** ${pattern.lifecycle || 'unknown'}
**Flakiness:** ${pattern.flakiness?.level || 'unknown'} (failure rate: ${pattern.flakiness?.failureRate ?? 'N/A'}%)
**Pass/Fail pattern (last 10):** ${pattern.flakiness?.passFailPattern || 'N/A'}

**Affected tests with stack traces (sample):**
${JSON.stringify(testSummaries, null, 2)}

${existingRootCause ? `**Rule-based suggestion:** ${existingRootCause.category} — ${existingRootCause.suggestion}` : ''}

Common features: ${JSON.stringify(pattern.commonFeatures)}

Based on the error signature and stack traces, write a Playwright TypeScript code snippet as the first suggested fix.`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 1800 });
    return this.parseJSON<AIFailureAnalysis>(resp.content, {
      rootCause: 'Unable to determine root cause',
      confidence: 'low',
      explanation: resp.content,
      suggestedFixes: [],
    });
  }

  // ─── 2. Flaky Test Insight ──────────────────────────────────────

  async explainFlakiness(
    testName: string,
    passCount: number,
    failCount: number,
    flakinessScore: number,
    recentHistory: Array<{ status: string; duration: number }>,
    errorMessages: string[]
  ): Promise<AIFlakyInsight> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a test reliability engineer for playwright Clarity.
Analyze flaky test data and explain why a test is flaky together with stabilization steps.
IMPORTANT: The "codeSnippet" field MUST contain working Playwright TypeScript code that stabilizes this flaky test.
- For timing/async issues: show correct waitFor, expect with timeout, or page.waitForSelector approach
- For selector instability: show resilient locator using getByRole, getByText, or data-testid
- For race conditions: show proper await patterns, retry logic, or test.slow()
- The snippet should be directly applicable to the test's specific issue

Respond ONLY with valid JSON:
{
  "explanation": "string",
  "likelyCauses": ["string"],
  "stabilizationSteps": ["string"],
  "priority": "critical" | "high" | "medium" | "low",
  "estimatedEffort": "string",
  "codeSnippet": "string — Playwright TypeScript code to stabilize this flaky test"
}`,
      },
      {
        role: 'user',
        content: `Analyze this flaky test:

**Test:** ${testName}
**Pass / Fail:** ${passCount} passed, ${failCount} failed
**Flakiness Score:** ${flakinessScore}%
**Recent run history (last 10):**
${JSON.stringify(recentHistory)}

**Error messages seen:**
${errorMessages.slice(0, 5).map(e => `- ${e.substring(0, 200)}`).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1200 });
    return this.parseJSON<AIFlakyInsight>(resp.content, {
      explanation: resp.content,
      likelyCauses: [],
      stabilizationSteps: [],
      priority: 'medium',
      estimatedEffort: 'Unknown',
    });
  }

  // ─── 3. Dashboard Summary ──────────────────────────────────────

  async generateDashboardSummary(data: TestData): Promise<AIDashboardSummary> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a QA analytics narrator for playwright Clarity. 
Generate an executive dashboard summary from test run statistics.
Respond ONLY with valid JSON:
{
  "overallHealth": "string — one sentence health assessment",
  "keyFindings": ["string"],
  "riskAreas": ["string"],
  "recommendations": ["string"],
  "trendDirection": "improving" | "stable" | "declining"
}`,
      },
      {
        role: 'user',
        content: `Summarize this test dashboard:

**Total tests:** ${data.totalTests}
**Passed:** ${data.passedTests} (${((data.passedTests / data.totalTests) * 100).toFixed(1)}%)
**Failed:** ${data.failedTests}
**Broken:** ${data.brokenTests}
**Skipped:** ${data.skippedTests}
**Flaky tests:** ${data.flakyTests}
**Retried tests:** ${data.retriedTests}
**Total duration:** ${(data.totalDuration / 1000).toFixed(1)}s
**Thread count:** ${data.threadCount}
**Date range:** ${data.dateRange.earliest.toISOString()} – ${data.dateRange.latest.toISOString()}

Performance: avg ${data.performanceMetrics?.averageDuration ?? 'N/A'}ms, slowest: ${data.performanceMetrics?.slowestTest?.name ?? 'N/A'} (${data.performanceMetrics?.slowestTest?.duration ?? 'N/A'}ms)
Failure clusters: ${data.failureClusters?.totalClusters ?? 0}
Overall flakiness score: ${data.flakiness?.overallFlakinessScore ?? 'N/A'}%`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.5, maxTokens: 1500 });
    return this.parseJSON<AIDashboardSummary>(resp.content, {
      overallHealth: resp.content,
      keyFindings: [],
      riskAreas: [],
      recommendations: [],
      trendDirection: 'stable',
    });
  }

  // ─── 4. Performance Regression Analysis ─────────────────────────

  async analyzePerformanceRegression(
    regressions: Array<{ name: string; currentDuration: number; previousDuration: number }>,
    improvements: Array<{ name: string; currentDuration: number; previousDuration: number }>,
    slowestTests: Array<{ name: string; duration: number }>
  ): Promise<AIPerformanceInsight> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a test performance analyst for playwright Clarity.
Analyze performance data and identify regressions, bottlenecks, and optimization opportunities.
Respond ONLY with valid JSON:
{
  "analysis": "string — overview",
  "regressions": [{ "test": "string", "delta": "string", "possibleCause": "string" }],
  "optimizationSuggestions": ["string"],
  "bottlenecks": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze test performance data:

**Regressions (slower):**
${regressions.slice(0, 10).map(r => `- ${r.name}: ${r.previousDuration}ms → ${r.currentDuration}ms (+${((r.currentDuration - r.previousDuration) / r.previousDuration * 100).toFixed(0)}%)`).join('\n') || 'None'}

**Improvements (faster):**
${improvements.slice(0, 5).map(i => `- ${i.name}: ${i.previousDuration}ms → ${i.currentDuration}ms`).join('\n') || 'None'}

**Top 10 slowest tests:**
${slowestTests.slice(0, 10).map(s => `- ${s.name}: ${s.duration}ms`).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1500 });
    return this.parseJSON<AIPerformanceInsight>(resp.content, {
      analysis: resp.content,
      regressions: [],
      optimizationSuggestions: [],
      bottlenecks: [],
    });
  }

  // ─── 5. Individual Test Diagnosis ───────────────────────────────

  async diagnoseTestFailure(test: TestBehavior, customPrompt?: string): Promise<AITestDiagnosis> {
    // Extract the first user-code frame (file + line) from the stack trace for targeted suggestions
    const traceText = test.statusDetails?.trace || '';
    const fileFrameMatch = traceText
      .split('\n')
      .find(line => line.trim().startsWith('at ') && !line.includes('node_modules') && !line.includes('playwright-core') && !line.includes('node:internal') && !line.includes('@playwright/test'));
    const fileLocation = fileFrameMatch
      ? fileFrameMatch.replace(/^\s*at\s+/, '').trim()
      : null;

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a Playwright test debugging expert.
Given a failed Playwright test, diagnose the root cause and provide a concrete code fix.

IMPORTANT: The "codeSnippet" field MUST contain working Playwright TypeScript code that fixes the issue.
- For timeouts: show the correct locator strategy or waitFor approach
- For assertion failures: show the corrected expect() call
- For element-not-found: show the right selector or a waitFor/getByRole fix
- For network/auth: show relevant Playwright API usage (e.g. page.route, storageState)
- Always use modern Playwright APIs (getByRole, getByText, locator, etc.)
- The snippet should be self-contained and directly applicable

Respond ONLY with valid JSON:
{
  "diagnosis": "string — concise root-cause explanation",
  "errorCategory": "string — one of: Timeout, Assertion, Element Not Found, Network, Auth, Navigation, Data, Configuration",
  "stepsToReproduce": ["string"],
  "suggestedFix": "string — plain-text explanation of the fix",
  "codeSnippet": "string — complete Playwright TypeScript code snippet showing the fix",
  "relatedDocs": ["string — relevant Playwright docs URL if applicable"]
}`,
      },
      {
        role: 'user',
        content: customPrompt || `Diagnose this failed Playwright test and provide a code fix:

**Test:** ${test.fullName || test.name}
**File:** ${fileLocation || test.suiteName || 'N/A'}
**Status:** ${test.status}
**Duration:** ${test.duration}ms
**Retry count:** ${test.retryCount ?? 0}
**Flaky:** ${test.flaky ?? false}
**Tags:** ${test.tags?.join(', ') || 'none'}

**Error message:**
${test.statusDetails?.message?.substring(0, 600) || 'No error message'}

**Full stack trace:**
${test.statusDetails?.trace?.substring(0, 1500) || 'No stack trace'}

Based on the error and stack trace, write a Playwright TypeScript code snippet that fixes this specific failure.`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 1800 });
    return this.parseJSON<AITestDiagnosis>(resp.content, {
      diagnosis: resp.content,
      errorCategory: 'Unknown',
      suggestedFix: 'Review the test code and error message for more details.',
    });
  }

  // ─── 6. Bulk Today's Failures Analysis ──────────────────────────

  async analyzeTodaysFailures(
    failures: Array<{
      name: string;
      suite?: string;
      status: string;
      errorMessage?: string;
      trace?: string;
      failureRate: number;
      consecutiveFailures: number;
      streakStatus: string;
    }>
  ): Promise<AITodaysFailuresBulkAnalysis> {
    const condensed = failures.slice(0, 20).map(f => ({
      name: f.name,
      suite: f.suite,
      status: f.status,
      error: f.errorMessage?.substring(0, 400),
      trace: f.trace?.substring(0, 400),
      failureRate: f.failureRate,
      consecutiveFailures: f.consecutiveFailures,
      streakStatus: f.streakStatus,
    }));

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are an expert Playwright QA analyst. Given a list of today's test failures, group them by error pattern, identify root causes, and provide prioritised remediation advice with concrete Playwright TypeScript code fixes.

Respond ONLY with valid JSON matching this schema exactly:
{
  "summary": "string — 2-3 sentence executive summary of today's failures",
  "overallRisk": "critical" | "high" | "medium" | "low",
  "failurePatterns": [
    {
      "pattern": "string — short label for this error pattern",
      "count": number,
      "affectedTests": ["string — test names"],
      "rootCause": "string — concise root cause explanation",
      "fix": "string — plain-text fix steps",
      "codeSnippet": "string — Playwright TypeScript code fixing this pattern (optional but preferred)"
    }
  ],
  "prioritizedActions": [
    {
      "priority": "immediate" | "high" | "medium" | "low",
      "action": "string",
      "impact": "string"
    }
  ],
  "healthRecommendations": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze these ${condensed.length} test failures from today and group by error pattern:\n\n${JSON.stringify(condensed, null, 2)}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 2500 });
    return this.parseJSON<AITodaysFailuresBulkAnalysis>(resp.content, {
      summary: resp.content,
      overallRisk: 'high',
      failurePatterns: [],
      prioritizedActions: [],
      healthRecommendations: [],
    });
  }

  // ─── 7. Bulk Flaky Tests Analysis ────────────────────────────

  async analyzeFlakyTests(
    flakyItems: Array<{
      testName: string;
      flakinessScore: number;
      passCount: number;
      failCount: number;
      totalRetries: number;
      totalExecutions: number;
      suiteName?: string;
      errorMessages?: string[];
    }>
  ): Promise<AITodaysFailuresBulkAnalysis> {
    const condensed = flakyItems.slice(0, 20).map(f => ({
      name: f.testName,
      suite: f.suiteName,
      flakinessScore: Math.round(f.flakinessScore * 100),
      passCount: f.passCount,
      failCount: f.failCount,
      totalRetries: f.totalRetries,
      totalExecutions: f.totalExecutions,
      errors: f.errorMessages?.slice(0, 3).map(e => e.substring(0, 300)),
    }));

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are an expert Playwright test reliability engineer. Given a list of flaky tests, group them by instability pattern, identify root causes, and provide prioritised stabilization advice with Playwright TypeScript code fixes.

Respond ONLY with valid JSON matching this schema exactly:
{
  "summary": "string — 2-3 sentence overview of flaky test patterns",
  "overallRisk": "critical" | "high" | "medium" | "low",
  "failurePatterns": [
    {
      "pattern": "string — short label for this flakiness pattern (e.g. Timing Flakiness, Selector Instability)",
      "count": number,
      "affectedTests": ["string — test names"],
      "rootCause": "string — concise root cause",
      "fix": "string — plain-text stabilization steps",
      "codeSnippet": "string — Playwright TypeScript code to fix this pattern"
    }
  ],
  "prioritizedActions": [
    {
      "priority": "immediate" | "high" | "medium" | "low",
      "action": "string",
      "impact": "string"
    }
  ],
  "healthRecommendations": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze these ${condensed.length} flaky tests and group by instability pattern:\n\n${JSON.stringify(condensed, null, 2)}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 2500 });
    return this.parseJSON<AITodaysFailuresBulkAnalysis>(resp.content, {
      summary: resp.content,
      overallRisk: 'high',
      failurePatterns: [],
      prioritizedActions: [],
      healthRecommendations: [],
    });
  }

  // ─── 8. Bulk Pattern Analysis (Smart Pattern Analysis tab) ───────

  async analyzeAllPatterns(
    patterns: Array<{
      signature: string;
      count: number;
      impactLevel?: string;
      lifecycle?: string;
      affectedTests: string[];
      sampleError?: string;
      sampleTrace?: string;
    }>
  ): Promise<AITodaysFailuresBulkAnalysis> {
    const condensed = patterns.slice(0, 15).map(p => ({
      signature: p.signature.substring(0, 300),
      count: p.count,
      impactLevel: p.impactLevel,
      lifecycle: p.lifecycle,
      affectedTests: p.affectedTests.slice(0, 5),
      sampleError: p.sampleError?.substring(0, 300),
      sampleTrace: p.sampleTrace?.substring(0, 300),
    }));

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are an expert Playwright QA analyst. Given a list of failure patterns (grouped error signatures), analyze all patterns holistically, identify common themes, and provide prioritised remediation with Playwright TypeScript code fixes.

Respond ONLY with valid JSON matching this schema exactly:
{
  "summary": "string — 2-3 sentence executive summary across all failure patterns",
  "overallRisk": "critical" | "high" | "medium" | "low",
  "failurePatterns": [
    {
      "pattern": "string — short name for this error group",
      "count": number,
      "affectedTests": ["string"],
      "rootCause": "string — root cause explanation",
      "fix": "string — plain-text fix steps",
      "codeSnippet": "string — Playwright TypeScript code fixing this pattern"
    }
  ],
  "prioritizedActions": [
    {
      "priority": "immediate" | "high" | "medium" | "low",
      "action": "string",
      "impact": "string"
    }
  ],
  "healthRecommendations": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze these ${condensed.length} failure patterns and provide a consolidated remediation plan:\n\n${JSON.stringify(condensed, null, 2)}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 2500 });
    return this.parseJSON<AITodaysFailuresBulkAnalysis>(resp.content, {
      summary: resp.content,
      overallRisk: 'high',
      failurePatterns: [],
      prioritizedActions: [],
      healthRecommendations: [],
    });
  }

  // ─── 9. Trend Narrative & Predictions ───────────────────────────

  async generateTrendNarrative(
    dailyData: Array<{ date: string; total: number; passed: number; failed: number; flaky: number; avgDuration: number }>
  ): Promise<AITrendNarrative> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a QA trend analyst for playwright Clarity.
Given daily test metrics, generate a human-readable narrative with trend analysis and predictions.
Respond ONLY with valid JSON:
{
  "narrative": "string — 2-3 sentence summary",
  "trends": [{ "metric": "string", "direction": "string", "significance": "string" }],
  "predictions": ["string — forward-looking statement"],
  "actionItems": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze these daily test metrics (most recent last):

${dailyData.slice(-14).map(d =>
  `${d.date}: ${d.total} tests, ${d.passed} passed, ${d.failed} failed, ${d.flaky} flaky, avg ${d.avgDuration}ms`
).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.5, maxTokens: 1500 });
    return this.parseJSON<AITrendNarrative>(resp.content, {
      narrative: resp.content,
      trends: [],
      predictions: [],
      actionItems: [],
    });
  }

  // ─── 7. Tag Health Summary ──────────────────────────────────────

  async analyzeTagHealth(
    tagStats: Array<{ name: string; total: number; passed: number; failed: number; broken: number; skipped: number; passRate: number; avgDuration: number }>
  ): Promise<AITagHealthSummary> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a QA tag analytics expert for playwright Clarity.
Analyze test tag distribution and health metrics to provide actionable insights.
Tags represent test categories like feature areas, priority levels, test types, and modules.
Respond ONLY with valid JSON:
{
  "overallInsight": "string — 2-3 sentence summary of tag health",
  "criticalTags": [{ "name": "string", "reason": "string" }],
  "recommendations": ["string"],
  "trendDirection": "improving" | "stable" | "declining"
}`,
      },
      {
        role: 'user',
        content: `Analyze these test tag metrics:\n\n${tagStats.slice(0, 25).map(t =>
          `- **${t.name}**: ${t.total} tests, ${t.passed} passed, ${t.failed} failed, ${t.broken} broken, ${t.skipped} skipped, pass rate: ${t.passRate}%, avg duration: ${(t.avgDuration / 1000).toFixed(1)}s`
        ).join('\n')}\n\nTotal unique tags: ${tagStats.length}\nTags with pass rate < 50%: ${tagStats.filter(t => t.passRate < 50 && (t.total - t.skipped) > 0).map(t => t.name).join(', ') || 'None'}\nTags with 100% pass rate: ${tagStats.filter(t => t.passRate === 100 && (t.total - t.skipped) > 0).map(t => t.name).join(', ') || 'None'}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.4, maxTokens: 1500 });
    return this.parseJSON<AITagHealthSummary>(resp.content, {
      overallInsight: resp.content,
      criticalTags: [],
      recommendations: [],
      trendDirection: 'stable',
    });
  }

  // ─── 8. Tag Failure Analysis ─────────────────────────────────────

  async analyzeTagFailures(
    tagName: string,
    failedTests: TestBehavior[]
  ): Promise<AITagAnalysis> {
    const testSummaries = failedTests.slice(0, 10).map(t => ({
      name: t.fullName || t.name,
      status: t.status,
      error: t.statusDetails?.message?.substring(0, 300),
      duration: t.duration,
      suite: t.suiteName,
      retries: t.retryCount,
      tags: t.tags?.join(', '),
    }));

    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a test failure analyst for playwright Clarity.
Analyze failures associated with a specific test tag and determine root causes and fixes.
Respond ONLY with valid JSON:
{
  "rootCause": "string — concise root cause for failures in this tag",
  "confidence": "high" | "medium" | "low",
  "explanation": "string — detailed explanation",
  "suggestedFixes": ["string"],
  "affectedAreas": ["string — areas of the application affected"]
}`,
      },
      {
        role: 'user',
        content: `Analyze failures for tag "${tagName}":\n\n**Total failed tests:** ${failedTests.length}\n\n**Sample failed tests:**\n${JSON.stringify(testSummaries, null, 2)}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1500 });
    return this.parseJSON<AITagAnalysis>(resp.content, {
      rootCause: 'Unable to determine root cause',
      confidence: 'low',
      explanation: resp.content,
      suggestedFixes: [],
      affectedAreas: [],
    });
  }

  // ─── 9. Tag Correlation Analysis ────────────────────────────────

  async analyzeTagCorrelations(
    correlations: Array<{ tagPair: string; failCount: number; totalCount: number; failRate: number; sampleErrors: string[] }>
  ): Promise<AITagCorrelation> {
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are a test correlation analyst for playwright Clarity.
Analyze tag co-occurrence patterns in failed tests to identify systemic issues.
When tags frequently fail together, it often indicates shared infrastructure problems, common setup issues, or related feature dependencies.
Respond ONLY with valid JSON:
{
  "narrative": "string — 2-3 sentence summary",
  "correlations": [{
    "tags": ["string", "string"],
    "pattern": "string — description of the failure pattern",
    "likelyCause": "string",
    "severity": "critical" | "high" | "medium" | "low"
  }],
  "actionItems": ["string"]
}`,
      },
      {
        role: 'user',
        content: `Analyze these tag co-occurrence failure patterns:\n\n${correlations.slice(0, 15).map(c =>
          `- **${c.tagPair}**: ${c.failCount}/${c.totalCount} failed (${c.failRate}% failure rate)\n  Sample errors: ${c.sampleErrors.slice(0, 2).map(e => e.substring(0, 150)).join(' | ') || 'N/A'}`
        ).join('\n\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.4, maxTokens: 1500 });
    return this.parseJSON<AITagCorrelation>(resp.content, {
      narrative: resp.content,
      correlations: [],
      actionItems: [],
    });
  }

  // ─── 10. Bottleneck Analyzer ────────────────────────────────────

  async analyzeBottlenecks(tests: Array<{ name: string; duration: number; status: string; suite?: string }>): Promise<AIBottleneckAnalysis> {
    const sorted = [...tests].sort((a, b) => b.duration - a.duration);
    const top15 = sorted.slice(0, 15);
    const totalDuration = tests.reduce((s, t) => s + t.duration, 0);
    const top15Duration = top15.reduce((s, t) => s + t.duration, 0);
    const concentration = totalDuration > 0 ? ((top15Duration / totalDuration) * 100).toFixed(1) : '0';

    const messages = [
      {
        role: 'system' as const,
        content: `${ObservabilityAIService.PROJECT_CONTEXT}\nYou are a Playwright performance expert. Analyze test bottlenecks and provide optimization advice.\nReturn JSON: { "narrative": "...", "bottlenecks": [{ "testName": "...", "duration": 0, "severity": "critical|high|medium|low", "reason": "...", "suggestion": "..." }], "totalTimeSavings": "...", "actionItems": ["..."] }`,
      },
      {
        role: 'user' as const,
        content: `Analyze these test bottlenecks. Top 15 slowest tests consume ${concentration}% of the total ${(totalDuration / 1000).toFixed(1)}s runtime:\n\n${top15.map(t =>
          `- ${t.name} (${(t.duration / 1000).toFixed(1)}s, ${t.status}, suite: ${t.suite || 'unknown'})`
        ).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1500 });
    return this.parseJSON<AIBottleneckAnalysis>(resp.content, {
      narrative: resp.content,
      bottlenecks: [],
      totalTimeSavings: 'Unknown',
      actionItems: [],
    });
  }

  // ─── 11. Duration Anomaly Detector ──────────────────────────────

  async detectDurationAnomalies(tests: Array<{ name: string; duration: number; status: string; suite?: string }>): Promise<AIDurationAnomaly> {
    // Find statistical outliers
    const durations = tests.map(t => t.duration).filter(d => d > 0);
    const mean = durations.reduce((s, d) => s + d, 0) / Math.max(1, durations.length);
    const stdDev = Math.sqrt(durations.reduce((s, d) => s + Math.pow(d - mean, 2), 0) / Math.max(1, durations.length));
    const threshold = mean + 2 * stdDev;

    const outliers = tests
      .filter(t => t.duration > threshold)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10);

    const messages = [
      {
        role: 'system' as const,
        content: `${ObservabilityAIService.PROJECT_CONTEXT}\nYou are a test performance analyst. Detect anomalous test durations and explain potential causes.\nReturn JSON: { "narrative": "...", "anomalies": [{ "testName": "...", "expectedDuration": "...", "actualDuration": "...", "deviation": "...", "possibleCause": "..." }], "trend": "...", "actionItems": ["..."] }`,
      },
      {
        role: 'user' as const,
        content: `Average test duration: ${(mean / 1000).toFixed(1)}s, Std Dev: ${(stdDev / 1000).toFixed(1)}s, Threshold: ${(threshold / 1000).toFixed(1)}s.\nTotal tests: ${tests.length}, Outliers found: ${outliers.length}\n\nOutlier tests:\n${outliers.map(t =>
          `- ${t.name}: ${(t.duration / 1000).toFixed(1)}s (${((t.duration - mean) / stdDev).toFixed(1)}σ above mean, ${t.status}, suite: ${t.suite || 'unknown'})`
        ).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1500 });
    return this.parseJSON<AIDurationAnomaly>(resp.content, {
      narrative: resp.content,
      anomalies: [],
      trend: 'Unknown',
      actionItems: [],
    });
  }

  // ─── 12. Parallelization Advisor ────────────────────────────────

  async adviseParallelization(
    tests: Array<{ name: string; duration: number; suite?: string }>,
    groups: Array<{ name: string; testCount: number; totalDuration: number }>
  ): Promise<AIParallelizationAdvice> {
    const totalDuration = tests.reduce((s, t) => s + t.duration, 0);
    const longestSuite = groups.length > 0 ? groups.reduce((max, g) => g.totalDuration > max.totalDuration ? g : max, groups[0]) : null;

    const messages = [
      {
        role: 'system' as const,
        content: `${ObservabilityAIService.PROJECT_CONTEXT}\nYou are a Playwright parallelization expert. Advise on optimal test distribution across workers for faster execution.\nReturn JSON: { "narrative": "...", "currentEfficiency": "...", "recommendations": [{ "action": "...", "impact": "high|medium|low", "effort": "high|medium|low", "estimatedSaving": "..." }], "optimalWorkerCount": 0, "actionItems": ["..."] }`,
      },
      {
        role: 'user' as const,
        content: `Test suite parallelization analysis:\n- Total tests: ${tests.length}\n- Total duration: ${(totalDuration / 1000).toFixed(1)}s\n- Groups/Suites: ${groups.length}\n- Longest suite: ${longestSuite ? `${longestSuite.name} (${longestSuite.testCount} tests, ${(longestSuite.totalDuration / 1000).toFixed(1)}s)` : 'N/A'}\n\nSuite breakdown:\n${groups.slice(0, 12).map(g =>
          `- ${g.name}: ${g.testCount} tests, ${(g.totalDuration / 1000).toFixed(1)}s total`
        ).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.3, maxTokens: 1500 });
    return this.parseJSON<AIParallelizationAdvice>(resp.content, {
      narrative: resp.content,
      currentEfficiency: 'Unknown',
      recommendations: [],
      optimalWorkerCount: Math.min(groups.length, 4),
      actionItems: [],
    });
  }

  // ─── 13. Release Risk Assessment ───────────────────────────────

  async assessReleaseRisks(data: {
    passRate: number;
    failedTests: number;
    totalTests: number;
    flakyTests: number;
    avgDuration: number;
    suiteSummaries: Array<{ name: string; passed: number; failed: number; total: number }>;
  }): Promise<AIReleaseRiskAssessment> {
    const messages = [
      {
        role: 'system' as const,
        content: `${ObservabilityAIService.PROJECT_CONTEXT}\nYou are a release quality gatekeeper. Assess release risks based on test metrics and provide actionable mitigation strategies.\nReturn JSON: { "narrative": "...", "overallRisk": "critical|high|medium|low", "riskFactors": [{ "category": "...", "level": "critical|high|medium|low", "description": "...", "mitigation": "..." }], "qualityGates": [{ "gate": "...", "status": "pass|fail|warn", "detail": "..." }], "actionItems": ["..."] }`,
      },
      {
        role: 'user' as const,
        content: `Release risk assessment data:\n- Pass Rate: ${data.passRate.toFixed(1)}%\n- Failed: ${data.failedTests}/${data.totalTests} tests\n- Flaky: ${data.flakyTests} tests\n- Avg Duration: ${(data.avgDuration / 1000).toFixed(1)}s\n\nSuite health:\n${data.suiteSummaries.slice(0, 10).map(s =>
          `- ${s.name}: ${s.passed}/${s.total} passed (${s.failed} failed)`
        ).join('\n')}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 1500 });
    return this.parseJSON<AIReleaseRiskAssessment>(resp.content, {
      narrative: resp.content,
      overallRisk: data.passRate >= 95 ? 'low' : data.passRate >= 80 ? 'medium' : data.passRate >= 60 ? 'high' : 'critical',
      riskFactors: [],
      qualityGates: [],
      actionItems: [],
    });
  }

  // ─── Helpers ────────────────────────────────────────────────────

  async analyzePRsMergeReadiness(
    prs: Array<{
      number: number;
      title: string;
      author: string;
      ageDays: number;
      approvals: number;
      testsPassed: number;
      testsFailed: number;
      testSuites: number;
      reviewComments: number;
      draft: boolean;
    }>
  ): Promise<AIPRMergeAdvice> {
    const prList = prs
      .map(p =>
        `PR #${p.number} "${p.title}" by ${p.author}: ` +
        `${p.approvals} approval(s), ` +
        `tests: ${p.testsPassed} passed / ${p.testsFailed} failed across ${p.testSuites} suites, ` +
        `${p.reviewComments} open review comment(s), ` +
        `${p.ageDays} day(s) old` +
        (p.draft ? ` [DRAFT]` : '')
      )
      .join('\n');

    const messages: AIMessage[] = [
      {
        role: 'system',
        content:
          'You are a senior engineering lead reviewing GitHub pull requests. ' +
          'Based on approvals, test results, open comments and PR age, classify each PR as: ' +
          'readyToMerge (approved, tests pass, no open comments), ' +
          'needsAttention (minor issues), or blocked (failing tests, 0 approvals, draft). ' +
          'Respond ONLY with JSON matching this schema exactly: ' +
          '{"summary":"...","confidence":"high|medium|low",' +
          '"readyToMerge":[{"number":0,"title":"...","reason":"..."}],' +
          '"needsAttention":[{"number":0,"title":"...","reason":"..."}],' +
          '"blocked":[{"number":0,"title":"...","reason":"..."}],' +
          '"actionItems":["..."]}',
      },
      {
        role: 'user',
        content: `Analyze these ${prs.length} pull requests and advise which should be merged:\n\n${prList}`,
      },
    ];

    const resp = await this.provider.complete(messages, { temperature: 0.2, maxTokens: 1200 });
    return this.parseJSON<AIPRMergeAdvice>(resp.content, {
      summary: resp.content,
      confidence: 'low',
      readyToMerge: [],
      needsAttention: [],
      blocked: prs.map(p => ({ number: p.number, title: p.title, reason: 'Could not parse AI response' })),
      actionItems: [],
    });
  }

  /**
   * Safely parse a JSON response from the LLM, falling back to `fallback`.
   */
  private parseJSON<T>(raw: string, fallback: T): T {
    try {
      // 1. Direct parse attempt
      return JSON.parse(raw.trim()) as T;
    } catch {
      try {
        // 2. Extract from markdown code blocks if the LLM added conversational text
        const match = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
        if (match && match[1]) {
          return JSON.parse(match[1].trim()) as T;
        }

        // 3. Fallback: find the first { or [ and last } or ]
        const firstObj = raw.indexOf('{');
        const lastObj = raw.lastIndexOf('}');
        const firstArr = raw.indexOf('[');
        const lastArr = raw.lastIndexOf(']');
        
        let start = -1;
        let end = -1;
        
        // Find whichever comes first
        if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
          start = firstObj;
          end = lastObj;
        } else if (firstArr !== -1) {
          start = firstArr;
          end = lastArr;
        }

        if (start !== -1 && end !== -1 && start < end) {
          const jsonStr = raw.substring(start, end + 1);
          return JSON.parse(jsonStr) as T;
        }
      } catch (innerErr) {
        console.warn('[ObservabilityAIService] Advanced extraction failed:', innerErr);
      }

      console.warn('[ObservabilityAIService] Failed to parse JSON response completely, using fallback.');
      return fallback;
    }
  }
}

// Singleton for convenience
let _instance: ObservabilityAIService | null = null;

export function getObservabilityAI(baseUrl?: string): ObservabilityAIService {
  if (!_instance) {
    _instance = new ObservabilityAIService(baseUrl);
  }
  return _instance;
}
