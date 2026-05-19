/**
 * AI Hub Service — The brain behind every AI Hub feature.
 * Uses CopilotProvider (server-side proxy) exclusively.
 * Provides specialized methods for each AI Hub page.
 */
import { CopilotProvider } from './providers/copilot';
import { AIMessage } from './types';
import type { TestData, TestBehavior } from '@/types/behaviors';
import {
  DEFAULT_AI_HUB_SETTINGS,
  type AIAgentReport,
  type AIChatMessage,
  type AIChatSession,
  type AIReleaseReadiness,
  type AIDailyDigest,
  type AIRootCauseChain,
  type AICodeSuggestion,
  type AIQueryResult,
  type AIUsageRecord,
  type AIHubSettings,
} from './aiHubTypes';

const STORAGE_KEYS = {
  chatSessions: 'aihub_chat_sessions',
  usageRecords: 'aihub_usage_records',
  settings: 'aihub_settings',
  analysisHistory: 'aihub_analysis_history',
};

// Context builder for test data
function buildTestDataContext(testData: TestData | null): string {
  if (!testData) return 'No test data currently loaded.';
  const { totalTests, passedTests, failedTests, brokenTests, skippedTests, totalDuration, flakyTests, retriedTests } = testData;
  const passRate = totalTests > 0 ? ((passedTests / totalTests) * 100).toFixed(1) : '0';

  let ctx = `## Current Test Data\n`;
  ctx += `- **Total Tests**: ${totalTests}\n`;
  ctx += `- **Passed**: ${passedTests} | **Failed**: ${failedTests} | **Broken**: ${brokenTests} | **Skipped**: ${skippedTests}\n`;
  ctx += `- **Pass Rate**: ${passRate}%\n`;
  ctx += `- **Duration**: ${(totalDuration / 1000).toFixed(1)}s\n`;
  if (flakyTests) ctx += `- **Flaky Tests**: ${flakyTests}\n`;
  if (retriedTests) ctx += `- **Retried Tests**: ${retriedTests}\n`;

  // Top failures
  const failures = testData.tests.filter(t => t.status === 'failed' || t.status === 'broken').slice(0, 10);
  if (failures.length > 0) {
    ctx += `\n### Top Failures\n`;
    failures.forEach((t, i) => {
      ctx += `${i + 1}. **${t.name}** (${t.status}) — ${(t.duration / 1000).toFixed(2)}s`;
      if (t.statusDetails?.message) ctx += `\n   Error: ${t.statusDetails.message.substring(0, 200)}`;
      ctx += '\n';
    });
  }

  // Slowest tests
  const slowest = [...testData.tests].sort((a, b) => b.duration - a.duration).slice(0, 5);
  if (slowest.length > 0) {
    ctx += `\n### Slowest Tests\n`;
    slowest.forEach((t, i) => {
      ctx += `${i + 1}. **${t.name}** — ${(t.duration / 1000).toFixed(2)}s (${t.status})\n`;
    });
  }

  // Flaky tests
  const flaky = testData.tests.filter(t => t.flaky);
  if (flaky.length > 0) {
    ctx += `\n### Flaky Tests\n`;
    flaky.slice(0, 5).forEach((t, i) => {
      ctx += `${i + 1}. **${t.name}** — retries: ${t.retryCount || 0}\n`;
    });
  }

  // Suite breakdown
  const suites = new Map<string, { total: number; passed: number; failed: number }>();
  testData.tests.forEach(t => {
    const suite = t.suiteName || 'Ungrouped';
    const entry = suites.get(suite) || { total: 0, passed: 0, failed: 0 };
    entry.total++;
    if (t.status === 'passed') entry.passed++;
    if (t.status === 'failed' || t.status === 'broken') entry.failed++;
    suites.set(suite, entry);
  });
  if (suites.size > 0) {
    ctx += `\n### Suite Breakdown\n`;
    [...suites.entries()].sort((a, b) => b[1].failed - a[1].failed).slice(0, 8).forEach(([name, s]) => {
      ctx += `- **${name}**: ${s.total} tests, ${s.passed} passed, ${s.failed} failed\n`;
    });
  }

  return ctx;
}

const SYSTEM_PERSONA = `You are Playwright Clarity AI — an expert test observability assistant built into the Playwright Clarity platform.
You analyze Playwright test results, identify failure patterns, detect flaky tests, assess performance regressions, and provide actionable engineering recommendations.
You speak concisely, use markdown formatting, and always back claims with data from the test results provided.
When data is insufficient, say so honestly rather than guessing.`;

class AIHubService {
  private copilot: CopilotProvider;

  constructor() {
    this.copilot = new CopilotProvider();
  }

  private getSettings(): AIHubSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      return raw ? { ...DEFAULT_AI_HUB_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_AI_HUB_SETTINGS };
    } catch {
      return { ...DEFAULT_AI_HUB_SETTINGS };
    }
  }

  private recordUsage(feature: string, promptTokens: number, completionTokens: number, duration: number) {
    try {
      const records: AIUsageRecord[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.usageRecords) || '[]');
      records.push({
        id: `usage-${Date.now()}`,
        feature,
        model: this.getSettings().model,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        timestamp: new Date().toISOString(),
        duration,
      });
      // Keep last 500 records
      if (records.length > 500) records.splice(0, records.length - 500);
      localStorage.setItem(STORAGE_KEYS.usageRecords, JSON.stringify(records));
    } catch (e) {
      console.error('Failed to record usage:', e);
    }
  }

  private async call(messages: AIMessage[], feature: string, options?: { temperature?: number; maxTokens?: number }): Promise<string> {
    const settings = this.getSettings();
    const start = Date.now();
    const response = await this.copilot.complete(messages, {
      model: settings.model,
      temperature: options?.temperature ?? settings.temperature,
      maxTokens: options?.maxTokens ?? settings.maxTokens,
    });
    const duration = Date.now() - start;
    this.recordUsage(feature, response.tokenUsage?.promptTokens ?? 0, response.tokenUsage?.completionTokens ?? 0, duration);
    return response.content;
  }

  // ─── Chat ───────────────────────────────────────────────────────

  async chatWithContext(
    userMessage: string,
    history: AIChatMessage[],
    testData: TestData | null,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\n\n${context}` },
      ...history.slice(-10).map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      { role: 'user', content: userMessage },
    ];

    const settings = this.getSettings();

    if (settings.streamResponses && onChunk) {
      const start = Date.now();
      const response = await this.copilot.completeStream(messages, {
        model: settings.model,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens,
      }, onChunk);
      const duration = Date.now() - start;
      this.recordUsage('chat', response.tokenUsage?.promptTokens ?? 0, response.tokenUsage?.completionTokens ?? 0, duration);
      return response.content;
    }

    return this.call(messages, 'chat');
  }

  // ─── AI Agents ──────────────────────────────────────────────────

  async runFailureDoctorAgent(testData: TestData | null): Promise<AIAgentReport> {
    const context = buildTestDataContext(testData);
    const failures = testData?.tests.filter(t => t.status === 'failed' || t.status === 'broken') || [];

    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are the **Failure Doctor** agent. Perform deep root-cause analysis on test failures.\n\n${context}` },
      { role: 'user', content: `Analyze all ${failures.length} failing/broken tests. For each, identify the root cause category (e.g. timeout, selector, assertion, network, data, environment). Then rank by severity, group by common root cause, and provide specific fix recommendations.\n\nReturn your analysis as structured markdown with sections: ## Summary, ## Root Cause Categories, ## Critical Failures, ## Recommendations` },
    ];

    const content = await this.call(messages, 'agent:failure-doctor', { temperature: 0.3, maxTokens: 3000 });
    return {
      agentId: 'failure-doctor',
      agentName: 'Failure Doctor',
      status: 'completed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      summary: content.split('\n').find(l => l.trim().length > 0) || 'Analysis complete',
      findings: this.extractFindings(content, 'failure'),
      recommendations: this.extractRecommendations(content),
      severity: failures.length > 5 ? 'critical' : failures.length > 0 ? 'warning' : 'info',
      confidence: 85,
      rawMarkdown: content,
    };
  }

  async runPerformanceTunerAgent(testData: TestData | null): Promise<AIAgentReport> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are the **Performance Tuner** agent. Identify slow tests, bottlenecks, and optimization opportunities.\n\n${context}` },
      { role: 'user', content: `Analyze test execution performance. Identify the slowest tests, tests that have regressed in duration, and bottleneck patterns. Suggest parallelization strategies, test splitting, and optimization techniques.\n\nReturn as markdown with sections: ## Summary, ## Slowest Tests, ## Bottleneck Patterns, ## Optimization Recommendations` },
    ];

    const content = await this.call(messages, 'agent:performance-tuner', { temperature: 0.3, maxTokens: 3000 });
    return {
      agentId: 'performance-tuner',
      agentName: 'Performance Tuner',
      status: 'completed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      summary: content.split('\n').find(l => l.trim().length > 0) || 'Analysis complete',
      findings: this.extractFindings(content, 'performance'),
      recommendations: this.extractRecommendations(content),
      severity: 'info',
      confidence: 80,
      rawMarkdown: content,
    };
  }

  async runFlakyHunterAgent(testData: TestData | null): Promise<AIAgentReport> {
    const context = buildTestDataContext(testData);
    const flakyTests = testData?.tests.filter(t => t.flaky) || [];
    const retriedTests = testData?.tests.filter(t => (t.retryCount || 0) > 0) || [];

    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are the **Flaky Hunter** agent. Detect flaky tests and recommend stabilization strategies.\n\n${context}` },
      { role: 'user', content: `Analyze flaky and retried tests. Found ${flakyTests.length} flaky tests and ${retriedTests.length} retried tests. Identify patterns (timing, environment, data dependencies, race conditions). Rank by impact and suggest specific fixes.\n\nReturn as markdown: ## Summary, ## Flaky Tests Analysis, ## Patterns Detected, ## Stabilization Plan` },
    ];

    const content = await this.call(messages, 'agent:flaky-hunter', { temperature: 0.3, maxTokens: 3000 });
    return {
      agentId: 'flaky-hunter',
      agentName: 'Flaky Hunter',
      status: 'completed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      summary: content.split('\n').find(l => l.trim().length > 0) || 'Analysis complete',
      findings: this.extractFindings(content, 'flaky'),
      recommendations: this.extractRecommendations(content),
      severity: flakyTests.length > 3 ? 'warning' : 'info',
      confidence: 75,
      rawMarkdown: content,
    };
  }

  async runReleaseGatekeeperAgent(testData: TestData | null): Promise<AIAgentReport> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are the **Release Gatekeeper** agent. Assess whether the current test suite is ready for release.\n\n${context}` },
      { role: 'user', content: `Evaluate release readiness. Assess: pass rate, critical test coverage, failure severity, flakiness levels, and performance regression. Give a clear GO/NO-GO recommendation with a confidence score (0-100).\n\nReturn as markdown: ## Verdict, ## Score Breakdown, ## Blockers, ## Risks, ## Recommendations` },
    ];

    const content = await this.call(messages, 'agent:release-gatekeeper', { temperature: 0.2, maxTokens: 3000 });
    return {
      agentId: 'release-gatekeeper',
      agentName: 'Release Gatekeeper',
      status: 'completed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      summary: content.split('\n').find(l => l.trim().length > 0) || 'Assessment complete',
      findings: this.extractFindings(content, 'release'),
      recommendations: this.extractRecommendations(content),
      severity: 'info',
      confidence: 90,
      rawMarkdown: content,
    };
  }

  // ─── Release Readiness ─────────────────────────────────────────

  async generateReleaseReadiness(testData: TestData | null): Promise<AIReleaseReadiness> {
    if (!testData) {
      return { score: 0, verdict: 'hold', breakdown: [], blockers: ['No test data loaded'], risks: [], summary: 'Cannot assess readiness without test data.', generatedAt: new Date().toISOString() };
    }

    const passRate = (testData.passedTests / Math.max(1, testData.totalTests)) * 100;
    const failRate = (testData.failedTests / Math.max(1, testData.totalTests)) * 100;
    const flakyRate = ((testData.flakyTests || 0) / Math.max(1, testData.totalTests)) * 100;

    // Calculate base score from data
    const passScore = Math.min(100, passRate);
    const stabilityScore = Math.max(0, 100 - flakyRate * 10);
    const reliabilityScore = Math.max(0, 100 - failRate * 5);

    const score = Math.round(passScore * 0.5 + stabilityScore * 0.25 + reliabilityScore * 0.25);
    const verdict: 'ship-it' | 'caution' | 'hold' = score >= 85 ? 'ship-it' : score >= 60 ? 'caution' : 'hold';

    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nGenerate a release readiness assessment summary. Be concise and actionable.` },
      { role: 'user', content: `Score: ${score}/100, Verdict: ${verdict}. Pass rate: ${passRate.toFixed(1)}%, Flaky: ${flakyRate.toFixed(1)}%, Failed: ${failRate.toFixed(1)}%.\n\n${context}\n\nProvide a 2-3 sentence summary, list any blockers and risks.` },
    ];

    const content = await this.call(messages, 'release-readiness', { temperature: 0.2, maxTokens: 1000 });

    return {
      score,
      verdict,
      breakdown: [
        { category: 'Pass Rate', score: Math.round(passScore), weight: 50, details: `${passRate.toFixed(1)}% of tests passing` },
        { category: 'Stability', score: Math.round(stabilityScore), weight: 25, details: `${flakyRate.toFixed(1)}% flaky rate` },
        { category: 'Reliability', score: Math.round(reliabilityScore), weight: 25, details: `${failRate.toFixed(1)}% failure rate` },
      ],
      blockers: testData.failedTests > 0 ? [`${testData.failedTests} tests currently failing`] : [],
      risks: testData.flakyTests && testData.flakyTests > 0 ? [`${testData.flakyTests} flaky tests may cause intermittent failures`] : [],
      summary: content,
      generatedAt: new Date().toISOString(),
    };
  }

  // ─── Daily Digest ──────────────────────────────────────────────

  async generateDailyDigest(testData: TestData | null): Promise<AIDailyDigest> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nGenerate a concise daily digest of test health. Use emoji for visual appeal. Format as JSON.` },
      { role: 'user', content: `Generate a daily digest report.\n\n${context}\n\nReturn JSON: { "headline": "...", "sections": [{"title":"...","icon":"emoji","content":"...","metric":{"label":"...","value":"..."}}], "actionItems": [{"title":"...","priority":"high|medium|low","category":"...","description":"..."}] }` },
    ];

    try {
      const content = await this.call(messages, 'daily-digest', { temperature: 0.3, maxTokens: 2000 });
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          date: new Date().toISOString().split('T')[0],
          headline: parsed.headline || 'Daily Test Report',
          sections: (parsed.sections || []).map((s: any) => ({ title: s.title, icon: s.icon || '📊', content: s.content, metric: s.metric })),
          actionItems: (parsed.actionItems || []).map((a: any, i: number) => ({ id: `action-${i}`, title: a.title, priority: a.priority || 'medium', category: a.category || 'general', description: a.description || '' })),
          generatedAt: new Date().toISOString(),
        };
      }
    } catch (e) {
      console.error('Failed to parse daily digest:', e);
    }

    // Fallback
    return {
      date: new Date().toISOString().split('T')[0],
      headline: `Test Suite: ${testData?.totalTests || 0} tests, ${testData?.passedTests || 0} passed`,
      sections: [
        { title: 'Overview', icon: '📊', content: `${testData?.passedTests || 0} passed, ${testData?.failedTests || 0} failed, ${testData?.skippedTests || 0} skipped` },
      ],
      actionItems: [],
      generatedAt: new Date().toISOString(),
    };
  }

  // ─── Natural Language Query ────────────────────────────────────

  async naturalLanguageQuery(query: string, testData: TestData | null): Promise<AIQueryResult> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are a natural language query engine for test data. Answer questions about test results using the data provided. Be specific and reference test names. If the data doesn't have enough information, say so.` },
      { role: 'user', content: `Query: "${query}"\n\n${context}\n\nProvide a detailed, data-driven answer.` },
    ];

    const content = await this.call(messages, 'nl-query', { temperature: 0.3, maxTokens: 2000 });
    return {
      query,
      answer: content,
      dataUsed: ['Test results', 'Suite breakdown', 'Failure details'],
      confidence: 80,
    };
  }

  // ─── Root Cause Explorer ───────────────────────────────────────

  async buildRootCauseChain(test: TestBehavior, testData: TestData | null): Promise<AIRootCauseChain> {
    const context = buildTestDataContext(testData);
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are a root cause analysis expert. Build a causal chain from symptom to root cause. Return JSON.` },
      { role: 'user', content: `Analyze root cause for test failure:\n- Name: ${test.name}\n- Status: ${test.status}\n- Error: ${test.statusDetails?.message || 'N/A'}\n- Trace: ${(test.statusDetails?.trace || '').substring(0, 500)}\n- Suite: ${test.suiteName || 'N/A'}\n- Duration: ${test.duration}ms\n- Flaky: ${test.flaky}\n- Retries: ${test.retryCount || 0}\n\n${context}\n\nReturn JSON: { "chain": [{"level":1,"title":"...","description":"...","evidence":"...","probability":85}], "suggestedFix": {"language":"typescript","improved":"...","explanation":"...","diffSummary":"..."}, "relatedTests": ["test1","test2"] }` },
    ];

    try {
      const content = await this.call(messages, 'root-cause', { temperature: 0.2, maxTokens: 2500 });
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          testName: test.name,
          errorMessage: test.statusDetails?.message || 'Unknown error',
          chain: parsed.chain || [],
          suggestedFix: parsed.suggestedFix || { language: 'typescript', improved: '', explanation: 'No suggestion available', diffSummary: '' },
          relatedTests: parsed.relatedTests || [],
        };
      }
    } catch (e) {
      console.error('Failed to parse root cause:', e);
    }

    return {
      testName: test.name,
      errorMessage: test.statusDetails?.message || 'Unknown error',
      chain: [{ level: 1, title: 'Test Failure', description: test.statusDetails?.message || 'Test failed', evidence: 'Error message from test runner', probability: 100 }],
      suggestedFix: { language: 'typescript', improved: '// Review test implementation', explanation: 'Could not generate specific fix', diffSummary: 'N/A' },
      relatedTests: [],
    };
  }

  // ─── Test Code Suggestions ─────────────────────────────────────

  async suggestTestImprovement(test: TestBehavior): Promise<AICodeSuggestion> {
    const messages: AIMessage[] = [
      { role: 'system', content: `${SYSTEM_PERSONA}\nYou are a Playwright test improvement expert. Suggest code improvements for failing or flaky tests.` },
      { role: 'user', content: `Suggest improvements for this test:\n- Name: ${test.name}\n- Status: ${test.status}\n- Error: ${test.statusDetails?.message || 'N/A'}\n- Flaky: ${test.flaky}\n- Duration: ${test.duration}ms\n- Suite: ${test.suiteName}\n\nProvide improved Playwright test code with better assertions, waits, and error handling. Return JSON: { "language": "typescript", "improved": "// improved test code...", "explanation": "...", "diffSummary": "..." }` },
    ];

    try {
      const content = await this.call(messages, 'code-suggestion', { temperature: 0.3, maxTokens: 2000 });
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error('Failed to parse code suggestion:', e);
    }

    return { language: 'typescript', improved: '// Could not generate suggestion', explanation: 'Analysis failed', diffSummary: 'N/A' };
  }

  // ─── Session Management ────────────────────────────────────────

  getSessions(): AIChatSession[] {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.chatSessions) || '[]');
    } catch { return []; }
  }

  saveSession(session: AIChatSession): void {
    const sessions = this.getSessions();
    const idx = sessions.findIndex(s => s.id === session.id);
    if (idx >= 0) sessions[idx] = session;
    else sessions.unshift(session);
    if (sessions.length > 50) sessions.splice(50);
    localStorage.setItem(STORAGE_KEYS.chatSessions, JSON.stringify(sessions));
  }

  deleteSession(id: string): void {
    const sessions = this.getSessions().filter(s => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.chatSessions, JSON.stringify(sessions));
  }

  // ─── Usage ─────────────────────────────────────────────────────

  getUsageRecords(): AIUsageRecord[] {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.usageRecords) || '[]');
    } catch { return []; }
  }

  clearUsageRecords(): void {
    localStorage.setItem(STORAGE_KEYS.usageRecords, JSON.stringify([]));
  }

  // ─── Analysis History ──────────────────────────────────────────

  getAnalysisHistory(): AIAgentReport[] {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.analysisHistory) || '[]');
    } catch { return []; }
  }

  saveAnalysis(report: AIAgentReport): void {
    const history = this.getAnalysisHistory();
    history.unshift(report);
    if (history.length > 30) history.splice(30);
    localStorage.setItem(STORAGE_KEYS.analysisHistory, JSON.stringify(history));
  }

  // ─── Helpers ───────────────────────────────────────────────────

  private extractFindings(markdown: string, category: string) {
    const findings: AIAgentReport['findings'] = [];
    // Extract bullet points as findings
    const lines = markdown.split('\n');
    let currentSection = '';
    lines.forEach(line => {
      if (line.startsWith('##')) currentSection = line.replace(/#/g, '').trim();
      if (line.match(/^[-*]\s+\*\*(.+?)\*\*/)) {
        const title = line.match(/\*\*(.+?)\*\*/)?.[1] || line.trim();
        findings.push({ title, description: line.replace(/^[-*]\s+/, '').trim(), severity: 'info', category: currentSection || category });
      }
    });
    return findings.slice(0, 10);
  }

  private extractRecommendations(markdown: string): string[] {
    const recs: string[] = [];
    const lines = markdown.split('\n');
    let inRecs = false;
    lines.forEach(line => {
      if (line.toLowerCase().includes('recommendation')) inRecs = true;
      if (inRecs && line.match(/^[-*\d.]\s+/)) {
        recs.push(line.replace(/^[-*\d.]+\s+/, '').trim());
      }
      if (inRecs && line.startsWith('##') && !line.toLowerCase().includes('recommendation')) inRecs = false;
    });
    return recs.slice(0, 8);
  }
}

// Singleton
let _instance: AIHubService | null = null;
export function getAIHubService(): AIHubService {
  if (!_instance) _instance = new AIHubService();
  return _instance;
}

export type { AIHubService };
